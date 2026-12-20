import { useCreate } from '@/hooks/base/create';
import { useDelete } from '@/hooks/base/delete';
import { useGetPaginated } from '@/hooks/base/get-paginated';
import { usePut } from '@/hooks/base/update';
import type { IQueryParams } from '@/types/query-params';

import type { HrUser, HrUserPayload } from '../types';

const KEY = ['hr-users'];

export const useHrUsers = (params: IQueryParams) => {
  const { data, isPending } = useGetPaginated<HrUser>({
    endPoint: '/api/users',
    queryKey: KEY,
    params,
  });
  return { users: data?.data ?? [], totalCount: data?.totalCount ?? 0, isPending };
};

type Callbacks = { onSuccess?: () => void };

export const useCreateHrUser = ({ onSuccess }: Callbacks = {}) =>
  useCreate<HrUser, Error, HrUserPayload>({ endPoint: '/api/users', queryKey: KEY, onSuccess });

export const useUpdateHrUser = ({ onSuccess }: Callbacks = {}) =>
  usePut<HrUser, Error, HrUserPayload>({ endPoint: '/api/users', queryKey: KEY, onSuccess });

export const useDeleteHrUser = ({ onSuccess }: Callbacks = {}) =>
  useDelete<unknown, Error>({ endPoint: 'api/users', queryKey: KEY, onSuccess });
