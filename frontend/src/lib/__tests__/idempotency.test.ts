import {
  fingerprint,
  IDEMPOTENCY_WINDOW_MS,
  idempotencyKeyFor,
  isKeyableBody,
} from '@/lib/idempotency';

describe('idempotencyKeyFor', () => {
  beforeEach(() => sessionStorage.clear());

  it('reuses the key for the same request inside the window', () => {
    const a = idempotencyKeyFor('POST', '/api/branches', { name: 'A' }, 1000);
    const b = idempotencyKeyFor('POST', '/api/branches', { name: 'A' }, 2000);
    expect(b).toBe(a);
  });

  it('uses a new key for a different body', () => {
    const a = idempotencyKeyFor('POST', '/api/branches', { name: 'A' }, 1000);
    const b = idempotencyKeyFor('POST', '/api/branches', { name: 'B' }, 1000);
    expect(b).not.toBe(a);
  });

  it('uses a new key once the window has passed', () => {
    const a = idempotencyKeyFor('POST', '/api/branches', { name: 'A' }, 1000);
    const b = idempotencyKeyFor(
      'POST',
      '/api/branches',
      { name: 'A' },
      1000 + IDEMPOTENCY_WINDOW_MS + 1,
    );
    expect(b).not.toBe(a);
  });

  it('survives a reload through sessionStorage', () => {
    const a = idempotencyKeyFor('POST', '/api/x', { v: 1 }, 1000);
    expect(sessionStorage.getItem('idempotency-keys')).toContain(a);
  });
});

describe('fingerprint', () => {
  it('differs by url', () => {
    expect(fingerprint('POST', '/a', {})).not.toBe(fingerprint('POST', '/b', {}));
  });
});

describe('isKeyableBody', () => {
  it('skips uploads', () => {
    expect(isKeyableBody(new FormData())).toBe(false);
    expect(isKeyableBody({ a: 1 })).toBe(true);
  });
});
