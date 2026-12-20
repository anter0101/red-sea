import { PERMISSION_ACTIONS, type PermissionAction } from '@/lib/permissions';

import type { PermissionModuleInfo } from '../types';

/**
 * Tick or untick one cell of the grid. Ticking create/edit/delete also ticks
 * view; unticking view clears the rest of the row (same rule as the API).
 */
export function togglePermission(
  selected: readonly string[],
  module: string,
  action: PermissionAction,
  checked: boolean,
): string[] {
  const key = (a: PermissionAction) => `${module}:${a}`;
  const next = new Set(selected);

  if (checked) {
    next.add(key(action));
    if (action !== 'view') {next.add(key('view'));}
  } else if (action === 'view') {
    PERMISSION_ACTIONS.forEach((a) => next.delete(key(a)));
  } else {
    next.delete(key(action));
  }
  return [...next];
}

/** Tick or untick every action of one module. */
export function toggleModule(
  selected: readonly string[],
  module: string,
  checked: boolean,
): string[] {
  const keys = PERMISSION_ACTIONS.map((a) => `${module}:${a}`);
  const next = new Set(selected);
  keys.forEach((k) => (checked ? next.add(k) : next.delete(k)));
  return [...next];
}

export function isModuleFull(selected: readonly string[], module: string): boolean {
  return PERMISSION_ACTIONS.every((a) => selected.includes(`${module}:${a}`));
}

export function moduleLabel(info: PermissionModuleInfo, locale: string): string {
  return locale === 'ar' ? info.labelAr : info.labelEn;
}
