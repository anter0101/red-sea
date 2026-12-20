'use client';

import { useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import TablePagination from '@/components/common/table-pagination';
import { DataTable } from '@/components/main-table/data-table';
import { CanHere } from '@/components/common/can';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatMoney } from '@/features/invoices/components/money';
import { usePaginationParams } from '@/hooks/use-pagination-params';

import { useChecks } from '../api';
import type { Check, CheckDirection } from '../types';
import { CheckFormDialog } from './check-form-dialog';
import { PrintDocumentButton } from './print-document-button';
import { ReceiveFromInvoicesDialog } from './receive-from-invoices-dialog';
import { SettleCheckDialog } from './settle-check-dialog';

export default function ChecksPageClient() {
  const t = useTranslations('treasury');
  const router = useRouter();
  const pathname = usePathname();
  const tab = useSearchParams().get('tab');
  const direction: CheckDirection = tab === 'payable' ? 'PAYABLE' : 'RECEIVABLE';
  const receivable = direction === 'RECEIVABLE';
  const { page, pageSize } = usePaginationParams();
  const { checks, totalCount, isPending } = useChecks(direction, { page, pageSize });
  const [creating, setCreating] = useState(false);
  const [fromInvoices, setFromInvoices] = useState(false);
  const [settling, setSettling] = useState<Check | null>(null);

  const columns: ColumnDef<Check>[] = [
    { id: 'number', accessorKey: 'number', header: t('serial') },
    { id: 'checkNumber', accessorKey: 'checkNumber', header: t('checkNumber') },
    { id: 'date', accessorKey: 'date', header: t('date') },
    { id: 'partyName', accessorKey: 'partyName', header: receivable ? t('drawer') : t('payee') },
    { id: 'amount', header: t('amount'), cell: ({ row }) => formatMoney(row.original.amount) },
    { id: 'bankName', accessorKey: 'bankName', header: t('bankName') },
    { id: 'kind', header: t('checkKind'), cell: ({ row }) => t(`kinds.${row.original.kind}`) },
    { id: 'dueDate', header: t('dueDate'), cell: ({ row }) => row.original.dueDate ?? '-' },
    {
      id: 'status',
      header: t('status'),
      cell: ({ row }) =>
        row.original.status === 'PENDING' ? (
          <Button size="sm" onClick={() => setSettling(row.original)}>
            {receivable ? t('collect') : t('pay')}
          </Button>
        ) : (
          t(receivable ? 'collectedOn' : 'paidOn', { date: row.original.settledDate ?? '' })
        ),
    },
    {
      id: 'print',
      header: t('print'),
      cell: ({ row }) => {
        const check = row.original;
        return (
          <PrintDocumentButton
            title={t(`checkTitle.${check.direction}`)}
            number={check.number}
            amount={check.amount}
            fields={[
              [t('date'), check.date],
              [receivable ? t('drawer') : t('payee'), check.partyName],
              [t('checkNumber'), check.checkNumber],
              [receivable ? t('drawnOnBank') : t('bankName'), check.bankName],
              [t('checkKind'), t(`kinds.${check.kind}`)],
              [t('dueDate'), check.dueDate],
              [t('purpose'), check.purpose],
            ]}
          />
        );
      },
    },
  ];

  return (
    <div className="pageContainer">
      <div className="mb-2 flex w-full flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{t('checksTitle')}</h1>
        <div className="flex gap-2">
          {receivable ? (
            <CanHere action="create">
              <Button onClick={() => setFromInvoices(true)}>
                <Plus className="h-4 w-4" />
                {t('receiveFromInvoices')}
              </Button>
            </CanHere>
          ) : null}
          <CanHere action="create">
            <Button variant={receivable ? 'outline' : 'default'} onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" />
              {receivable ? t('receiveManually') : t('issueCheck')}
            </Button>
          </CanHere>
        </div>
      </div>
      <Tabs
        value={direction}
        onValueChange={(value) =>
          router.replace(value === 'PAYABLE' ? `${pathname}?tab=payable` : pathname)
        }
      >
        <TabsList>
          <TabsTrigger value="RECEIVABLE">{t('receivable')}</TabsTrigger>
          <TabsTrigger value="PAYABLE">{t('payable')}</TabsTrigger>
        </TabsList>
      </Tabs>
      {isPending ? (
        <p className="p-4 text-center">{t('loading')}</p>
      ) : (
        <>
          <DataTable columns={columns} data={checks} />
          <TablePagination totalCount={totalCount} />
        </>
      )}
      {fromInvoices ? <ReceiveFromInvoicesDialog onClose={() => setFromInvoices(false)} /> : null}
      {creating ? (
        <CheckFormDialog direction={direction} onClose={() => setCreating(false)} />
      ) : null}
      {settling ? <SettleCheckDialog check={settling} onClose={() => setSettling(null)} /> : null}
    </div>
  );
}
