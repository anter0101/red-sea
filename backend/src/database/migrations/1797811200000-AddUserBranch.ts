import { MigrationInterface, QueryRunner } from 'typeorm';

/** A user can belong to a branch (HR → Users). Employees take it as their branch. */
export class AddUserBranch1797811200000 implements MigrationInterface {
  name = 'AddUserBranch1797811200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "branch_id" integer NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "FK_users_branch_id" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_users_branch_id" ON "users" ("branch_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_branch_id"`);
    await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "FK_users_branch_id"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "branch_id"`);
  }
}
