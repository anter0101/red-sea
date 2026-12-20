import { useCreate } from '@/hooks/base/create';
import { useGetOne } from '@/hooks/base/get-one';
import { useGetPaginated } from '@/hooks/base/get-paginated';
import queryClient from '@/lib/query-client';
import type { InvoiceView } from '@/features/invoices/types';
import type { IQueryParams } from '@/types/query-params';

import type {
  BankAccount,
  Check,
  CheckDirection,
  CollectInvoicesBody,
  CreateCheckBody,
  CreateVoucherBody,
  SettleCheckBody,
  Voucher,
} from '../types';

export const useVouchers = (params: IQueryParams) => {
  const { data, isPending } = useGetPaginated<Voucher>({
    endPoint: '/api/vouchers',
    queryKey: ['vouchers'],
    params,
  });
  return { vouchers: data?.data ?? [], totalCount: data?.totalCount ?? 0, isPending };
};

export const useChecks = (direction: CheckDirection, params: IQueryParams) => {
  const { data, isPending } = useGetPaginated<Check, IQueryParams & { direction: CheckDirection }>({
    endPoint: '/api/checks',
    queryKey: ['checks'],
    params: { ...params, direction },
  });
  return { checks: data?.data ?? [], totalCount: data?.totalCount ?? 0, isPending };
};

export const useUnpaidInvoices = (clientId: number | null) => {
  const { data, isPending } = useGetPaginated<
    InvoiceView,
    IQueryParams & { clientId?: number; unpaid: boolean }
  >({
    endPoint: '/api/invoices',
    queryKey: ['invoices', 'unpaid'],
    params: { page: 1, pageSize: 100, clientId: clientId ?? undefined, unpaid: true },
    enabled: clientId !== null,
  });
  return { invoices: data?.data ?? [], isPending };
};

export const useBankAccounts = () => {
  const { data } = useGetOne<BankAccount[], Error>({
    endPoint: '/api/bank-accounts',
    queryKey: ['bank-accounts'],
  });
  return { bankAccounts: data ?? [] };
};

export const useCreateBankAccount = (onSuccess: (bank: BankAccount) => void) =>
  useCreate<BankAccount, Error, { bankName: string; accountNumber: string }>({
    endPoint: '/api/bank-accounts',
    queryKey: ['bank-accounts'],
    onSuccess,
  });

export const useCreateVoucher = (onSuccess: (voucher: Voucher) => void) =>
  useCreate<Voucher, Error, CreateVoucherBody>({
    endPoint: '/api/vouchers',
    queryKey: ['vouchers'],
    onSuccess,
  });

export const useCreateCheck = (onSuccess: (check: Check) => void) =>
  useCreate<Check, Error, CreateCheckBody>({
    endPoint: '/api/checks',
    queryKey: ['checks'],
    onSuccess,
  });

export const useSettleCheck = (id: number, onSuccess: () => void) =>
  useCreate<Check, Error, SettleCheckBody>({
    endPoint: `/api/checks/${id}/settle`,
    queryKey: ['checks'],
    onSuccess: () => {
      // The invoices screen shows the status of the check that paid each invoice.
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      onSuccess();
    },
  });

export const useCollectInvoices = (onSuccess: (voucher: Voucher) => void) =>
  useCreate<Voucher, Error, CollectInvoicesBody>({
    endPoint: '/api/invoices/collect',
    queryKey: ['invoices'],
    onSuccess: (voucher) => {
      queryClient.invalidateQueries({ queryKey: ['vouchers'] });
      queryClient.invalidateQueries({ queryKey: ['checks'] });
      onSuccess(voucher);
    },
  });
