import { useGetOne } from '@/hooks/base/get-one';

import type { ExpiringDocuments } from '../types';

export const useExpiringDocuments = (days: number) =>
  useGetOne<ExpiringDocuments, Error>({
    endPoint: `/api/hr/expiring-documents?days=${days}`,
    queryKey: ['hr-expiring-documents', String(days)],
  });
