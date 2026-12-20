import { baseColumns } from 'src/core/utils/base.migration';
import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

// Self-contained on purpose: a migration must not change when the catalog file changes.
const MODULES = [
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
];
const ACTIONS = ['view', 'create', 'edit', 'delete'];

const allKeys = MODULES.flatMap((m) => ACTIONS.map((a) => `${m}:${a}`));

// Starting permissions for the roles that existed as an enum.
// ADMIN: everything. USER: read-only everywhere except billing (the old USER role could read
// accounting and office requests, never invoices or treasury). DATA_ENTRY: office work.
const SYSTEM_ROLES: { name: string; description: string; keys: string[] }[] = [
  { name: 'ADMIN', description: 'Full access', keys: allKeys },
  {
    name: 'USER',
    description: 'Read-only access to everything except invoices and treasury',
    keys: MODULES.filter((m) => m !== 'billing').map((m) => `${m}:view`),
  },
  {
    name: 'DATA_ENTRY',
    description: 'Office data entry',
    keys: ['office:view', 'office:create', 'office:edit'],
  },
  { name: 'DRIVER', description: 'Driver (no menu access)', keys: [] },
  { name: 'DRIVER_ASSISTANT', description: 'Driver assistant (no menu access)', keys: [] },
];

export class CreateRolesAndPermissions1797638400000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const [idColumn, ...otherBaseColumns] = baseColumns;

    await queryRunner.createTable(
      new Table({
        name: 'permissions',
        columns: [
          idColumn,
          { name: 'key', type: 'varchar', length: '100', isNullable: false },
          { name: 'module', type: 'varchar', length: '50', isNullable: false },
          { name: 'action', type: 'varchar', length: '20', isNullable: false },
          { name: 'sort_order', type: 'int', default: 0, isNullable: false },
          ...otherBaseColumns,
        ],
      }),
    );
    await queryRunner.createIndex(
      'permissions',
      new TableIndex({ name: 'IDX_permissions_key', columnNames: ['key'], isUnique: true }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'roles',
        columns: [
          idColumn,
          { name: 'name', type: 'varchar', length: '100', isNullable: false },
          { name: 'description', type: 'varchar', length: '255', isNullable: true },
          { name: 'is_system', type: 'boolean', default: false, isNullable: false },
          ...otherBaseColumns,
        ],
      }),
    );
    await queryRunner.createIndex(
      'roles',
      new TableIndex({ name: 'IDX_roles_name', columnNames: ['name'], isUnique: true }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'role_permissions',
        columns: [
          { name: 'role_id', type: 'int4', isPrimary: true },
          { name: 'permission_id', type: 'int4', isPrimary: true },
        ],
      }),
    );
    await queryRunner.createForeignKeys('role_permissions', [
      new TableForeignKey({
        name: 'FK_role_permissions_role',
        columnNames: ['role_id'],
        referencedTableName: 'roles',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        name: 'FK_role_permissions_permission',
        columnNames: ['permission_id'],
        referencedTableName: 'permissions',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    ]);

    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "role_id" int4 NULL`);
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "FK_users_role" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT`,
    );

    // Permissions: one row per module and action.
    let order = 0;
    for (const module of MODULES) {
      for (const action of ACTIONS) {
        order += 1;
        await queryRunner.query(
          `INSERT INTO "permissions" ("key", "module", "action", "sort_order") VALUES ($1, $2, $3, $4)`,
          [`${module}:${action}`, module, action, order],
        );
      }
    }

    // System roles and their permissions.
    for (const role of SYSTEM_ROLES) {
      await queryRunner.query(
        `INSERT INTO "roles" ("name", "description", "is_system") VALUES ($1, $2, true)`,
        [role.name, role.description],
      );
      if (role.keys.length > 0) {
        await queryRunner.query(
          `INSERT INTO "role_permissions" ("role_id", "permission_id")
           SELECT r."id", p."id" FROM "roles" r, "permissions" p
           WHERE r."name" = $1 AND p."key" = ANY($2::varchar[])`,
          [role.name, role.keys],
        );
      }
    }

    // Link each existing user to the role that matches its enum value.
    await queryRunner.query(
      `UPDATE "users" u SET "role_id" = r."id" FROM "roles" r WHERE r."name" = u."role"::text`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "FK_users_role"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "role_id"`);
    await queryRunner.dropTable('role_permissions');
    await queryRunner.dropTable('roles');
    await queryRunner.dropTable('permissions');
  }
}
