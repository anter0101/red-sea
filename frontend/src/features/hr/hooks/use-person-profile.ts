import { useGetOne } from '@/hooks/base/get-one';

import type { PersonProfile } from '../types';

export const usePersonProfile = (userId: number) =>
  useGetOne<PersonProfile, Error>({
    endPoint: `/api/hr/people/${userId}`,
    queryKey: ['hr-payroll', 'person', String(userId)],
  });
