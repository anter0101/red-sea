import { filterMenuByPermissions } from '@/components/layout/filter-menu-by-permissions';
import type { SideMenuItem } from '@/utils/icons';

import { canOpenPath, hasPermission, homeForPermissions, modulesForPath } from '../permissions';

describe('permissions', () => {
  it('maps routes to modules', () => {
    expect(modulesForPath('/ar/cars/3')).toEqual(['cars']);
    expect(modulesForPath('/en/invoices')).toEqual(['billing']);
    expect(modulesForPath('/ar/settings/company')).toEqual(['accounting', 'billing']);
    expect(modulesForPath('/ar/whatever')).toBeNull();
  });

  it('blocks pages without view, lets old sessions through', () => {
    expect(canOpenPath('/ar/cars', ['trips:view'])).toBe(false);
    expect(canOpenPath('/ar/trips', ['trips:view'])).toBe(true);
    expect(canOpenPath('/ar/cars', undefined)).toBe(true);
  });

  it('settings/roles is admin only', () => {
    expect(canOpenPath('/ar/settings/roles', ['accounting:view'], 'USER')).toBe(false);
    expect(canOpenPath('/ar/settings/roles', [], 'ADMIN')).toBe(true);
  });

  it('any-of modules and home', () => {
    expect(hasPermission(['branches:view'], ['office', 'branches'])).toBe(true);
    expect(homeForPermissions(['office:view'])).toBe('office');
    expect(homeForPermissions([])).toBeNull();
  });
});

describe('filterMenuByPermissions', () => {
  const items: SideMenuItem[] = [
    { key: 'trips', alt: 'T', href: '/trips' },
    { key: 'cars', alt: 'C', href: '/cars' },
  ];

  it('keeps modules with view', () => {
    expect(filterMenuByPermissions(items, ['cars:view'], 'USER').map((i) => i.key)).toEqual([
      'cars',
    ]);
  });

  it('falls back to the role menu without a list', () => {
    expect(filterMenuByPermissions(items, undefined, 'USER')).toHaveLength(2);
  });
});
