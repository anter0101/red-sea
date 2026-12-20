import {
  Body,
  Controller,
  Delete,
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
import { AuthGuard, AuthUser, Roles, RolesGuard } from 'src/core/security';
import { CreateRoleDTO, RoleDTO, UpdateRoleDTO } from './dtos/role.dto';
import { RoleService } from './role.service';

@Controller('api/roles')
@ApiBearerAuth()
@UseGuards(AuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiTags('roles-module')
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Get('/')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List roles with their permission keys and user counts' })
  @ApiResponse({ status: 200, type: RoleDTO, isArray: true })
  findAll(): Promise<RoleDTO[]> {
    return this.roleService.findAll();
  }

  @Get('/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get one role' })
  @ApiResponse({ status: 200, type: RoleDTO })
  @ApiResponse({ status: 404, description: 'Role not found' })
  findOne(@Param('id', ParseIntPipe) id: number): Promise<RoleDTO> {
    return this.roleService.getDto(id);
  }

  @Post('/')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a custom role' })
  @ApiResponse({ status: 201, type: RoleDTO })
  @ApiResponse({ status: 400, description: 'Duplicate name or unknown permission' })
  create(@Body() body: CreateRoleDTO, @AuthUser() user: { email?: string }): Promise<RoleDTO> {
    return this.roleService.create(body, user?.email);
  }

  @Put('/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a role (name, description, permissions)' })
  @ApiResponse({ status: 200, type: RoleDTO })
  @ApiResponse({ status: 400, description: 'ADMIN or system role rule broken' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateRoleDTO,
    @AuthUser() user: { email?: string },
  ): Promise<RoleDTO> {
    return this.roleService.update(id, body, user?.email);
  }

  @Delete('/:id')
  @Roles(UserRole.ADMIN)
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a custom role that has no users' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 400, description: 'System role or role still in use' })
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.roleService.delete(id);
  }
}
