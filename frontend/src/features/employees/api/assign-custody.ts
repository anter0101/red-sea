import { useTranslations } from 'next-intl';
import { toast } from 'react-toastify';

import { useLockedMutation } from '@/hooks/base/locked-mutation';
import { getApiErrorMessage } from '@/lib/api-error';
import client from '@/lib/client';

interface AssignCustodyInput {
  employeeId: number;
  amount: number;
}

export const useAssignEmployeeCustody = () => {
  const t = useTranslations('common');

  const { mutateAsync: assignCustodyMutation, isPending: isAssignCustodyPending } =
    useLockedMutation({
      mutationFn: async ({ employeeId, amount }: AssignCustodyInput) => {
        const res = await client.post<{ message: string }>(`api/employees/${employeeId}/custody`, {
          amount,
        });
        return res.data;
      },
      onError: (error) => {
        toast.error(getApiErrorMessage(error, t('message.on-error')));
      },
    });

  return { assignCustodyMutation, isAssignCustodyPending };
};
