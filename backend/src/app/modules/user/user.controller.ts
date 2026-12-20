import {
  ForbiddenException,
  Controller,
  Get,
  Logger,
  Query,
  Req,
  UseGuards,
  Post,
  Put,
  Delete,
  Body,
  Param,
  NotFoundException,
  BadRequestException,
  ParseIntPipe,
} from '@nestjs/common';
import { MenuPreferences, UserService } from './user.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  AuthGuard,
  Roles,
  RolesGuard,
  AuthUser,
  PermissionsGuard,
  RequirePermission,
} from 'src/core/security';
import { UserDTO } from './dtos/user.dto';
import { UserRole } from 'src/core/enums/user-role';
import { PageRequest, pageRequestSortString } from 'src/core/utils/pagination.entity';
import { HeaderUtil } from 'src/core/utils/header-util';
import type { Request } from 'src/core/utils/request';
import { mapUserToUserDtoSelective, mapUserUpdateDtoToEntity } from './user.mapper';
import { UpdateUserDTO } from './dtos/update-user.dto';
import { User } from './user.entity';
import { UserQueryDTO } from './dtos/user-query.dto';
import { CreateUserDTO, UserProfile } from './dtos/create-user.dto';
import { mapUserCreateDtoToEntity } from './user.mapper';
import { FindOptionsWhere, DataSource, EntityManager, In, Not } from 'typeorm';
import { Employee } from '../employee/employee.entity';
import { Driver } from '../driver/driver.entity';
import { Branch } from '../branch/branch.entity';
import { ContactService } from '../contact/contact.service';
import { mapCreateContactDtoToEntity } from '../contact/contact.mapper';
import { Contact } from '../contact/contact.entity';
import { withTransaction } from 'src/core/utils/transaction';
import { AccountService } from '../account/account.service';
import {
  buildPersonAccountName,
  PERSON_ACCOUNT_PARENTS,
} from '../account/person-account.constants';
import { UserStatsDTO } from './dtos/user-stats.dto';
import { RoleService } from '../role/role.service';

/** HR manages every user; drivers and assistants are created from their own screens. */
const PROFILE_ROLES: Record<UserProfile, UserRole> = {
  EMPLOYEE: UserRole.DATA_ENTRY,
  DRIVER: UserRole.DRIVER,
  DRIVER_ASSISTANT: UserRole.DRIVER_ASSISTANT,
};

const USER_MODULES = ['hr', 'drivers', 'driverAssistants'] as const;

@Controller('api/users')
@ApiBearerAuth()
@UseGuards(AuthGuard, RolesGuard, PermissionsGuard)
@Roles(UserRole.ADMIN)
@ApiTags('users-module')
export class UserController {
  logger = new Logger('UsersController');

  constructor(
    private readonly userService: UserService,
    private readonly contactService: ContactService,
    private readonly accountService: AccountService,
    private readonly dataSource: DataSource,
    private readonly roleService: RoleService,
  ) {}

  /** Employees sign in, drivers need a licence; assistants need nothing extra. */
  private async validateProfile(dto: CreateUserDTO): Promise<void> {
    if (!dto.profile) return;
    if (dto.profile === 'EMPLOYEE' && (!dto.email || !dto.password)) {
      throw new BadRequestException('An employee needs an email and a password');
    }
    if (dto.profile === 'DRIVER') {
      if (!dto.licenseNumber || !dto.licenseExpiryDate) {
        throw new BadRequestException('A driver needs a licence number and expiry date');
      }
      const taken = await this.dataSource.getRepository(Driver).findOne({
        where: { licenseNumber: dto.licenseNumber },
      });
      if (taken) {
        throw new BadRequestException(
          `Driver with license number ${dto.licenseNumber} already exists`,
        );
      }
    }
  }

  /** Creates the profile row (employee / driver) and the person's sub-accounts. */
  private async createProfile(
    manager: EntityManager,
    saved: User,
    dto: CreateUserDTO,
    by?: string,
  ): Promise<void> {
    if (!dto.profile) return;
    const now = new Date();
    if (dto.profile === 'EMPLOYEE') {
      await manager.getRepository(Employee).save({
        user: saved,
        branch: saved.branchId ? ({ id: saved.branchId } as Branch) : undefined,
        createdBy: by,
        createdAt: now,
      });
    } else if (dto.profile === 'DRIVER') {
      await manager.getRepository(Driver).save({
        user: saved,
        licenseNumber: dto.licenseNumber!,
        licenseExpiryDate: dto.licenseExpiryDate as unknown as Date,
        createdBy: by,
        createdAt: now,
      });
    }
    const personName = buildPersonAccountName(
      saved.firstName,
      saved.lastName,
      `${dto.profile} ${saved.id}`,
    );
    await this.accountService.createPersonSubAccounts(
      personName,
      PERSON_ACCOUNT_PARENTS[PROFILE_ROLES[dto.profile]]!,
      by,
      manager,
    );
  }

  /** A branch id must point to a live branch (null clears it). */
  private async assertBranchExists(branchId?: number | null): Promise<void> {
    if (branchId === undefined || branchId === null) return;
    const rows: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM "branches" WHERE "id" = $1 AND "deleted_at" IS NULL`,
      [branchId],
    );
    if (rows.length === 0) {
      throw new BadRequestException(`Branch with id ${branchId} does not exist`);
    }
  }

  /** Employees take the branch of their user, so custody and office requests follow it. */
  private async syncEmployeeBranch(userId: number, branchId: number | null): Promise<void> {
    await this.dataSource.query(`UPDATE "employees" SET "branchId" = $1 WHERE "userId" = $2`, [
      branchId,
      userId,
    ]);
  }

  /**
   * Picking a role grants permissions. Only an admin or someone with the HR
   * permission for this action may do it, they can only hand out permissions
   * they hold, and only an admin may make another admin.
   */
  private async assertCanAssignRole(
    actor: User,
    input: { roleId?: number | null; role?: UserRole },
    needed: 'hr:create' | 'hr:edit',
  ): Promise<void> {
    if (actor?.role === UserRole.ADMIN) return;
    if (input.role === UserRole.ADMIN) {
      throw new ForbiddenException('Only an admin can create another admin');
    }
    if (input.roleId) {
      const keys = await this.roleService.permissionKeysForUser(actor);
      if (!keys.includes(needed)) {
        throw new ForbiddenException(`You need ${needed} permission to assign a role`);
      }
      const target = await this.roleService.getDto(input.roleId);
      const missing = target.permissions.filter((key) => !keys.includes(key));
      if (missing.length > 0) {
        throw new ForbiddenException('You cannot assign a role with permissions you do not hold');
      }
    }
  }

  @Get('/')
  @Roles(UserRole.ADMIN, UserRole.USER, UserRole.DATA_ENTRY)
  @ApiOperation({ summary: 'Get the list of users paginated' })
  @ApiResponse({
    status: 200,
    description: 'List all users',
    type: UserDTO,
    isArray: true,
  })
  async getAllUsers(@Req() req: Request, @Query() query: UserQueryDTO): Promise<UpdateUserDTO[]> {
    const pageRequest = new PageRequest(
      +(query.page ?? 1),
      +(query.pageSize ?? 10),
      pageRequestSortString(query.sortField, query.sortOrder),
    );

    const whereConditions: FindOptionsWhere<User> = {};
    if (query.role) {
      whereConditions.role = query.role;
    }

    const [results, count] = await this.userService.findAndCount(
      {
        skip: +pageRequest.page * pageRequest.size,
        take: +pageRequest.size,
        order: pageRequest.sort.asOrder(),
        relations: ['contacts', 'salary'],
        where: whereConditions ?? null,
      },
      query,
    );

    const userDtos = mapUserToUserDtoSelective(results);

    HeaderUtil.addPaginationHeaders(
      req.res!,
      count,
      pageRequest.page,
      count > pageRequest.page * pageRequest.size,
    );

    return userDtos;
  }

  @Get('/stats')
  @Roles(UserRole.ADMIN, UserRole.USER, UserRole.DATA_ENTRY)
  @ApiOperation({ summary: 'User list KPI counts by status' })
  @ApiResponse({ status: 200, description: 'User stats', type: UserStatsDTO })
  async getUserStats(@Query('role') role?: UserRole): Promise<UserStatsDTO> {
    return this.userService.getStats(role);
  }

  @Get('/me/menu-preferences')
  @Roles(UserRole.ADMIN, UserRole.USER, UserRole.DATA_ENTRY)
  @ApiOperation({ summary: 'Get the side-menu hidden items and order for the current user' })
  async getMyMenuPreferences(@AuthUser() user: User): Promise<MenuPreferences> {
    return this.userService.getMenuPreferences(user.id);
  }

  @Put('/me/menu-preferences')
  @Roles(UserRole.ADMIN, UserRole.USER, UserRole.DATA_ENTRY)
  @ApiOperation({ summary: 'Save the side-menu items the current user hides and their order' })
  async setMyMenuPreferences(
    @Body() body: { hidden?: unknown; order?: unknown },
    @AuthUser() user: User,
  ): Promise<MenuPreferences> {
    const isKeyList = (v: unknown): v is string[] =>
      Array.isArray(v) &&
      v.length <= 200 &&
      v.every((k) => typeof k === 'string' && k.length <= 200);
    if (!isKeyList(body?.hidden) || !isKeyList(body?.order)) {
      throw new BadRequestException('hidden and order must be lists of up to 200 menu keys');
    }
    return this.userService.setMenuPreferences(user.id, body.hidden, body.order);
  }

  @Get('/:id')
  @RequirePermission(USER_MODULES, 'view')
  @ApiOperation({ summary: 'Get user by id' })
  @ApiResponse({ status: 200, description: 'User found', type: UserDTO })
  async getUserById(@Param('id', ParseIntPipe) id: number): Promise<UpdateUserDTO> {
    const existing = await this.userService.find({
      where: { id },
      relations: ['contacts', 'salary', 'userAttachments'],
    });

    if (!existing) throw new NotFoundException(`User with id ${id} not found`);

    const [enriched] = await this.userService.enrichAssistantsWithCurrentJourneys([existing]);

    return mapUserToUserDtoSelective(enriched, [
      'id',
      'email',
      'username',
      'status',
      'role',
      'roleId',
      'firstName',
      'lastName',
      'personalId',
      'personalIdExpiryDate',
      'notes',
      'contacts',
      'salary',
      'userAttachments',
      'code',
      'currentJourneyId',
      'currentCarId',
      'currentCarCode',
    ]);
  }

  @Post('/')
  @RequirePermission(USER_MODULES, 'create')
  @ApiOperation({ summary: 'Create a new user' })
  @ApiResponse({
    status: 201,
    description: 'The record has been successfully created.',
    type: UserDTO,
  })
  @ApiResponse({ status: 403, description: 'Forbidden.' })
  async create(@Body() createUserDTO: CreateUserDTO, @AuthUser() user: User): Promise<UserDTO> {
    if (createUserDTO.email) {
      const emailCheck = await this.userService.findByFields({
        where: { email: createUserDTO.email },
      });

      if (emailCheck) {
        throw new BadRequestException(`User with email ${createUserDTO.email} already exists`);
      }
    }

    await this.assertCanAssignRole(user, createUserDTO, 'hr:create');
    await this.assertBranchExists(createUserDTO.branchId);
    Object.assign(createUserDTO, await this.roleService.resolveUserRole(createUserDTO));
    if (!createUserDTO.profile && createUserDTO.role === UserRole.DRIVER_ASSISTANT) {
      createUserDTO.profile = 'DRIVER_ASSISTANT';
    }
    await this.validateProfile(createUserDTO);
    if (createUserDTO.profile) createUserDTO.role = PROFILE_ROLES[createUserDTO.profile];

    // Validate contacts for duplicate phone numbers in payload before any DB writes
    const contacts = (createUserDTO as any).contacts as { phone: string }[] | undefined;
    if (contacts && contacts.length > 0) {
      const hasDuplicates = contacts.some(
        (contact, index) => contacts.findIndex((c) => c.phone === contact.phone) !== index,
      );

      if (hasDuplicates) {
        throw new BadRequestException('Duplicate contact phone numbers found');
      }

      // Validate that none of these phones already exist for any user
      const phones = contacts.map((c) => c.phone);
      const contactOfOtherUser = (await this.contactService.find({
        where: { phone: In(phones) },
      })) as Contact[] | null;

      if (contactOfOtherUser && contactOfOtherUser.length > 0) {
        throw new BadRequestException('Duplicate contact phone numbers found');
      }
    }

    const created = await withTransaction(this.dataSource, async (manager) => {
      const mappedUser = await mapUserCreateDtoToEntity(createUserDTO);
      const savedUser = await this.userService.save(mappedUser, user?.email);

      if (contacts && contacts.length > 0) {
        const mappedContacts = mapCreateContactDtoToEntity(
          contacts.map((c) => ({ ...c, userId: savedUser.id }) as any),
        ) as Contact[];
        await this.contactService.save(mappedContacts, user?.email);
      }

      await this.createProfile(manager, savedUser, createUserDTO, user?.email);

      return savedUser;
    });

    return created;
  }

  @Put('/:id')
  @RequirePermission(USER_MODULES, 'edit')
  @ApiOperation({ summary: 'Update an existing user' })
  @ApiResponse({
    status: 200,
    description: 'The record has been successfully updated.',
    type: UserDTO,
  })
  @ApiResponse({ status: 403, description: 'Forbidden.' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() userDTO: UpdateUserDTO,
    @AuthUser() user: User,
  ): Promise<UpdateUserDTO> {
    const existing = await this.userService.findById(id);
    if (!existing) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    if (userDTO.roleId !== undefined || userDTO.role !== undefined) {
      await this.assertCanAssignRole(user, userDTO, 'hr:edit');
      Object.assign(userDTO, await this.roleService.resolveUserRole(userDTO));
    }
    await this.assertBranchExists(userDTO.branchId);

    // Extract and validate contacts (if provided) before any DB writes
    const contacts = (userDTO as any).contacts as { phone: string }[] | undefined;
    if (contacts && contacts.length > 0) {
      const hasDuplicates = contacts.some(
        (contact, index) => contacts.findIndex((c) => c.phone === contact.phone) !== index,
      );

      if (hasDuplicates) {
        throw new BadRequestException('Duplicate contact phone numbers found');
      }

      // Validate that none of these phones already exist for a *different* user
      const phones = contacts.map((c) => c.phone);
      const contactOfOtherUser = (await this.contactService.find({
        where: { phone: In(phones), user: { id: Not(id) } },
      })) as Contact[] | null;

      if (contactOfOtherUser && contactOfOtherUser.length > 0) {
        throw new BadRequestException('Duplicate contact phone numbers found');
      }
    }

    const updated = await withTransaction(this.dataSource, async () => {
      const mappedUser = await mapUserUpdateDtoToEntity(userDTO);

      if (mappedUser.username) {
        const usernameCheck = await this.userService.findByFields({
          where: { username: userDTO.username },
        });

        if (usernameCheck && usernameCheck.id !== id) {
          throw new BadRequestException(`User with username ${userDTO.username} already exists`);
        }
      }

      if (mappedUser.email) {
        const emailCheck = await this.userService.findByFields({
          where: { email: userDTO.email },
        });

        if (emailCheck && emailCheck.id !== id) {
          throw new BadRequestException(`User with email ${userDTO.email} already exists`);
        }
      }

      userDTO.id = id;
      const result = await this.userService.update(userDTO, user?.email);
      if (userDTO.branchId !== undefined) await this.syncEmployeeBranch(id, userDTO.branchId);

      if (contacts && contacts.length > 0) {
        const existingContacts = (await this.contactService.find({
          where: { user: { id } },
        })) as Contact[] | null;

        if (existingContacts && existingContacts.length > 0) {
          for (const contact of existingContacts) {
            await this.contactService.delete(contact.id);
          }
        }

        const mappedContacts = mapCreateContactDtoToEntity(
          contacts.map((c) => ({ ...c, userId: id }) as any),
        ) as Contact[];
        await this.contactService.save(mappedContacts, user?.email);
      }

      return result;
    });

    return updated;
  }

  @Delete('/:id')
  @RequirePermission(USER_MODULES, 'delete')
  @ApiOperation({ summary: 'Soft delete a user' })
  @ApiResponse({
    status: 200,
    description: 'The record has been successfully deleted.',
  })
  @ApiResponse({ status: 403, description: 'Forbidden.' })
  async delete(@Param('id') id: number, @AuthUser() user: User): Promise<void> {
    const existing = await this.userService.findById(id);
    if (!existing) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    await this.userService.softDelete(existing.id, user?.email);
  }
}
