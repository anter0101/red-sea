import axios from 'axios';

import { isPublicPath, localeFromPathname, loginPath } from '@/lib/auth-paths';
import { IDEMPOTENCY_HEADER, idempotencyKeyFor, isKeyableBody } from '@/lib/idempotency';

const timeout = 1000 * 60;

const client = axios.create({
  baseURL: process.env.NEXT_PUBLIC_BACKEND_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json; charset=UTF-8',
    'X-TENANT-ID': 'dms',
  },
  timeout,
});

client.interceptors.request.use((config) => {
  const method = (config.method ?? 'get').toUpperCase();
  if (method !== 'POST' || config.headers.has(IDEMPOTENCY_HEADER) || !isKeyableBody(config.data)) {
    return config;
  }
  config.headers.set(IDEMPOTENCY_HEADER, idempotencyKeyFor(method, config.url ?? '', config.data));
  return config;
});

let isRedirectingToLogin = false;

async function redirectToLoginOnUnauthorized() {
  if (typeof window === 'undefined' || isRedirectingToLogin) {
    return;
  }

  const { pathname } = window.location;
  if (isPublicPath(pathname)) {
    return;
  }

  isRedirectingToLogin = true;

  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // Session may already be invalid; still send the user to login.
  }

  window.location.replace(loginPath(localeFromPathname(pathname)));
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      await redirectToLoginOnUnauthorized();
    }
    return Promise.reject(error);
  },
);

export default client;
