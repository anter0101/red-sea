import { useCreate } from '@/hooks/base/create';
import { useDelete } from '@/hooks/base/delete';
import { useGetOne } from '@/hooks/base/get-one';
import { usePut } from '@/hooks/base/update';

import type { PermissionModuleInfo, Role, RolePayload } from '../types';

export const ROLES_KEY = ['roles'];

export const useRoles = (enabled = true) =>
  useGetOne<Role[], Error>({ endPoint: '/api/roles', queryKey: ROLES_KEY, enabled });

export const usePermissionCatalog = () =>
  useGetOne<PermissionModuleInfo[], Error>({
    endPoint: '/api/permissions',
    queryKey: ['permission-catalog'],
  });

type Callbacks = { onSuccess?: () => void };

export const useCreateRole = ({ onSuccess }: Callbacks = {}) =>
  useCreate<Role, Error, RolePayload>({ endPoint: '/api/roles', queryKey: ROLES_KEY, onSuccess });

export const useUpdateRole = ({ onSuccess }: Callbacks = {}) =>
  usePut<Role, Error, RolePayload>({ endPoint: '/api/roles', queryKey: ROLES_KEY, onSuccess });

export const useDeleteRole = ({ onSuccess }: Callbacks = {}) =>
  useDelete<unknown, Error>({ endPoint: 'api/roles', queryKey: ROLES_KEY, onSuccess });
