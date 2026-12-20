# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev          # Start dev server with Turbopack
pnpm build        # Production build (also runs on pre-commit)
pnpm lint         # ESLint
pnpm format       # Prettier on src/**
pnpm test         # Jest (jsdom)
pnpm test:coverage # Jest with coverage report (threshold: 70%)
```

To run a single test file:

```bash
pnpm test -- src/path/to/__tests__/file.test.ts
```

Pre-commit hook (Husky) automatically runs `prettier`, `lint`, and `build` — all three must pass before a commit lands.

## Environment Variables

Copy `.env.example` to `.env.local`:

```
NEXTAUTH_SECRET=...
NEXT_PUBLIC_BACKEND_URL=...   # Base URL for the backend API
NEXT_PUBLIC_APP_URL=...
```

## Architecture

### Routing & Locale

All routes live under `src/app/[locale]/`. The middleware (`src/middleware.ts`) redirects bare paths to the default locale (`ar`) and enforces auth — unauthenticated users go to `/{locale}/login`, authenticated users accessing login are sent to `/{locale}/trips`.

Two route groups:

- `(auth)` — public pages: login, forgot-password, reset-password
- `(loggedIn)` — protected pages with the app shell (Header + SideMenu)

Supported locales: `en`, `ar` (default `ar`). Message files live in `messages/{locale}/{namespace}.json`. Use `getLocaleMessages(locale, namespace)` from `src/i18n/i18n-helpers.ts` in server components to load namespaced translations.

### Authentication

NextAuth v5 (`next-auth@5.0.0-beta`) with a credentials provider. Sessions are JWT, max age 7 days. The session token is stored in the `session.token` field and injected into Axios headers by `AuthTokenProvider` (`src/components/providers/auth-token.tsx`), which wraps the entire logged-in layout.

Auth entry points: `src/app/[locale]/authentication/auth.ts` exports `auth`, `signIn`, `signOut`.

**Roles and permissions.** Login returns `permissions` (keys like `cars:view`; modules × view/create/edit/delete, see `src/lib/permissions.ts`). They live in the JWT and `session.user.permissions`.

- `src/middleware.ts` blocks a page when the role lacks `<module>:view` (route → module map in `lib/permissions.ts`); HR pages (`/hr/*`) need the `hr` module. Sessions without a list (older logins) are not blocked and use the old role menu.
- `filterMenuByPermissions` builds the side menu from `<key>:view`.
- `usePermissions()` / `usePermission(module, action)` (`hooks/auth/use-permissions.ts`) and `<Can module action>` (`components/common/can.tsx`) hide buttons. The hook refreshes from `/api/auth/me` and calls `update()` so the JWT follows a role change.
- The HR module (`/hr/users`, `/hr/roles`; `features/hr`, `features/roles`) holds user creation and the roles grid. A role can only hand out permissions its editor holds; only an admin can make another admin. The API is the real check; the frontend only hides things.

### HTTP Client

`src/lib/client.ts` — Axios instance with:

- Base URL from `NEXT_PUBLIC_BACKEND_URL`
- Default headers: `X-TENANT-ID: dms`, `Accept-Language` set per-request by base hooks
- 60-second timeout

### Data Fetching (TanStack Query)

Base hooks in `src/hooks/base/` wrap Axios + React Query:

| Hook                                    | Pattern            | Use case                                                      |
| --------------------------------------- | ------------------ | ------------------------------------------------------------- |
| `useGetAll`                             | `useInfiniteQuery` | Infinite-scroll lists                                         |
| `useGetPaginated`                       | `useQuery`         | Paginated tables with page/pageSize params                    |
| `useGetOne`                             | `useQuery`         | Single-item detail                                            |
| `useCreate` / `useUpdate` / `useDelete` | `useMutation`      | Mutations, auto-invalidate `queryKey`, toast on success/error |

Feature-level API hooks (e.g., `src/features/branches/api/create.ts`) call these base hooks with a specific `endPoint` and `queryKey`.

### Feature Structure

Each domain follows this layout:

```
src/features/{feature}/
  api/          # One file per API call, wraps base hooks
  components/   # React components scoped to this feature
  hooks/        # Page-level orchestration hooks
  types/        # Zod schemas + inferred types
  enums/        # Domain enums
  utils/        # Pure helpers (e.g., Excel export)
  constants/    # Static data
  mappers/      # Field mapping for display
```

Current features: `branches`, `cars`, `clients`, `drivers`, `driver-assistants`, `employees`, `expenses`, `partners`, `suppliers`, `trailers`, `trips`, `warehouse`, `gps`, `accounting` (accounts, transactions, transaction-lines, reports).

### Forms

Simple forms use React Hook Form + Zod via `@hookform/resolvers/zod`. Wizards (cars, trailers, drivers, driver-assistants, office journey) keep the step and the created entity ID in component state; each step fetches/updates the partial entity.

**Drafts.** Create forms and wizards survive leaving the page through one Zustand store, `src/stores/form-drafts.store.ts` (persisted to `localStorage`, keyed by user ID, dropped after 7 days and on logout from the header):

- `useFormDraft({ formKey, form, enabled, dateFields })` from `src/hooks/use-form-draft.ts` restores and autosaves a form. Pass `enabled: false` in edit mode, list `z.date()` fields in `dateFields`, and call `clear()` in the create `onSuccess`. Files are never stored.
- `useWizardDraft(formKey)` stores a wizard's step and IDs.
- Show `<DraftBanner restoredAt onStartOver />` (`components/common/draft-banner.tsx`) at the top of the form.
- If the form resets to its defaults in an effect, call `useFormDraft` after that effect.

**Saving.** Mutations go through `useLockedMutation` (`src/hooks/base/locked-mutation.ts`, already used by `useCreate`/`usePut`/`useDelete`), which ignores a second call while one is running. Save buttons use `<Button loading={isPending}>`. The axios client adds an `Idempotency-Key` to every JSON POST, reused for the same request for 2 minutes, and the backend replays the first response instead of creating twice.

### Tables

`DataTable` (`src/components/main-table/data-table.tsx`) — TanStack Table with dnd-kit for column drag-reorder. Column order is persisted to the backend via `pageKey`. Use `useGetPaginated` for the data source and pass `columns: ColumnDef[]` from a co-located `columns.tsx`.

### Shared Components

- `src/components/ui/` — Radix-based primitives (shadcn/ui style)
- `src/components/common/` — App-specific reusables (EntityHeader, ReusableCard, EntitiesToolbar, TablePagination, BreadCrumb, etc.)
- `src/components/layout/` — Header, SideMenu, UserMenu
- `src/components/providers/main.tsx` — Root provider tree: SessionProvider → NextIntlClientProvider → QueryClientProvider → ShadcnProvider

### State Management

TanStack Query owns server state. Zustand holds only form drafts (`src/stores/form-drafts.store.ts`, see Forms).

### Path Alias

`@/*` resolves to `src/*` (configured in `tsconfig.json`).

### Tests

Jest with `jest-environment-jsdom`. Tests live in `__tests__/` directories co-located with the source they test. Coverage excludes `src/app/**`, `src/middleware.ts`, `src/styles/**`, and index barrel files. Coverage threshold: 70% on all metrics.
