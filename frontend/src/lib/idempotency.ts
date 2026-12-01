export const IDEMPOTENCY_HEADER = 'Idempotency-Key';

/** How long the same request keeps the same key: covers double clicks, timeouts and reloads. */
export const IDEMPOTENCY_WINDOW_MS = 2 * 60 * 1000;

const STORAGE_KEY = 'idempotency-keys';

interface KeyEntry {
  key: string;
  at: number;
}

type KeyMap = Record<string, KeyEntry>;

function newKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function readMap(): KeyMap {
  if (typeof window === 'undefined') {
    return {};
  }
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as KeyMap) : {};
  } catch {
    return {};
  }
}

function writeMap(map: KeyMap): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Storage full or blocked: the in-flight lock still prevents double clicks.
  }
}

/** A short stable hash, so the stored map does not hold whole request bodies. */
export function fingerprint(method: string, url: string, body: unknown): string {
  const text = `${method.toUpperCase()} ${url} ${typeof body === 'string' ? body : JSON.stringify(body ?? null)}`;
  let hash = 5381;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  }
  return `${(hash >>> 0).toString(36)}:${text.length}`;
}

/**
 * Returns the key for this request: the same request sent again within the window gets the same
 * key, so the backend replays the first response instead of creating the record twice.
 */
export function idempotencyKeyFor(
  method: string,
  url: string,
  body: unknown,
  now = Date.now(),
): string {
  const map = readMap();
  for (const [id, entry] of Object.entries(map)) {
    if (now - entry.at > IDEMPOTENCY_WINDOW_MS) {
      delete map[id];
    }
  }

  const id = fingerprint(method, url, body);
  const existing = map[id];
  const key = existing?.key ?? newKey();
  map[id] = { key, at: existing?.at ?? now };
  writeMap(map);
  return key;
}

/** Requests whose body can't be compared (uploads) don't get a key. */
export function isKeyableBody(body: unknown): boolean {
  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    return false;
  }
  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    return false;
  }
  return true;
}
