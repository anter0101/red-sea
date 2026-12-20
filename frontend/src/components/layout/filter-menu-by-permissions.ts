import { canOpenPath, hasPermission, type PermissionModule } from '@/lib/permissions';
import type { SideMenuItem } from '@/utils/icons';

import { filterMenuByRole } from './filter-menu-by-role';

/**
 * Menu for a user's permissions: a module shows when the role has
 * `<key>:view`; its links show when their page is open to the role.
 * Sessions without a permission list keep the old role-based menu.
 */
export function filterMenuByPermissions(
  menuItems: SideMenuItem[],
  permissions: readonly string[] | undefined,
  role: string | undefined,
): SideMenuItem[] {
  if (permissions === undefined) {return filterMenuByRole(menuItems, role);}

  const allowed = menuItems
    .filter((item) => hasPermission(permissions, item.key as PermissionModule, 'view'))
    .map((item) =>
      item.subItems
        ? {
            ...item,
            subItems: item.subItems.filter((sub) => canOpenPath(sub.href, permissions, role)),
          }
        : item,
    );

  // The office tweaks for ADMIN and the admin-only links still apply. The
  // data-entry "office only" rule does not: permissions decide that now.
  return filterMenuByRole(allowed, role?.toUpperCase() === 'DATA_ENTRY' ? 'USER' : role);
}
