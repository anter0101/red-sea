import {
  ALL_PERMISSION_KEYS,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  isPermissionKey,
  withImpliedView,
} from './permissions.catalog';
import * as fs from 'fs';
import * as path from 'path';

describe('permissions catalog', () => {
  it('has one key per module and action, all unique', () => {
    expect(ALL_PERMISSION_KEYS).toHaveLength(PERMISSION_MODULES.length * PERMISSION_ACTIONS.length);
    expect(new Set(ALL_PERMISSION_KEYS).size).toBe(ALL_PERMISSION_KEYS.length);
  });

  it('recognises valid keys only', () => {
    expect(isPermissionKey('billing:create')).toBe(true);
    expect(isPermissionKey('billing:approve')).toBe(false);
    expect(isPermissionKey('nothing:view')).toBe(false);
  });

  it('adds view when create, edit or delete is ticked', () => {
    expect(withImpliedView(['billing:create', 'trips:view']).sort()).toEqual([
      'billing:create',
      'billing:view',
      'trips:view',
    ]);
    expect(withImpliedView([])).toEqual([]);
  });

  it('matches the module list seeded by the migration', () => {
    const dir = path.join(__dirname, '../../database/migrations');
    const file = ['1797638400000-CreateRolesAndPermissions.ts', '1797724800000-AddHrPermissions.ts']
      .map((name) => fs.readFileSync(path.join(dir, name), 'utf8'))
      .join('\n');
    for (const m of PERMISSION_MODULES) {
      expect(file).toContain(`'${m.key}'`);
    }
  });
});
