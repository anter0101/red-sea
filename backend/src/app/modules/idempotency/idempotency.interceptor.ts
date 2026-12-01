import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { catchError, from, mergeMap, Observable, of, throwError } from 'rxjs';

import { IDEMPOTENCY_KEY_MAX_LENGTH, IdempotencyService } from './idempotency.service';

import type { Request } from 'src/core/utils/request';

export const IDEMPOTENCY_HEADER = 'idempotency-key';

/**
 * Makes a POST safe to retry: requests that carry an `Idempotency-Key` header run once per key and
 * user, and a repeat gets the first response back instead of creating the record again.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly idempotencyService: IdempotencyService,
    private readonly reflector: Reflector,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    if (context.getType() !== 'http') return next.handle();

    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const key = request.headers[IDEMPOTENCY_HEADER];
    const userId = request.user?.id;

    if (request.method !== 'POST' || typeof key !== 'string' || !key || !userId) {
      return next.handle();
    }
    if (key.length > IDEMPOTENCY_KEY_MAX_LENGTH) {
      throw new BadRequestException('Idempotency-Key is too long');
    }

    const claim = await this.idempotencyService.claim({
      key,
      userId: Number(userId),
      method: request.method,
      path: request.originalUrl.split('?')[0],
      body: request.body,
    });

    if (claim.kind === 'replay') {
      response.status(claim.status);
      response.setHeader('Idempotent-Replayed', 'true');
      return of(claim.body);
    }

    const status =
      this.reflector.get<number>(HTTP_CODE_METADATA, context.getHandler()) ?? HttpStatus.CREATED;

    return next.handle().pipe(
      mergeMap((body: unknown) =>
        from(this.idempotencyService.complete(claim.id, status, body).then(() => body)),
      ),
      catchError((error: unknown) =>
        from(this.idempotencyService.release(claim.id)).pipe(
          mergeMap(() => throwError(() => error)),
        ),
      ),
    );
  }
}
