import { MigrationInterface, QueryRunner } from 'typeorm';

const MODULE = 'hr';
const ACTIONS = ['view', 'create', 'edit', 'delete'];

/** Adds the HR module's four permissions and gives them to the ADMIN role. */
export class AddHrPermissions1797724800000 implements MigrationInterface {
  name = 'AddHrPermissions1797724800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const [{ max }] = (await queryRunner.query(
      `SELECT COALESCE(MAX("sort_order"), 0) AS max FROM "permissions"`,
    )) as Array<{ max: number }>;

    let order = Number(max);
    for (const action of ACTIONS) {
      order += 1;
      await queryRunner.query(
        `INSERT INTO "permissions" ("key", "module", "action", "sort_order")
         VALUES ($1, $2, $3, $4) ON CONFLICT ("key") DO NOTHING`,
        [`${MODULE}:${action}`, MODULE, action, order],
      );
    }

    await queryRunner.query(
      `INSERT INTO "role_permissions" ("role_id", "permission_id")
       SELECT r."id", p."id" FROM "roles" r, "permissions" p
       WHERE r."name" = 'ADMIN' AND p."module" = $1
       ON CONFLICT DO NOTHING`,
      [MODULE],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "role_permissions" WHERE "permission_id" IN (SELECT "id" FROM "permissions" WHERE "module" = $1)`,
      [MODULE],
    );
    await queryRunner.query(`DELETE FROM "permissions" WHERE "module" = $1`, [MODULE]);
  }
}
