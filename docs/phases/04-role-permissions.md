# Phase 04 — Custom roles and permissions

**Branch:** `feat/role-permissions` (from `dev`)
**Depends on:** auth, user, side menu (`frontend/src/utils/icons.ts`)
**Decision:** admins create custom roles in the UI. Roles and permissions are separate tables linked many-to-many; permissions are named after the side-menu modules.

## Model (role - permission)

Three tables: `roles`, `permissions`, `role_permissions` (many-to-many).

- `permissions` holds one row per module and action: 15 modules x 4 actions (`view, create, edit, delete`). The `key` is `<module>:<action>`, for example `billing:create`.
- Modules are the side-menu keys: `home, trips, drivers, driverAssistants, cars, trailers, partners, clients, branches, warehouse, suppliers, gps, accounting, billing, office`.
- A role has many permissions; a permission belongs to many roles; a user has one role.
- Sub-items follow their parent module (`billing` covers invoices, vouchers and checks).
- `view` is required to see a module; create, edit and delete are separate and each needs its own permission. Ticking create, edit or delete also ticks view in the UI.
- `ADMIN` system role has every permission and bypasses checks.
- `DRIVER` and `DRIVER_ASSISTANT` stay as fixed system roles with no permissions.

Role editor (Settings -> Roles), one row per module:

| Module | View | Create | Edit | Delete |
|---|---|---|---|---|
| trips | x | | | |
| clients | x | | | |
| accounting | x | x | x | |
| billing | x | x | x | |

Example: role `محاسب` is linked to `trips:view, clients:view, accounting:view, accounting:create, accounting:edit, billing:view, billing:create, billing:edit`.

## Work items

### 1. Permissions (backend)
- Entity `Permission` (id, key unique, module, action, sort_order). Generated from the side-menu list x 4 actions; read-only through the API.
- `GET /api/permissions` returns them grouped by module for the role editor, with module labels (ar/en).

### 2. Database
- Migration: `roles` (id, name, description, is_system, timestamps), `permissions`, `role_permissions` (role_id, permission_id, PK on both).
- `users.role_id` FK. Seed the five system roles with permissions equal to today's access (DATA_ENTRY = all four actions on `office`, ADMIN = all, USER = all except admin-only parts), backfill `role_id`.
- Keep the `role` enum column for one release, then remove it.

### 3. Backend enforcement
- `@RequirePermission('billing', 'view')` on read endpoints and `('billing', 'create' | 'edit' | 'delete')` on writes, with `PermissionGuard`. The decorator is set per handler; a class-level default of `view` covers GETs. Replaces the 260 `@Roles` decorators, converted one controller at a time.
- Controllers that serve several modules (lookups like areas, governments, car models) accept several modules: `@RequirePermission(['trips', 'cars'], 'view')`.
- Login and `/me` return `permissions: string[]` (keys like `billing:create`); JWT carries only `roleId`. Role permissions are cached per role id and invalidated on update.

### 4. Roles API (admin only)
- CRUD `/api/roles` with `permissionIds` (or keys). System roles cannot be deleted or renamed; a role with users cannot be deleted.
- Validate that every permission exists.
- User create/update takes `roleId`.

### 5. Frontend
- Put `permissions` in the NextAuth session.
- Replace `filterMenuByRole` with `filterMenuByPermissions(menu, permissions)`: keep an item if `<key>:view` is in the list. Update `side-menu-filter.test.ts`.
- Middleware: map the path to its module, block it without `view`, redirect to the first allowed module (extend `homeForRole`).
- Settings → Roles page: list, create/edit dialog with the modules x View/Create/Edit/Delete checkbox grid (row and column select-all), delete with confirm.
- `usePermission()` hook and `<Can module action>` wrapper to hide create, edit and delete buttons in each feature.
- User form: role dropdown from `/api/roles`.
- ar/en messages.

### 6. Tests and docs
- Unit: guard, catalog validation, menu filter, path-to-permission map.
- e2e: user without the permission gets 403 and a redirect.
- Update `frontend/CLAUDE.md` auth section.

## Commit order
1. Permission entity + migration + seed
2. Guard + roles API
3. Controller conversion (a few controllers per commit)
4. Session + menu filter + middleware
5. Roles screen + user form
6. Docs

## Risks
- 260 decorators to convert: mechanical, with the smoke specs (`list-get-all.smoke.spec.ts`) as a safety net.
- Shared lookup endpoints need a deliberate permission list.
- Stale permissions in an open session: refresh from `/me` on load.
- Locking out the last admin: ADMIN is a system role and cannot be edited or deleted.

## Definition of Done
- The five existing roles behave exactly as before after the migration.
- An admin can create a role, tick permissions, assign it to a user, and that user sees only those menu items and gets 403 elsewhere.

## Phase 3 notes (controller conversion)

- Every domain controller now uses `@UseGuards(AuthGuard, PermissionsGuard)` and `@RequirePermission(module(s), action)`; GET = view, POST = create, PUT = edit, DELETE = delete, with a few mutating routes marked edit (`/sync`, `/settle`, `mark-printed`, ledger apply, request-action, assign custody).
- Several modules means "any one of them": reference data (areas, governments, price types, delivery prices) uses `LOOKUP_MODULES` (every module except accounting and billing); office entry reads cars, drivers, clients and so on through an extra `office` module on routes the old DATA_ENTRY role could reach.
- Left on `@Roles` on purpose: `grid` (table preferences), `upload`, `user` (list, `/me`, user admin), `auth`, `health`, `role`, `permission`, and three physical-attachment routes that USER and DATA_ENTRY could write.
- Approving an office request stays `@Roles(ADMIN)` as well as `office:edit`; custody writes sit under `branches` and creating a policy with a journey under `trips`, so the seeded DATA_ENTRY role (office create/edit) does not gain them.
- `permissions.coverage.spec.ts` fails if a route on a converted controller has neither `@RequirePermission` nor `@Roles`, or if a controller declares permissions without `PermissionsGuard`.

Access that changed from the old enum roles (found by comparing every old `@Roles` with the new seeds):
- Nobody lost access.
- `car-model` and `tire-model` had no guards at all (unauthenticated); they now need a login and `cars` permissions.
- Company settings, treasury (bank accounts, vouchers, checks) and owner create/update had only a class-level `@Roles`, which `RolesGuard` ignores, so any logged-in user could call them. They now need `accounting`, `billing` and `partners` permissions.
- USER reads by id where it could only read lists (view applies to the whole module), and reads custody and office data (it now holds `office:view`).

## Phase 5 notes (frontend buttons and dashboard)

- `EntitiesToolbar` hides the add button unless the role has `create` on the page's module (module comes from `modulesForPath`).
- Edit and delete buttons in the cars, trailers, suppliers, employees (branches), warehouse and transactions (accounting) tables are wrapped in `<Can>`.
- The home dashboard only calls the stats and count endpoints for modules the role can view, and hides the cards and sections of the others.
- Create and update pages (wizards, forms) are blocked by middleware: a `/create` page needs `create`, an `/update` page needs `edit` on the page's module (custody writes need `branches`).
- `InfoSection` (edit/create), `EntityHeader` (delete) and the maintenance, physical-attachment, driver-attachment and checks panels follow the page's module through `<CanHere action>`.
- Not covered: `/office/issue` and `/office/policy` only need `office:view` in the UI; the API enforces create/edit.

## HR module notes

- New permission module `hr` (view/create/edit/delete), added by migration `AddHrPermissions` and given to ADMIN.
- Menu item الموارد البشرية with Users (`/hr/users`) and Roles & permissions (`/hr/roles`). `/settings/roles` redirects to `/hr/roles`.
- `/api/roles` and `/api/permissions` need `hr:*`. `/api/users` get-by-id/create/update/delete need `hr` (or `drivers`/`driverAssistants` for those screens).
- Anti-escalation: a role can only grant permissions its editor holds; assigning a role needs `hr:create` / `hr:edit` and only permissions the actor holds; only an admin can create another admin.
- nginx routes `GET /api/auth/me` to the backend (it was swallowed by the `/api/auth/` Next.js rule).

## HR module: people, branch, payroll, expiry

- **People are created only in HR → Users.** `POST /api/users` takes `profile` (`EMPLOYEE`, `DRIVER`, `DRIVER_ASSISTANT`) and creates the matching employee / driver record and the person's sub-accounts. A driver needs `licenseNumber` + `licenseExpiryDate`; an employee needs email + password. `POST /api/employees` and `POST /api/drivers` are gone. The Add buttons of drivers, assistants and branch employees (and their old `/create` pages) go to `/hr/users?create=…`; the wizards only edit.
- **Branch on users:** `users.branch_id` (migration `AddUserBranch`). Changing it also moves the person's employee record, so custody and office requests follow the branch.
- **Payroll** (`/hr/payroll`, `GET /api/hr/payroll?month=YYYY-MM`): FIXED = amount; MONTHLY = amount + work days × daily price + commissions; DAILY = days × daily price; COMMISSION = days × daily price + commissions; NOLON_PERCENT = commissions; HOURLY is flagged (no hours recorded). Work days and commissions are recorded with `POST /api/hr/work-days` and `/api/hr/commissions` (`hr:edit`). `/api/salaries` also accepts `hr`.
- **Expiry alerts** (`/hr/expiry`, `GET /api/hr/expiring-documents?days=`): personal ID, uploaded documents and driver licences that expired or expire within 30/60/90 days.

## HR payroll: payments, deductions, loans

- Payroll stays live (computed from salary setup, work days, commissions); nothing is posted until money moves.
- **Pay salary** (`POST /api/hr/payroll/payments`): journal entry DR the person's `رواتب` account, CR `الخزينه`. Blocked when the treasury balance is short or the amount is more than what is still owed for the month.
- **Deduction** (`/payroll/deductions`): lowers the month's net, no journal entry. Can be removed (`DELETE /payroll/deductions/:id`).
- **Loan** (`POST /api/hr/loans`): DR the person's `سلف` account, CR `الخزينه`. The `سلف` leaf is created on demand for people who lack one.
- **Loan repayment from pay** (`/payroll/loan-repayments`): DR `رواتب`, CR `سلف`; capped by the outstanding loan and the month's remaining amount.
- Sheet columns: total, deductions, net, paid (cash + loan repaid), remaining, status (unpaid / partial / paid), loan balance. Tables `payroll_entries`, `salary_loans` (migration `CreatePayrollEntriesAndLoans`).
- A payment cannot be reversed from the screen; fix mistakes with an accounting entry.
