import { SetMetadata } from '@nestjs/common';
import { PermissionAction, PermissionModule } from '../permissions.catalog';

export const REQUIRED_PERMISSION_KEY = 'requiredPermission';

export interface RequiredPermission {
  modules: PermissionModule[];
  action: PermissionAction;
}

/**
 * Needs `<module>:<action>`. Pass several modules for shared endpoints (lookups):
 * having the action on any one of them is enough.
 */
export const RequirePermission = (
  module: PermissionModule | readonly PermissionModule[],
  action: PermissionAction,
): MethodDecorator & ClassDecorator =>
  SetMetadata<string, RequiredPermission>(REQUIRED_PERMISSION_KEY, {
    modules: typeof module === 'string' ? [module] : [...module],
    action,
  });
