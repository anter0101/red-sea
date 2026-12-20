import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionsGuard, RequirePermission } from 'src/core/security';
import {
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  permissionKey,
} from 'src/core/security/permissions.catalog';

@Controller('api/permissions')
@ApiBearerAuth()
@UseGuards(AuthGuard, PermissionsGuard)
@ApiTags('permissions-module')
export class PermissionController {
  @Get('/')
  @RequirePermission('hr', 'view')
  @ApiOperation({ summary: 'Modules with their permission keys, for the role editor grid' })
  findAll() {
    return PERMISSION_MODULES.map((module) => ({
      module: module.key,
      labelAr: module.labelAr,
      labelEn: module.labelEn,
      permissions: PERMISSION_ACTIONS.map((action) => ({
        action,
        key: permissionKey(module.key, action),
      })),
    }));
  }
}
