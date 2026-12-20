'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

import { usePermissions } from '@/hooks/auth/use-permissions';
import {
  writeModulesForPath,
  type ModuleOrModules,
  type PermissionAction,
} from '@/lib/permissions';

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

/**
 * Like `<Can>`, but the module is the one the current page belongs to
 * (`/cars/3` -> cars). Pages with no module show the children.
 */
export function CanHere({
  action,
  fallback = null,
  children,
}: {
  action: PermissionAction;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { can } = usePermissions();
  const modules = writeModulesForPath(pathname);
  return <>{!modules || can(modules, action) ? children : fallback}</>;
}
