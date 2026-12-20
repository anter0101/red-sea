import { baseColumns } from 'src/core/utils/base.migration';
import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

/** Salary payments / deductions / loan repayments per month, and loans (سلف) given to people. */
export class CreatePayrollEntriesAndLoans1797897600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const [idColumn, ...otherBaseColumns] = baseColumns;

    await queryRunner.createTable(
      new Table({
        name: 'payroll_entries',
        columns: [
          idColumn,
          { name: 'user_id', type: 'int', isNullable: false },
          { name: 'month', type: 'varchar', length: '7', isNullable: false },
          { name: 'type', type: 'varchar', length: '20', isNullable: false },
          { name: 'amount', type: 'decimal', precision: 12, scale: 2, isNullable: false },
          { name: 'note', type: 'text', isNullable: true },
          { name: 'transaction_id', type: 'int', isNullable: true },
          ...otherBaseColumns,
        ],
      }),
    );
    await queryRunner.createIndex(
      'payroll_entries',
      new TableIndex({ name: 'IDX_payroll_entries_month', columnNames: ['month', 'user_id'] }),
    );
    await queryRunner.createForeignKey(
      'payroll_entries',
      new TableForeignKey({
        name: 'FK_payroll_entries_user',
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'salary_loans',
        columns: [
          idColumn,
          { name: 'user_id', type: 'int', isNullable: false },
          { name: 'amount', type: 'decimal', precision: 12, scale: 2, isNullable: false },
          { name: 'loan_date', type: 'date', isNullable: false },
          { name: 'note', type: 'text', isNullable: true },
          { name: 'transaction_id', type: 'int', isNullable: true },
          ...otherBaseColumns,
        ],
      }),
    );
    await queryRunner.createIndex(
      'salary_loans',
      new TableIndex({ name: 'IDX_salary_loans_user', columnNames: ['user_id'] }),
    );
    await queryRunner.createForeignKey(
      'salary_loans',
      new TableForeignKey({
        name: 'FK_salary_loans_user',
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('salary_loans', true);
    await queryRunner.dropTable('payroll_entries', true);
  }
}
