import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateIdempotencyKeysTable1796083200000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "idempotency_keys" (
        "id" SERIAL PRIMARY KEY,
        "key" varchar(100) NOT NULL,
        "user_id" int NOT NULL,
        "method" varchar(10) NOT NULL,
        "path" varchar(500) NOT NULL,
        "request_hash" varchar(64) NOT NULL,
        "status" varchar(20) NOT NULL,
        "response_status" int NULL,
        "response_body" jsonb NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "idx_idempotency_keys_user_key" ON "idempotency_keys" ("user_id", "key")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_idempotency_keys_created_at" ON "idempotency_keys" ("created_at")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "idempotency_keys"`);
  }
}
