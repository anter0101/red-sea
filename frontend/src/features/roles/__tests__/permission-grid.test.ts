import { isModuleFull, toggleModule, togglePermission } from '../utils/permission-grid';

describe('togglePermission', () => {
  it('ticking create also ticks view', () => {
    expect(togglePermission([], 'cars', 'create', true).sort()).toEqual([
      'cars:create',
      'cars:view',
    ]);
  });

  it('unticking view clears the whole row but leaves other modules', () => {
    const selected = ['cars:view', 'cars:edit', 'trips:view'];
    expect(togglePermission(selected, 'cars', 'view', false)).toEqual(['trips:view']);
  });

  it('unticking edit keeps view', () => {
    expect(togglePermission(['cars:view', 'cars:edit'], 'cars', 'edit', false)).toEqual([
      'cars:view',
    ]);
  });
});

describe('toggleModule', () => {
  it('ticks and unticks all four actions', () => {
    const full = toggleModule([], 'gps', true);
    expect(full).toHaveLength(4);
    expect(isModuleFull(full, 'gps')).toBe(true);
    expect(toggleModule(full, 'gps', false)).toEqual([]);
  });
});
