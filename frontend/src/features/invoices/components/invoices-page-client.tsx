'use client';

import { useMemo, useState } from 'react';
import type { ColumnDef, OnChangeFn, RowSelectionState } from '@tanstack/react-table';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import EntitiesToolbar from '@/components/common/entities-toolbar';
import TablePagination from '@/components/common/table-pagination';
import { CodeLink } from '@/components/main-table/code-link';
import { DataTable } from '@/components/main-table/data-table';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useGetAllClients } from '@/features/clients/api/get-all';
import { createQueryString } from '@/lib/utils';
import { CollectInvoicesDialog } from '@/features/treasury/components/collect-invoices-dialog';
import { SettleCheckDialog } from '@/features/treasury/components/settle-check-dialog';
import { usePaginationParams } from '@/hooks/use-pagination-params';
import { usePageKey } from '@/utils/use-page-key';
import { useGetAllInvoices } from '../api/get-all';
import type { InvoiceView } from '../types';
import { InvoicePrintButton } from './invoice-print-button';
import { formatMoney } from './money';
import { ServicesClaimPrintButton } from './services-claim-print-button';

function InvoiceClientFilter() {
  const t = useTranslations('invoices');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { clients, isGetClientsPending } = useGetAllClients({ page: 1, pageSize: 100 });

  const onChange = (value: string) =>
    router.push(
      `${pathname}?${createQueryString(searchParams, {
        clientId: value === 'all' ? null : value,
        page: 1,
      })}`,
    );

  return (
    <Select
      value={searchParams.get('clientId') ?? 'all'}
      onValueChange={onChange}
      disabled={isGetClientsPending}
    >
      <SelectTrigger className="mb-2 w-full bg-white sm:w-[260px]" aria-label={t('client')}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{t('allClients')}</SelectItem>
        {clients.map((client) => (
          <SelectItem key={client.id} value={String(client.id)}>
            {client.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default function InvoicesPageClient() {
  const t = useTranslations('invoices');
  const router = useRouter();
  const pageKey = usePageKey();
  const params = usePaginationParams();
  const clientFilter = Number(useSearchParams().get('clientId')) || undefined;
  const { invoices, totalCount, isPending } = useGetAllInvoices({
    ...params,
    clientId: clientFilter,
  });

  // Kept by id so a selection survives changing pages.
  const [selected, setSelected] = useState<Record<number, InvoiceView>>({});
  // Which way the chosen invoices are being collected; null while the dialog is closed.
  const [collecting, setCollecting] = useState<'ANY' | 'CHECK' | 'SETTLE' | null>(null);
  const chosen = Object.values(selected);
  const clientId = chosen[0]?.clientId ?? null;
  const total = chosen.reduce((sum, row) => sum + Math.round(row.netAmount * 100), 0) / 100;

  // A selection is either unpaid invoices of one client, or invoices paid by one pending check.
  const pendingCheck = (invoice: InvoiceView) =>
    invoice.check?.status === 'PENDING' ? invoice.check : null;
  const chosenCheck = chosen[0] ? pendingCheck(chosen[0]) : null;

  const selectable = (invoice: InvoiceView) => {
    const check = pendingCheck(invoice);
    if (chosenCheck) return check?.id === chosenCheck.id;
    if (check) return !chosen.length;
    return (
      !invoice.voucherNumber && !!invoice.clientId && (!clientId || invoice.clientId === clientId)
    );
  };

  const rowSelection = Object.fromEntries(Object.keys(selected).map((id) => [id, true]));

  const onRowSelectionChange: OnChangeFn<RowSelectionState> = (updater) => {
    const next = typeof updater === 'function' ? updater(rowSelection) : updater;
    setSelected((current) => {
      const known = new Map([...Object.values(current), ...invoices].map((row) => [row.id, row]));
      return Object.fromEntries(
        Object.keys(next)
          .filter((id) => next[id])
          .map((id) => [id, known.get(Number(id))!]),
      );
    });
  };

  // Stable between renders: a new cell function would remount the checkbox and drop its focus.
  const columns = useMemo<ColumnDef<InvoiceView>[]>(
    () => [
      {
        id: 'select',
        header: '',
        cell: ({ row }) => (
          <Checkbox
            aria-label={t('selectInvoice', { code: row.original.code })}
            checked={row.getIsSelected()}
            disabled={!row.getCanSelect()}
            onCheckedChange={(checked) => row.toggleSelected(checked === true)}
            onClick={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
          />
        ),
      },
      {
        id: 'code',
        accessorKey: 'code',
        header: t('code'),
        cell: ({ row }) => (
          <CodeLink href={`/invoices/${row.original.id}`}>{row.original.code}</CodeLink>
        ),
      },
      { id: 'clientName', accessorKey: 'clientName', header: t('client') },
      { id: 'date', accessorKey: 'date', header: t('date') },
      {
        id: 'taxEnabled',
        accessorKey: 'taxEnabled',
        header: t('tax'),
        cell: ({ row }) => (row.original.taxEnabled ? t('taxOn') : t('taxOff')),
      },
      {
        id: 'totalRevenue',
        accessorKey: 'totalRevenue',
        header: t('total'),
        cell: ({ row }) => formatMoney(row.original.totalRevenue),
      },
      {
        id: 'vatAmount',
        accessorKey: 'vatAmount',
        header: t('vat'),
        cell: ({ row }) => formatMoney(row.original.vatAmount),
      },
      {
        id: 'withholdingAmount',
        accessorKey: 'withholdingAmount',
        header: t('withholding'),
        cell: ({ row }) => formatMoney(row.original.withholdingAmount),
      },
      {
        id: 'netAmount',
        accessorKey: 'netAmount',
        header: t('net'),
        cell: ({ row }) => formatMoney(row.original.netAmount),
      },
      { id: 'journeyCount', accessorKey: 'journeyCount', header: t('journeys') },
      {
        id: 'collection',
        header: t('collection'),
        cell: ({ row }) =>
          row.original.check
            ? t('collectedByCheck', {
                number: row.original.voucherNumber ?? '',
                check: row.original.check.checkNumber,
                status: t(
                  row.original.check.status === 'PENDING' ? 'checkPending' : 'checkSettled',
                ),
              })
            : row.original.voucherNumber
              ? t('collectedBy', { number: row.original.voucherNumber })
              : t('unpaid'),
      },
      {
        id: 'printServicesClaim',
        header: t('printServicesClaim'),
        cell: ({ row }) => (
          <div className="flex justify-center">
            <ServicesClaimPrintButton invoice={row.original} />
          </div>
        ),
      },
      {
        id: 'print',
        header: t('print'),
        cell: ({ row }) => (
          <div className="flex justify-center">
            <InvoicePrintButton invoice={row.original} />
          </div>
        ),
      },
    ],
    [t],
  );

  return (
    <div className="pageContainer">
      <EntitiesToolbar />
      <InvoiceClientFilter />
      {chosen.length ? (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/50 px-3 py-2">
          <span>
            {chosenCheck
              ? t('selectedCheck', {
                  check: chosenCheck.checkNumber,
                  amount: formatMoney(chosenCheck.amount),
                })
              : t('selectedSummary', {
                  count: chosen.length,
                  client: chosen[0].clientName ?? '',
                  total: formatMoney(total),
                })}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setSelected({})}>
              {t('clearSelection')}
            </Button>
            {chosenCheck ? (
              <Button onClick={() => setCollecting('SETTLE')}>{t('collectCheck')}</Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => setCollecting('CHECK')}>
                  {t('createCheck')}
                </Button>
                <Button onClick={() => setCollecting('ANY')}>{t('collectAction')}</Button>
              </>
            )}
          </div>
        </div>
      ) : null}
      {isPending ? (
        <p className="p-4 text-center">جاري التحميل...</p>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={invoices}
            pageKey={pageKey}
            getRowId={(row) => String(row.id)}
            enableRowSelection={(row) => selectable(row.original)}
            rowSelection={rowSelection}
            onRowSelectionChange={onRowSelectionChange}
            onRowDoubleClick={(row) => router.push(`/invoices/${row.id}`)}
          />
          <TablePagination totalCount={totalCount} />
        </>
      )}
      {collecting === 'SETTLE' && chosenCheck ? (
        <SettleCheckDialog
          check={chosenCheck}
          onClose={() => {
            setCollecting(null);
            setSelected({});
          }}
        />
      ) : null}
      {collecting && collecting !== 'SETTLE' && chosen.length ? (
        <CollectInvoicesDialog
          invoices={chosen}
          fixedMethod={collecting === 'CHECK' ? 'CHECK' : undefined}
          onClose={() => setCollecting(null)}
          onCollected={() => {
            setCollecting(null);
            setSelected({});
          }}
        />
      ) : null}
    </div>
  );
}
