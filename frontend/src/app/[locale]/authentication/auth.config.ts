import type { NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { AxiosError } from 'axios';

import client from '@/lib/client';
import {
  isSessionPastMaxAge,
  SESSION_MAX_AGE_SECONDS,
  sessionExpiresAt,
} from '@/lib/session-lifetime';

// Server-side calls cannot use a relative URL. In Docker the public backend URL
// is empty (the browser goes through nginx), so BACKEND_INTERNAL_URL points
// at the backend container instead.
const serverBaseURL = process.env.BACKEND_INTERNAL_URL || undefined;

export const authConfig = {
  pages: {
    signIn: '/login',
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'text' },
        password: { label: 'Password', type: 'password' },
        token: { label: 'Token', type: 'text' },
        user: { label: 'User', type: 'text' },
      },
      async authorize(credentials) {
        const { email, password, token, user } = credentials as {
          email: string;
          password: string;
          token?: string;
          user?: string;
        };

        // Case 1: Direct user and token provided (from OTP verification)
        if (token && user) {
          try {
            const userData = typeof user === 'string' ? JSON.parse(user) : user;
            return {
              ...userData,
              token,
              role: userData.role || 'user',
              permissions: Array.isArray(userData.permissions) ? userData.permissions : undefined,
            };
          } catch (error) {
            console.error('Error parsing user data:', error);
            return null;
          }
        }

        // Case 2: Regular email/password login
        try {
          const response = await client.post(
            '/api/auth/login',
            { email, password },
            { baseURL: serverBaseURL ?? client.defaults.baseURL },
          );
          if (!response?.data?.user || !response?.data?.token) {
            throw new Error('Invalid credentials');
          }

          return {
            ...response.data.user,
            token: response.data.token,
            role: response.data.user.role || 'user',
            permissions: response.data.permissions as string[] | undefined,
          };
        } catch (error) {
          console.error('Authentication error:', error);
          if (error instanceof AxiosError && error.response) {
            console.error('Error response data:', error.response.data);
            console.error('Error response status:', error.response.status);
            console.error('Error response headers:', error.response.headers);
            // Don't throw error, return null instead
            // NextAuth will handle this as failed authentication
            return null;
          }
          return null;
        }
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
  callbacks: {
    // Access control + locale redirects live in `src/middleware.ts`.
    authorized: () => true,
    async jwt({ token, user, trigger }) {
      const now = Math.floor(Date.now() / 1000);
      if (user) {
        token.id = user.id as string;
        token.email = user.email;
        token.token = user.token;
        token.role = user.role || 'user';
        token.permissions = user.permissions;
        token.loggedInAt = now;
        return token;
      }

      // Auth.js re-issues the cookie on every session read. loggedInAt is the
      // real clock, so the session still ends 6 hours after login.
      const loggedInAt = typeof token.loggedInAt === 'number' ? token.loggedInAt : undefined;
      if (isSessionPastMaxAge(loggedInAt, now)) {
        return null;
      }

      // The browser asks for this after a role changed. The list always comes
      // from the API, never from the browser.
      if (trigger === 'update' && token.token) {
        try {
          const res = await client.get<{ permissions?: string[] }>('/api/auth/me', {
            baseURL: serverBaseURL ?? client.defaults.baseURL,
            headers: { Authorization: `Bearer ${token.token}` },
          });
          if (Array.isArray(res.data?.permissions)) token.permissions = res.data.permissions;
        } catch {
          // Keep the list we have; the API still enforces every request.
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.email = token.email as string;
        session.token = token.token as string;
        session.user.role = token.role as string;
        session.user.permissions = token.permissions as string[] | undefined;
        if (typeof token.loggedInAt === 'number') {
          // The callback types this field as Date & string (database session intersected
          // with the JWT session). At runtime it is an ISO string.
          session.expires = sessionExpiresAt(token.loggedInAt) as typeof session.expires;
        }
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
  trustHost: true,
} satisfies NextAuthConfig;
