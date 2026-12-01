import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'react-toastify';

import { useLockedMutation } from '@/hooks/base/locked-mutation';
import { getApiErrorMessage } from '@/lib/api-error';
import client from '@/lib/client';
import queryClient from '@/lib/query-client';
import { useQuery } from '@tanstack/react-query';

import type { IPhysicalAttachmentCheck } from '../types';

import { physicalAttachmentsQueryKey } from './get-list';

export function useGetAttachmentChecks(id?: number | null, enabled = true) {
  return useQuery({
    queryKey: ['physical-attachment-checks', id ? String(id) : 'none'],
    enabled: enabled && !!id,
    queryFn: async () => {
      const res = await client.get<IPhysicalAttachmentCheck[]>(
        `/api/physical-attachments/${id}/checks`,
      );
      return res.data;
    },
  });
}

export function useRecordAttachmentCheck() {
  const locale = useLocale();
  const t = useTranslations('common.message');

  return useLockedMutation({
    mutationFn: async ({ id, checked }: { id: number; checked: boolean }) => {
      const res = await client.post<IPhysicalAttachmentCheck>(
        `/api/physical-attachments/${id}/checks`,
        { checked },
        { headers: { 'Accept-Language': locale } },
      );
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['physical-attachment-checks'] });
      queryClient.invalidateQueries({ queryKey: [...physicalAttachmentsQueryKey] });
      toast.success(t('on-success'));
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, t('on-error')));
    },
  });
}
