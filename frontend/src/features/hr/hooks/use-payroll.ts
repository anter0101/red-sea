import { useCreate } from '@/hooks/base/create';
import { useGetOne } from '@/hooks/base/get-one';

import type { Payroll, SalaryPayload } from '../types';

const KEY = 'hr-payroll';

export const usePayroll = (month: string) =>
  useGetOne<Payroll, Error>({
    endPoint: `/api/hr/payroll?month=${month}`,
    queryKey: [KEY, month],
  });

type Callbacks = { onSuccess?: () => void };

export const useSaveSalary = ({ onSuccess }: Callbacks = {}) =>
  useCreate<unknown, Error, SalaryPayload>({
    endPoint: '/api/salaries',
    queryKey: [KEY],
    onSuccess,
  });

export const useRecordWorkDay = ({ onSuccess }: Callbacks = {}) =>
  useCreate<unknown, Error, { userId: number; workDate: string; notes?: string }>({
    endPoint: '/api/hr/work-days',
    queryKey: [KEY],
    onSuccess,
  });

export const useRecordCommission = ({ onSuccess }: Callbacks = {}) =>
  useCreate<unknown, Error, { userId: number; amount: number; commissionDate: string }>({
    endPoint: '/api/hr/commissions',
    queryKey: [KEY],
    onSuccess,
  });

export type MoneyKind = 'payments' | 'deductions' | 'loan-repayments';

export const usePayrollMoney = (kind: MoneyKind, { onSuccess }: Callbacks = {}) =>
  useCreate<unknown, Error, { userId: number; month: string; amount: number; note?: string }>({
    endPoint: `/api/hr/payroll/${kind}`,
    queryKey: [KEY],
    onSuccess,
  });

export const useGrantLoan = ({ onSuccess }: Callbacks = {}) =>
  useCreate<unknown, Error, { userId: number; amount: number; loanDate: string; note?: string }>({
    endPoint: '/api/hr/loans',
    queryKey: [KEY],
    onSuccess,
  });
