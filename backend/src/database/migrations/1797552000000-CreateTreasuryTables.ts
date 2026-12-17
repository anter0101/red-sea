import { MigrationInterface, QueryRunner } from 'typeorm';

const BASE_COLUMNS = `
  "created_by" varchar NULL,
  "created_at" timestamptz NULL,
  "updated_by" varchar NULL,
  "updated_at" timestamptz NULL,
  "deleted_by" varchar NULL,
  "deleted_at" timestamptz NULL
`;

/** Bank accounts, receipt and payment vouchers, checks, and the invoice collection link. */
export class CreateTreasuryTables1797552000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "document_sequences" (
        "key" varchar(40) PRIMARY KEY,
        "next_value" int NOT NULL
      )
    `);
    await queryRunner.query(`
      INSERT INTO "document_sequences" ("key", "next_value") VALUES
        ('RECEIPT_VOUCHER', 1), ('PAYMENT_VOUCHER', 1),
        ('RECEIVABLE_CHECK', 1), ('PAYABLE_CHECK', 1)
    `);

    await queryRunner.query(`
      CREATE TABLE "bank_accounts" (
        "id" SERIAL PRIMARY KEY,
        "bank_name" varchar(120) NOT NULL,
        "account_number" varchar(60) NOT NULL,
        "account_id" int NOT NULL UNIQUE REFERENCES "accounts"("id"),
        ${BASE_COLUMNS},
        CONSTRAINT "UQ_bank_accounts_number" UNIQUE ("bank_name", "account_number")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "vouchers" (
        "id" SERIAL PRIMARY KEY,
        "type" varchar(10) NOT NULL,
        "number" int NOT NULL,
        "method" varchar(10) NOT NULL,
        "date" date NOT NULL,
        "amount" numeric(12,2) NOT NULL CHECK ("amount" > 0),
        "party_name" varchar(255) NOT NULL,
        "purpose" varchar(500) NOT NULL,
        "money_account_id" int NOT NULL REFERENCES "accounts"("id"),
        "counter_account_id" int NOT NULL REFERENCES "accounts"("id"),
        "bank_account_id" int NULL REFERENCES "bank_accounts"("id"),
        "transaction_id" int NULL REFERENCES "transactions"("id"),
        ${BASE_COLUMNS},
        CONSTRAINT "UQ_vouchers_type_number" UNIQUE ("type", "number")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "checks" (
        "id" SERIAL PRIMARY KEY,
        "direction" varchar(12) NOT NULL,
        "number" int NOT NULL,
        "check_number" varchar(60) NOT NULL,
        "kind" varchar(12) NOT NULL,
        "status" varchar(10) NOT NULL DEFAULT 'PENDING',
        "date" date NOT NULL,
        "due_date" date NULL,
        "amount" numeric(12,2) NOT NULL CHECK ("amount" > 0),
        "party_name" varchar(255) NOT NULL,
        "purpose" varchar(500) NOT NULL,
        "bank_name" varchar(120) NULL,
        "bank_account_id" int NULL REFERENCES "bank_accounts"("id"),
        "counter_account_id" int NOT NULL REFERENCES "accounts"("id"),
        "voucher_id" int NULL REFERENCES "vouchers"("id"),
        "issue_transaction_id" int NULL REFERENCES "transactions"("id"),
        "settlement_transaction_id" int NULL REFERENCES "transactions"("id"),
        "settled_date" date NULL,
        ${BASE_COLUMNS},
        CONSTRAINT "UQ_checks_direction_number" UNIQUE ("direction", "number")
      )
    `);

    await queryRunner.query(
      `ALTER TABLE "invoices" ADD "voucher_id" int NULL REFERENCES "vouchers"("id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "invoices" DROP COLUMN "voucher_id"`);
    await queryRunner.query(`DROP TABLE "checks"`);
    await queryRunner.query(`DROP TABLE "vouchers"`);
    await queryRunner.query(`DROP TABLE "bank_accounts"`);
    await queryRunner.query(`DROP TABLE "document_sequences"`);
  }
}
