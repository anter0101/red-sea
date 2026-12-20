import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from 'src/core/enums/user-role';
import { AuthGuard, AuthUser, PermissionsGuard, RequirePermission } from 'src/core/security';
import { CreateRoleDTO, RoleDTO, UpdateRoleDTO } from './dtos/role.dto';
import { RoleService } from './role.service';

type RoleActor = { email?: string; role?: string; roleId?: number | null };

@Controller('api/roles')
@ApiBearerAuth()
@UseGuards(AuthGuard, PermissionsGuard)
@ApiTags('roles-module')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  /** Nobody can hand out permissions they do not hold themselves (admins can hand out all). */
  private async assertCanGrant(
    actor: { role?: string; roleId?: number | null },
    keys: readonly string[],
  ): Promise<void> {
    if (actor.role === UserRole.ADMIN) return;
    const own = new Set(await this.roleService.permissionKeysForUser(actor));
    const missing = keys.filter((key) => !own.has(key));
    if (missing.length > 0) {
      throw new ForbiddenException(
        `You cannot grant permissions you do not hold: ${missing.join(', ')}`,
      );
    }
  }

  @Get('/')
  @RequirePermission('hr', 'view')
  @ApiOperation({ summary: 'List roles with their permission keys and user counts' })
  @ApiResponse({ status: 200, type: RoleDTO, isArray: true })
  findAll(): Promise<RoleDTO[]> {
    return this.roleService.findAll();
  }

  @Get('/:id')
  @RequirePermission('hr', 'view')
  @ApiOperation({ summary: 'Get one role' })
  @ApiResponse({ status: 200, type: RoleDTO })
  @ApiResponse({ status: 404, description: 'Role not found' })
  findOne(@Param('id', ParseIntPipe) id: number): Promise<RoleDTO> {
    return this.roleService.getDto(id);
  }

  @Post('/')
  @RequirePermission('hr', 'create')
  @ApiOperation({ summary: 'Create a custom role' })
  @ApiResponse({ status: 201, type: RoleDTO })
  @ApiResponse({ status: 400, description: 'Duplicate name or unknown permission' })
  async create(@Body() body: CreateRoleDTO, @AuthUser() user: RoleActor): Promise<RoleDTO> {
    await this.assertCanGrant(user, body.permissions);
    return this.roleService.create(body, user?.email);
  }

  @Put('/:id')
  @RequirePermission('hr', 'edit')
  @ApiOperation({ summary: 'Update a role (name, description, permissions)' })
  @ApiResponse({ status: 200, type: RoleDTO })
  @ApiResponse({ status: 400, description: 'ADMIN or system role rule broken' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateRoleDTO,
    @AuthUser() user: RoleActor,
  ): Promise<RoleDTO> {
    await this.assertCanGrant(user, body.permissions ?? []);
    return this.roleService.update(id, body, user?.email);
  }

  @Delete('/:id')
  @RequirePermission('hr', 'delete')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a custom role that has no users' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 400, description: 'System role or role still in use' })
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.roleService.delete(id);
  }
}
