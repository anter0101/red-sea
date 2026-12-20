import { filterMenuByPermissions } from '@/components/layout/filter-menu-by-permissions';
import type { SideMenuItem } from '@/utils/icons';

import {
  actionForPath,
  canOpenPath,
  hasPermission,
  homeForPermissions,
  modulesForPath,
} from '../permissions';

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

  it('hr pages need the hr module', () => {
    expect(modulesForPath('/ar/hr/roles')).toEqual(['hr']);
    expect(canOpenPath('/ar/hr/users', ['cars:view'])).toBe(false);
    expect(canOpenPath('/ar/hr/users', ['hr:view'])).toBe(true);
    expect(canOpenPath('/ar/hr/users/create', ['hr:view'])).toBe(false);
  });

  it('any-of modules and home', () => {
    expect(hasPermission(['branches:view'], ['office', 'branches'])).toBe(true);
    expect(homeForPermissions(['office:view'])).toBe('office');
    expect(homeForPermissions([])).toBeNull();
  });
});

describe('create and update pages', () => {
  it('maps the page to the action it performs', () => {
    expect(actionForPath('/ar/cars/create')).toBe('create');
    expect(actionForPath('/en/cars/3/update')).toBe('edit');
    expect(actionForPath('/ar/trips/create-delegate')).toBe('create');
    expect(actionForPath('/ar/cars/3')).toBe('view');
  });

  it('blocks create/update pages without that action', () => {
    const viewOnly = ['cars:view'];
    expect(canOpenPath('/ar/cars', viewOnly)).toBe(true);
    expect(canOpenPath('/ar/cars/create', viewOnly)).toBe(false);
    expect(canOpenPath('/ar/cars/3/update', ['cars:view', 'cars:edit'])).toBe(true);
    expect(canOpenPath('/ar/cars/3/update', viewOnly)).toBe(false);
  });

  it('custody writes need branches, not office', () => {
    expect(canOpenPath('/ar/custody/create', ['office:view', 'office:create'])).toBe(false);
    expect(canOpenPath('/ar/custody/create', ['branches:view', 'branches:create'])).toBe(true);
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
