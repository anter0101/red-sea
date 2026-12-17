'use client';

import { useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useTranslations } from 'next-intl';

import EntitiesToolbar from '@/components/common/entities-toolbar';
import TablePagination from '@/components/common/table-pagination';
import { DataTable } from '@/components/main-table/data-table';
import { formatMoney } from '@/features/invoices/components/money';
import { usePaginationParams } from '@/hooks/use-pagination-params';
import { usePageKey } from '@/utils/use-page-key';

import { useVouchers } from '../api';
import type { Voucher } from '../types';
import { PrintDocumentButton } from './print-document-button';
import { VoucherFormDialog } from './voucher-form-dialog';

export default function VouchersPageClient() {
  const t = useTranslations('treasury');
  const pageKey = usePageKey();
  const { page, pageSize } = usePaginationParams();
  const { vouchers, totalCount, isPending } = useVouchers({ page, pageSize });
  const [creating, setCreating] = useState(false);

  const bankLabel = (row: Voucher) =>
    row.bankName ? `${row.bankName} - ${row.accountNumber}` : null;

  const columns: ColumnDef<Voucher>[] = [
    { id: 'number', accessorKey: 'number', header: t('number') },
    {
      id: 'type',
      header: t('voucherType'),
      cell: ({ row }) => t(`type.${row.original.type}`),
    },
    { id: 'method', header: t('method'), cell: ({ row }) => t(`methods.${row.original.method}`) },
    { id: 'date', accessorKey: 'date', header: t('date') },
    { id: 'partyName', accessorKey: 'partyName', header: t('party') },
    { id: 'amount', header: t('amount'), cell: ({ row }) => formatMoney(row.original.amount) },
    { id: 'counterAccountName', accessorKey: 'counterAccountName', header: t('counterAccount') },
    { id: 'purpose', accessorKey: 'purpose', header: t('purpose') },
    {
      id: 'print',
      header: t('print'),
      cell: ({ row }) => {
        const voucher = row.original;
        return (
          <PrintDocumentButton
            title={t(`voucherTitle.${voucher.type}`)}
            number={voucher.number}
            amount={voucher.amount}
            fields={[
              [t('date'), voucher.date],
              [voucher.type === 'RECEIPT' ? t('payer') : t('beneficiary'), voucher.partyName],
              [t('method'), t(`methods.${voucher.method}`)],
              [t('bankAccount'), bankLabel(voucher)],
              [t('counterAccount'), voucher.counterAccountName],
              [t('purpose'), voucher.purpose],
            ]}
          />
        );
      },
    },
  ];

  return (
    <div className="pageContainer">
      <EntitiesToolbar onAdd={() => setCreating(true)} />
      {isPending ? (
        <p className="p-4 text-center">{t('loading')}</p>
      ) : (
        <>
          <DataTable columns={columns} data={vouchers} pageKey={pageKey} />
          <TablePagination totalCount={totalCount} />
        </>
      )}
      {creating ? <VoucherFormDialog onClose={() => setCreating(false)} /> : null}
    </div>
  );
}
