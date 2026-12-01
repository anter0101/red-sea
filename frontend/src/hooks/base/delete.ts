import { useTranslations } from 'next-intl';
import { toast } from 'react-toastify';

import { useLockedMutation } from '@/hooks/base/locked-mutation';
import { getApiErrorMessage } from '@/lib/api-error';
import client from '@/lib/client';
import type { IBaseOptions } from '@/types/types';
import { useQueryClient } from '@tanstack/react-query';

export function useDelete<TResponse, TError>({
  endPoint,
  queryKey,
  onSuccess,
  onError,
}: IBaseOptions<TResponse, TError>) {
  const t = useTranslations('common.message');
  const queryClient = useQueryClient();

  return useLockedMutation<TResponse, TError, string>({
    mutationFn: async (id) => {
      const res = await client.delete(`/${endPoint}/${id}`);
      return res.data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey });
      if (onSuccess) {
        onSuccess(res);
      } else {
        toast.success(t('on-success'));
      }
    },
    onError: (error) => {
      if (onError) {
        onError(error);
      } else {
        toast.error(getApiErrorMessage(error, t('on-error')));
      }
    },
  });
}
