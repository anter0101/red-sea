import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Vouchers share one number sequence (receipts and payments), and so do checks (received and
 * issued). Rows made with the per-type sequences are renumbered in creation order.
 */
export class SharedDocumentSequences1797552000001 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "vouchers" DROP CONSTRAINT "UQ_vouchers_type_number"`);
    await queryRunner.query(`ALTER TABLE "checks" DROP CONSTRAINT "UQ_checks_direction_number"`);
    for (const table of ['vouchers', 'checks']) {
      await queryRunner.query(`
        UPDATE "${table}" t SET "number" = ranked.n
        FROM (SELECT "id", ROW_NUMBER() OVER (ORDER BY "id") AS n FROM "${table}") ranked
        WHERE t."id" = ranked."id"
      `);
    }
    await queryRunner.query(
      `ALTER TABLE "vouchers" ADD CONSTRAINT "UQ_vouchers_number" UNIQUE ("number")`,
    );
    await queryRunner.query(
      `ALTER TABLE "checks" ADD CONSTRAINT "UQ_checks_number" UNIQUE ("number")`,
    );
    await queryRunner.query(`DELETE FROM "document_sequences"`);
    await queryRunner.query(`
      INSERT INTO "document_sequences" ("key", "next_value") VALUES
        ('VOUCHER', (SELECT COALESCE(MAX("number"), 0) + 1 FROM "vouchers")),
        ('CHECK', (SELECT COALESCE(MAX("number"), 0) + 1 FROM "checks"))
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "vouchers" DROP CONSTRAINT "UQ_vouchers_number"`);
    await queryRunner.query(`ALTER TABLE "checks" DROP CONSTRAINT "UQ_checks_number"`);
    await queryRunner.query(
      `ALTER TABLE "vouchers" ADD CONSTRAINT "UQ_vouchers_type_number" UNIQUE ("type", "number")`,
    );
    await queryRunner.query(
      `ALTER TABLE "checks" ADD CONSTRAINT "UQ_checks_direction_number" UNIQUE ("direction", "number")`,
    );
    await queryRunner.query(`DELETE FROM "document_sequences"`);
    await queryRunner.query(`
      INSERT INTO "document_sequences" ("key", "next_value") VALUES
        ('RECEIPT_VOUCHER', (SELECT COALESCE(MAX("number"), 0) + 1 FROM "vouchers" WHERE "type" = 'RECEIPT')),
        ('PAYMENT_VOUCHER', (SELECT COALESCE(MAX("number"), 0) + 1 FROM "vouchers" WHERE "type" = 'PAYMENT')),
        ('RECEIVABLE_CHECK', (SELECT COALESCE(MAX("number"), 0) + 1 FROM "checks" WHERE "direction" = 'RECEIVABLE')),
        ('PAYABLE_CHECK', (SELECT COALESCE(MAX("number"), 0) + 1 FROM "checks" WHERE "direction" = 'PAYABLE'))
    `);
  }
}
