/**
 * Role permissions. A key is `<module>:<action>`, the same keys the backend
 * sends at login (see backend permissions.catalog.ts).
 */
export const PERMISSION_ACTIONS = ['view', 'create', 'edit', 'delete'] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export const PERMISSION_MODULES = [
  'home',
  'trips',
  'drivers',
  'driverAssistants',
  'cars',
  'trailers',
  'partners',
  'clients',
  'branches',
  'warehouse',
  'suppliers',
  'gps',
  'accounting',
  'billing',
  'office',
  'hr',
] as const;
export type PermissionModule = (typeof PERMISSION_MODULES)[number];

export const permissionKey = (module: PermissionModule, action: PermissionAction): string =>
  `${module}:${action}`;

/** One module or a list where any one of them is enough. */
export type ModuleOrModules = PermissionModule | readonly PermissionModule[];

export function hasPermission(
  permissions: readonly string[] | undefined,
  module: ModuleOrModules,
  action: PermissionAction = 'view',
): boolean {
  if (!permissions) {
    return false;
  }
  const modules = typeof module === 'string' ? [module] : module;
  return modules.some((m) => permissions.includes(permissionKey(m, action)));
}

/** First path segment (after the locale) -> modules that open the page. */
const SEGMENT_MODULES: Record<string, readonly PermissionModule[]> = {
  home: ['home'],
  trips: ['trips'],
  drivers: ['drivers'],
  'driver-assistants': ['driverAssistants'],
  cars: ['cars'],
  trailers: ['trailers'],
  partners: ['partners'],
  clients: ['clients'],
  branches: ['branches'],
  warehouse: ['warehouse'],
  suppliers: ['suppliers'],
  gps: ['gps'],
  accounting: ['accounting'],
  invoices: ['billing'],
  vouchers: ['billing'],
  checks: ['billing'],
  office: ['office'],
  'office-requests': ['office'],
  custody: ['office', 'branches'],
  hr: ['hr'],
};

/** Pages that need a different module than the first segment says. */
const PATH_MODULES: Array<[prefix: string, modules: readonly PermissionModule[]]> = [
  ['/settings/company', ['accounting', 'billing']],
];

/** Pages only the ADMIN role may open. */
const ADMIN_ONLY_PATHS: string[] = [];

/** Path without the locale prefix, e.g. `/ar/trips/3` -> `/trips/3`. */
export function stripLocale(pathname: string): string {
  return pathname.replace(/^\/(ar|en)(?=\/|$)/, '') || '/';
}

/**
 * Modules that open a page, or `null` for pages with no module
 * (login, 404, unknown routes stay open).
 */
export function modulesForPath(pathname: string): readonly PermissionModule[] | null {
  const path = stripLocale(pathname);
  const byPath = PATH_MODULES.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`));
  if (byPath) {
    return byPath[1];
  }
  const segment = path.split('/')[1] ?? '';
  return SEGMENT_MODULES[segment] ?? null;
}

/**
 * Action a page performs: `create` pages need create, `update` pages need edit.
 * Everything else only needs view.
 */
export function actionForPath(pathname: string): PermissionAction {
  const segments = stripLocale(pathname).split('/').filter(Boolean);
  if (segments.some((s) => s === 'create' || s === 'create-delegate')) return 'create';
  if (segments.some((s) => s === 'update' || s === 'update-delegate')) return 'edit';
  return 'view';
}

/** Modules a write on this page needs. Custody writes are a branches matter. */
export function writeModulesForPath(pathname: string): readonly PermissionModule[] | null {
  const path = stripLocale(pathname);
  if (path === '/custody' || path.startsWith('/custody/')) return ['branches'];
  return modulesForPath(pathname);
}

export function isAdminOnlyPath(pathname: string): boolean {
  const path = stripLocale(pathname);
  return ADMIN_ONLY_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

/**
 * True when the user may open the page. Sessions without a permission list
 * (signed in before roles existed) are not blocked here.
 */
export function canOpenPath(
  pathname: string,
  permissions: readonly string[] | undefined,
  role?: string,
): boolean {
  if (permissions === undefined) {
    return true;
  }
  if (isAdminOnlyPath(pathname)) {
    return role?.toUpperCase() === 'ADMIN';
  }
  const action = actionForPath(pathname);
  const modules = action === 'view' ? modulesForPath(pathname) : writeModulesForPath(pathname);
  if (!modules) {
    return true;
  }
  return hasPermission(permissions, modules, action);
}

/** Landing page after login: the first module the user may view. */
const HOME_ORDER: Array<[PermissionModule, string]> = [
  ['home', 'home'],
  ['trips', 'trips'],
  ['office', 'office'],
  ['drivers', 'drivers'],
  ['driverAssistants', 'driver-assistants'],
  ['cars', 'cars'],
  ['trailers', 'trailers'],
  ['partners', 'partners'],
  ['clients', 'clients'],
  ['branches', 'branches'],
  ['warehouse', 'warehouse'],
  ['suppliers', 'suppliers'],
  ['gps', 'gps'],
  ['accounting', 'accounting'],
  ['billing', 'invoices'],
  ['hr', 'hr/users'],
];

export function homeForPermissions(permissions: readonly string[] | undefined): string | null {
  if (permissions === undefined) {
    return null;
  }
  const found = HOME_ORDER.find(([module]) => hasPermission(permissions, module, 'view'));
  return found ? found[1] : null;
}
