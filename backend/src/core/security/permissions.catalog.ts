/**
 * Permission catalog: one module per side-menu entry, four actions per module.
 * A permission key is `<module>:<action>`, for example `billing:create`.
 */
export const PERMISSION_MODULES = [
  { key: 'home', labelAr: 'الصفحة الرئيسية', labelEn: 'Home' },
  { key: 'trips', labelAr: 'الرحلات', labelEn: 'Trips' },
  { key: 'drivers', labelAr: 'السائقين', labelEn: 'Drivers' },
  { key: 'driverAssistants', labelAr: 'التباعين', labelEn: 'Driver assistants' },
  { key: 'cars', labelAr: 'السيارات', labelEn: 'Cars' },
  { key: 'trailers', labelAr: 'المقطورات', labelEn: 'Trailers' },
  { key: 'partners', labelAr: 'الشركاء', labelEn: 'Partners' },
  { key: 'clients', labelAr: 'العملاء', labelEn: 'Clients' },
  { key: 'branches', labelAr: 'فروع الشركة', labelEn: 'Branches' },
  { key: 'warehouse', labelAr: 'المخزن', labelEn: 'Warehouse' },
  { key: 'suppliers', labelAr: 'الموردين', labelEn: 'Suppliers' },
  { key: 'gps', labelAr: 'الخريطة', labelEn: 'Map' },
  { key: 'accounting', labelAr: 'الحسابات', labelEn: 'Accounting' },
  { key: 'billing', labelAr: 'الفواتير والخزنة', labelEn: 'Invoices and treasury' },
  { key: 'office', labelAr: 'المكتب', labelEn: 'Office' },
  { key: 'hr', labelAr: 'الموارد البشرية', labelEn: 'HR' },
] as const;

export const PERMISSION_ACTIONS = ['view', 'create', 'edit', 'delete'] as const;

export type PermissionModule = (typeof PERMISSION_MODULES)[number]['key'];
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];
export type PermissionKey = `${PermissionModule}:${PermissionAction}`;

/**
 * Reference data (areas, governments, price types, ...) any operational screen reads.
 * Having `view` on any one of these modules is enough to read it.
 */
export const LOOKUP_MODULES: PermissionModule[] = PERMISSION_MODULES.map((m) => m.key).filter(
  (key) => key !== 'accounting' && key !== 'billing',
);

export const permissionKey = (module: PermissionModule, action: PermissionAction): PermissionKey =>
  `${module}:${action}`;

export const ALL_PERMISSION_KEYS: PermissionKey[] = PERMISSION_MODULES.flatMap((m) =>
  PERMISSION_ACTIONS.map((a) => permissionKey(m.key, a)),
);

export function isPermissionKey(value: string): value is PermissionKey {
  return (ALL_PERMISSION_KEYS as string[]).includes(value);
}

/**
 * Keep the ticked set consistent: create, edit and delete need view on the same module.
 */
export function withImpliedView(keys: readonly string[]): string[] {
  const result = new Set(keys);
  for (const key of keys) {
    const [module, action] = key.split(':');
    if (action && action !== 'view') {
      result.add(`${module}:view`);
    }
  }
  return [...result];
}
