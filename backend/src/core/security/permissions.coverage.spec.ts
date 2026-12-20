import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import { PermissionsGuard } from './guards/permissions.guard';
import { REQUIRED_PERMISSION_KEY } from './decorators/require-permission.decorator';

const MODULES_DIR = path.join(__dirname, '../../app/modules');

function controllerFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return controllerFiles(full);
    return entry.name.endsWith('.controller.ts') ? [full] : [];
  });
}

/**
 * A handler on a controller that uses PermissionsGuard must say what it needs:
 * the guard lets an undecorated handler through, so a forgotten one would be open.
 */
describe('permission coverage', () => {
  const routes: { label: string; handler: object }[] = [];
  const controllersUsingGuard: string[] = [];
  const decoratedWithoutGuard: string[] = [];

  for (const file of controllerFiles(MODULES_DIR)) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const exported = require(file) as Record<string, unknown>;
    for (const value of Object.values(exported)) {
      if (typeof value !== 'function') continue;
      const guards = (Reflect.getMetadata('__guards__', value) as unknown[] | undefined) ?? [];
      if (!guards.includes(PermissionsGuard)) {
        const decorated = Object.getOwnPropertyNames(value.prototype).some(
          (name) =>
            name !== 'constructor' &&
            Reflect.getMetadata(REQUIRED_PERMISSION_KEY, value.prototype[name] as object),
        );
        if (decorated) decoratedWithoutGuard.push(value.name);
        continue;
      }
      controllersUsingGuard.push(value.name);
      for (const name of Object.getOwnPropertyNames(value.prototype)) {
        const handler = value.prototype[name] as object;
        if (name === 'constructor' || typeof handler !== 'function') continue;
        if (Reflect.getMetadata('path', handler) === undefined) continue; // not a route
        routes.push({ label: `${value.name}.${name}`, handler });
      }
    }
  }

  it('puts PermissionsGuard on every controller that declares a permission', () => {
    expect(decoratedWithoutGuard).toEqual([]);
  });

  it('finds the converted controllers', () => {
    expect(controllersUsingGuard.length).toBeGreaterThan(30);
  });

  it('gives every route a @RequirePermission or an explicit @Roles', () => {
    const open = routes
      .filter(
        ({ handler }) =>
          !Reflect.getMetadata(REQUIRED_PERMISSION_KEY, handler) &&
          !Reflect.getMetadata('roles', handler),
      )
      .map((r) => r.label);
    expect(open).toEqual([]);
  });
});
