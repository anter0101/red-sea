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
