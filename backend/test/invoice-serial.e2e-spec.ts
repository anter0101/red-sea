/**
 * Needs a throwaway Postgres that already has the migrations applied
 * (start the app once against it), reached through the DATABASE_* variables.
 */
import { DataSource } from 'typeorm';
import { CompanySettings } from '../src/app/modules/company-settings/company-settings.entity';
import { allocateInvoiceNumber } from '../src/app/modules/company-settings/invoice-serial';

describe('invoice serial against Postgres (e2e)', () => {
  let dataSource: DataSource;
  let original: CompanySettings;

  const issue = () => dataSource.transaction((manager) => allocateInvoiceNumber(manager));
  const setNext = (value: number) =>
    dataSource
      .getRepository(CompanySettings)
      .update(original.id, { invoiceStartNumber: value, invoiceNextNumber: value });

  beforeAll(async () => {
    dataSource = await new DataSource({
      type: 'postgres',
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT),
      username: process.env.DATABASE_USER,
      password: process.env.DATABASE_PASSWORD,
      database: process.env.DATABASE_NAME,
      entities: [CompanySettings],
      extra: { max: 10 },
    }).initialize();
    [original] = await dataSource
      .getRepository(CompanySettings)
      .find({ order: { id: 'ASC' }, take: 1 });
  });

  afterAll(async () => {
    await dataSource.getRepository(CompanySettings).update(original.id, {
      invoiceStartNumber: original.invoiceStartNumber ?? null,
      invoiceNextNumber: original.invoiceNextNumber ?? null,
    });
    await dataSource.destroy();
  });

  it('gives concurrent issues consecutive numbers', async () => {
    await setNext(1001);

    const numbers = await Promise.all(Array.from({ length: 25 }, issue));

    expect(numbers.map(Number).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 25 }, (_, index) => 1001 + index),
    );
  });

  it('gives the number back when the issue fails, without a gap for those waiting', async () => {
    await setNext(2001);
    const failing = () =>
      dataSource.transaction(async (manager) => {
        await allocateInvoiceNumber(manager);
        throw new Error('issue failed');
      });

    const results = await Promise.allSettled([issue(), failing(), issue(), failing(), issue()]);

    const numbers = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    expect(numbers.sort()).toEqual(['2001', '2002', '2003']);
  });
});
