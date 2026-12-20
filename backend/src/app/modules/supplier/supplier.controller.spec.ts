import { REQUIRED_PERMISSION_KEY, RequiredPermission } from 'src/core/security';
import { SupplierController } from './supplier.controller';

const requiredOf = (handler: keyof SupplierController): RequiredPermission =>
  Reflect.getMetadata(
    REQUIRED_PERMISSION_KEY,
    SupplierController.prototype[handler],
  ) as RequiredPermission;

describe('SupplierController permissions', () => {
  it('lets the office read suppliers (policy form supplier picker)', () => {
    expect(requiredOf('getAllSuppliers')).toEqual({
      modules: ['suppliers', 'office'],
      action: 'view',
    });
  });

  it.each([
    ['getSupplierById', 'view'],
    ['create', 'create'],
    ['update', 'edit'],
    ['delete', 'delete'],
  ] as const)('%s needs suppliers:%s only', (handler, action) => {
    expect(requiredOf(handler)).toEqual({ modules: ['suppliers'], action });
  });
});
