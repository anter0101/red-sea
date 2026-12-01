import {
  ConflictException,
  Injectable,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import { LessThan, Repository } from 'typeorm';

import { IdempotencyKey, IdempotencyKeyStatus } from './idempotency-key.entity';

export const IDEMPOTENCY_KEY_MAX_LENGTH = 100;
/** A claim older than this belongs to a request that died (restart, crash) and can be taken over. */
const STALE_CLAIM_MS = 5 * 60 * 1000;
const KEEP_KEYS_MS = 24 * 60 * 60 * 1000;

export interface IdempotencyRequest {
  key: string;
  userId: number;
  method: string;
  path: string;
  body: unknown;
}

export type IdempotencyClaim =
  { kind: 'claimed'; id: number } | { kind: 'replay'; status: number; body: unknown };

@Injectable()
export class IdempotencyService {
  private readonly logger = new Logger(IdempotencyService.name);

  constructor(
    @InjectRepository(IdempotencyKey)
    private readonly repository: Repository<IdempotencyKey>,
  ) {}

  static hashRequest(method: string, path: string, body: unknown): string {
    return createHash('sha256')
      .update(`${method} ${path} ${JSON.stringify(body ?? null)}`)
      .digest('hex');
  }

  /**
   * Claims the key for this request, or returns the stored response of the request that already
   * used it. Throws 409 while the first request is still running and 422 when the key was used
   * for a different request.
   */
  async claim(request: IdempotencyRequest): Promise<IdempotencyClaim> {
    const requestHash = IdempotencyService.hashRequest(request.method, request.path, request.body);

    const inserted = await this.repository
      .createQueryBuilder()
      .insert()
      .into(IdempotencyKey)
      .values({
        key: request.key,
        userId: request.userId,
        method: request.method,
        path: request.path,
        requestHash,
        status: IdempotencyKeyStatus.IN_PROGRESS,
      })
      .orIgnore()
      .returning(['id'])
      .execute();

    const insertedId = (inserted.raw as Array<{ id: number }>)[0]?.id;
    if (insertedId) return { kind: 'claimed', id: insertedId };

    const existing = await this.repository.findOne({
      where: { userId: request.userId, key: request.key },
    });
    // Released between the insert and this read: claim it again.
    if (!existing) return this.claim(request);

    if (existing.requestHash !== requestHash) {
      throw new UnprocessableEntityException(
        'Idempotency-Key was already used for a different request',
      );
    }

    if (existing.status === IdempotencyKeyStatus.COMPLETED) {
      return {
        kind: 'replay',
        status: existing.responseStatus ?? 201,
        body: existing.responseBody ?? null,
      };
    }

    if (Date.now() - existing.createdAt.getTime() > STALE_CLAIM_MS) {
      await this.repository.update({ id: existing.id }, { createdAt: new Date() });
      return { kind: 'claimed', id: existing.id };
    }

    throw new ConflictException('This request is already being processed');
  }

  async complete(id: number, status: number, body: unknown): Promise<void> {
    await this.repository.update(
      { id },
      {
        status: IdempotencyKeyStatus.COMPLETED,
        responseStatus: status,
        // Stored as plain JSON, the same shape the client received.
        responseBody: body === undefined ? null : JSON.parse(JSON.stringify(body)),
      },
    );
  }

  /** A failed request frees its key, so the user can fix the input and send it again. */
  async release(id: number): Promise<void> {
    await this.repository.delete({ id });
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async purgeOldKeys(): Promise<void> {
    const result = await this.repository.delete({
      createdAt: LessThan(new Date(Date.now() - KEEP_KEYS_MS)),
    });
    this.logger.debug(`Purged ${result.affected ?? 0} old idempotency keys`);
  }
}
