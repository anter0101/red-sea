import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddInvoiceSerialToCompanySettings1797465600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumns('company_settings', [
      new TableColumn({ name: 'invoice_start_number', type: 'int4', isNullable: true }),
      new TableColumn({ name: 'invoice_next_number', type: 'int4', isNullable: true }),
    ]);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumns('company_settings', [
      'invoice_start_number',
      'invoice_next_number',
    ]);
  }
}
