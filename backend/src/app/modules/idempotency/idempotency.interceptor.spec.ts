import { ConflictException, type CallHandler, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { lastValueFrom, of, throwError } from 'rxjs';

import { IdempotencyInterceptor } from './idempotency.interceptor';
import type { IdempotencyService } from './idempotency.service';

function context(headers: Record<string, string>, method = 'POST', user: unknown = { id: 7 }) {
  const response = { status: jest.fn(), setHeader: jest.fn() };
  const request = { method, headers, user, originalUrl: '/api/branches?x=1', body: { name: 'A' } };
  const ctx = {
    getType: () => 'http',
    getHandler: () => () => undefined,
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
  } as unknown as ExecutionContext;
  return { ctx, response };
}

function build(claim: jest.Mock) {
  const service = {
    claim,
    complete: jest.fn().mockResolvedValue(undefined),
    release: jest.fn().mockResolvedValue(undefined),
  };
  const interceptor = new IdempotencyInterceptor(
    service as unknown as IdempotencyService,
    new Reflector(),
  );
  return { interceptor, service };
}

const handler = (result: unknown): CallHandler & { handle: jest.Mock } => ({
  handle: jest.fn(() => of(result)),
});

describe('IdempotencyInterceptor', () => {
  it('passes requests without the header straight through', async () => {
    const { interceptor, service } = build(jest.fn());
    const next = handler({ id: 1 });
    const out = await interceptor.intercept(context({}).ctx, next);
    await expect(lastValueFrom(out)).resolves.toEqual({ id: 1 });
    expect(service.claim).not.toHaveBeenCalled();
  });

  it('ignores GET requests', async () => {
    const { interceptor, service } = build(jest.fn());
    await interceptor.intercept(context({ 'idempotency-key': 'k' }, 'GET').ctx, handler(null));
    expect(service.claim).not.toHaveBeenCalled();
  });

  it('runs the handler once and stores the response', async () => {
    const { interceptor, service } = build(jest.fn().mockResolvedValue({ kind: 'claimed', id: 4 }));
    const next = handler({ id: 1 });
    const out = await interceptor.intercept(context({ 'idempotency-key': 'k' }).ctx, next);
    await expect(lastValueFrom(out)).resolves.toEqual({ id: 1 });
    expect(next.handle).toHaveBeenCalledTimes(1);
    expect(service.claim).toHaveBeenCalledWith(expect.objectContaining({ path: '/api/branches' }));
    expect(service.complete).toHaveBeenCalledWith(4, 201, { id: 1 });
  });

  it('replays without calling the handler', async () => {
    const { interceptor } = build(
      jest.fn().mockResolvedValue({ kind: 'replay', status: 201, body: { id: 1 } }),
    );
    const next = handler({ id: 2 });
    const { ctx, response } = context({ 'idempotency-key': 'k' });
    const out = await interceptor.intercept(ctx, next);
    await expect(lastValueFrom(out)).resolves.toEqual({ id: 1 });
    expect(next.handle).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(201);
  });

  it('releases the key when the handler fails', async () => {
    const { interceptor, service } = build(jest.fn().mockResolvedValue({ kind: 'claimed', id: 4 }));
    const error = new Error('boom');
    const next = { handle: jest.fn(() => throwError(() => error)) };
    const out = await interceptor.intercept(context({ 'idempotency-key': 'k' }).ctx, next);
    await expect(lastValueFrom(out)).rejects.toBe(error);
    expect(service.release).toHaveBeenCalledWith(4);
    expect(service.complete).not.toHaveBeenCalled();
  });

  it('lets a 409 from the claim reach the client', async () => {
    const { interceptor } = build(jest.fn().mockRejectedValue(new ConflictException()));
    await expect(
      interceptor.intercept(context({ 'idempotency-key': 'k' }).ctx, handler(null)),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
