import { ConflictException, UnprocessableEntityException } from '@nestjs/common';

import { IdempotencyKeyStatus } from './idempotency-key.entity';
import { IdempotencyService } from './idempotency.service';

const request = {
  key: 'k-1',
  userId: 7,
  method: 'POST',
  path: '/api/journey-policies/with-journey',
  body: { a: 1 },
};
const requestHash = IdempotencyService.hashRequest(request.method, request.path, request.body);

function build(options: { insertedId?: number; existing?: Record<string, unknown> | null }) {
  const execute = jest.fn().mockResolvedValue({
    raw: options.insertedId ? [{ id: options.insertedId }] : [],
  });
  const queryBuilder = {
    insert: jest.fn().mockReturnThis(),
    into: jest.fn().mockReturnThis(),
    values: jest.fn().mockReturnThis(),
    orIgnore: jest.fn().mockReturnThis(),
    returning: jest.fn().mockReturnThis(),
    execute,
  };
  const repository = {
    createQueryBuilder: jest.fn(() => queryBuilder),
    findOne: jest.fn().mockResolvedValue(options.existing ?? null),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const service = new IdempotencyService(repository as never);
  return { service, repository };
}

describe('IdempotencyService.claim', () => {
  it('claims a new key', async () => {
    const { service } = build({ insertedId: 3 });
    await expect(service.claim(request)).resolves.toEqual({ kind: 'claimed', id: 3 });
  });

  it('replays the stored response of a completed request', async () => {
    const { service } = build({
      existing: {
        id: 3,
        requestHash,
        status: IdempotencyKeyStatus.COMPLETED,
        responseStatus: 201,
        responseBody: { journey: { id: 9 } },
        createdAt: new Date(),
      },
    });
    await expect(service.claim(request)).resolves.toEqual({
      kind: 'replay',
      status: 201,
      body: { journey: { id: 9 } },
    });
  });

  it('rejects a request that is still running with 409', async () => {
    const { service } = build({
      existing: {
        id: 3,
        requestHash,
        status: IdempotencyKeyStatus.IN_PROGRESS,
        createdAt: new Date(),
      },
    });
    await expect(service.claim(request)).rejects.toBeInstanceOf(ConflictException);
  });

  it('takes over a stale claim', async () => {
    const { service, repository } = build({
      existing: {
        id: 3,
        requestHash,
        status: IdempotencyKeyStatus.IN_PROGRESS,
        createdAt: new Date(Date.now() - 10 * 60 * 1000),
      },
    });
    await expect(service.claim(request)).resolves.toEqual({ kind: 'claimed', id: 3 });
    expect(repository.update).toHaveBeenCalled();
  });

  it('rejects the same key with a different body with 422', async () => {
    const { service } = build({
      existing: {
        id: 3,
        requestHash: 'other',
        status: IdempotencyKeyStatus.COMPLETED,
        createdAt: new Date(),
      },
    });
    await expect(service.claim(request)).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});
