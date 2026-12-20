'use client';

import type { ReactNode } from 'react';

import { usePermissions } from '@/hooks/auth/use-permissions';
import type { ModuleOrModules, PermissionAction } from '@/lib/permissions';

type Props = {
  module: ModuleOrModules;
  action?: PermissionAction;
  /** Shown instead of the children when the user lacks the permission. */
  fallback?: ReactNode;
  children: ReactNode;
};

/** Renders its children only when the user holds `<module>:<action>`. */
export function Can({ module, action = 'view', fallback = null, children }: Props) {
  const { can } = usePermissions();
  return <>{can(module, action) ? children : fallback}</>;
}
