import { ExpiringDocumentsService } from './expiring-documents.service';

const user = (over: Record<string, unknown> = {}) => ({
  id: 1,
  firstName: 'Omar',
  lastName: 'Ali',
  email: 'omar@test.com',
  role: 'DRIVER',
  ...over,
});

function build(rows: { users?: unknown[]; attachments?: unknown[]; drivers?: unknown[] }) {
  const repo = (list: unknown[] = []) => ({ find: jest.fn().mockResolvedValue(list) });
  return new ExpiringDocumentsService(
    repo(rows.users) as never,
    repo(rows.attachments) as never,
    repo(rows.drivers) as never,
  );
}

const NOW = new Date('2026-12-21T10:00:00Z');

describe('ExpiringDocumentsService', () => {
  it('merges the three sources, classifies them and sorts the oldest first', async () => {
    const service = build({
      users: [user({ id: 1, personalIdExpiryDate: '2026-12-31' })],
      attachments: [
        {
          type: 'INSURANCE',
          documentExpiryDate: '2026-12-01',
          user: user({ id: 2, firstName: 'Sara' }),
        },
      ],
      drivers: [{ licenseExpiryDate: '2027-02-15', user: user({ id: 3 }) }],
    });

    const result = await service.find(30, NOW);

    expect(result.items.map((i) => [i.userId, i.documentType, i.state, i.daysLeft])).toEqual([
      [2, 'INSURANCE', 'EXPIRED', -20],
      [1, 'PERSONALID', 'SOON', 10],
    ]);
    expect(result).toMatchObject({ expired: 1, soon: 1, windowDays: 30 });
  });

  it('skips rows without a date or a user and names people sensibly', async () => {
    const service = build({
      users: [
        user({
          id: 4,
          firstName: undefined,
          lastName: undefined,
          username: 'abu',
          personalIdExpiryDate: '2026-12-22',
        }),
      ],
      attachments: [
        { type: 'PERSONALID', documentExpiryDate: null, user: user({ id: 5 }) },
        { type: 'PERSONALID', documentExpiryDate: '2026-12-22', user: null },
      ],
    });

    const result = await service.find(30, NOW);

    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ userId: 4, name: 'abu', daysLeft: 1 });
  });

  it('keeps documents expiring today as SOON, not expired', async () => {
    const service = build({ users: [user({ personalIdExpiryDate: '2026-12-21' })] });
    const result = await service.find(7, NOW);
    expect(result.items[0]).toMatchObject({ state: 'SOON', daysLeft: 0 });
  });
});
