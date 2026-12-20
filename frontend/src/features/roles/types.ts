import type { PermissionAction } from '@/lib/permissions';

export interface Role {
  id: number;
  name: string;
  description?: string | null;
  isSystem: boolean;
  /** Permission keys, `<module>:<action>`. */
  permissions: string[];
  userCount: number;
}

export interface RolePayload {
  name: string;
  description?: string;
  permissions: string[];
}

/** One row of the role grid, from `GET /api/permissions`. */
export interface PermissionModuleInfo {
  module: string;
  labelAr: string;
  labelEn: string;
  permissions: Array<{ action: PermissionAction; key: string }>;
}
