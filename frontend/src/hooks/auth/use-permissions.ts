'use client';

import { useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';

import client from '@/lib/client';
import { hasPermission, type ModuleOrModules, type PermissionAction } from '@/lib/permissions';
import { useQuery } from '@tanstack/react-query';

const STALE_TIME_MS = 60 * 1000;

/**
 * The signed-in user's permission keys. The session list is used at first;
 * `/api/auth/me` then replaces it, so a role edit applies without a new login.
 * When the two differ, the session is refreshed once so route blocking agrees.
 */
export function usePermissions() {
  const { data: session, update } = useSession();
  const sessionPermissions = session?.user?.permissions;
  const token = session?.token;
  const synced = useRef(false);

  const fresh = useQuery({
    queryKey: ['auth-me-permissions'],
    queryFn: async () => {
      const res = await client.get<{ permissions: string[] }>('/api/auth/me');
      return res.data.permissions;
    },
    enabled: !!token,
    staleTime: STALE_TIME_MS,
  });

  const permissions = fresh.data ?? sessionPermissions;

  useEffect(() => {
    if (!fresh.data || synced.current || !sessionPermissions) {return;}
    const same =
      fresh.data.length === sessionPermissions.length &&
      fresh.data.every((key) => sessionPermissions.includes(key));
    if (!same) {
      synced.current = true;
      void update({});
    }
  }, [fresh.data, sessionPermissions, update]);

  return {
    permissions,
    role: session?.user?.role,
    /** False until the session is read; true with no list for old sessions. */
    isLoaded: session !== undefined,
    can: (module: ModuleOrModules, action: PermissionAction = 'view') =>
      permissions === undefined ? true : hasPermission(permissions, module, action),
  };
}

/** One check, e.g. `usePermission('cars', 'create')`. */
export function usePermission(module: ModuleOrModules, action: PermissionAction = 'view') {
  return usePermissions().can(module, action);
}
