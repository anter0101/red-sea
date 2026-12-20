import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RoleService } from 'src/app/modules/role/role.service';
import { UserRole } from 'src/core/enums/user-role';
import {
  REQUIRED_PERMISSION_KEY,
  RequiredPermission,
} from '../decorators/require-permission.decorator';

interface AuthenticatedUser {
  id: number;
  role?: UserRole;
  roleId?: number | null;
}

/**
 * Checks `@RequirePermission(...)`. Endpoints without it are not restricted by this guard,
 * so it can sit next to `RolesGuard` while controllers are converted one by one.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly roleService: RoleService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<RequiredPermission | undefined>(
      REQUIRED_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;

    if (!user) {
      return false;
    }

    // The enum ADMIN always passes, so the last admin cannot be locked out by a role edit.
    if (user.role === UserRole.ADMIN) {
      return true;
    }

    const keys = await this.roleService.permissionKeysForUser(user);
    return required.modules.some((module) => keys.includes(`${module}:${required.action}`));
  }
}
