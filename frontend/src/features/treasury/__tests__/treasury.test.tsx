import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import InvoicesPageClient from '@/features/invoices/components/invoices-page-client';
import type { InvoiceView } from '@/features/invoices/types';

import { CollectInvoicesDialog } from '../components/collect-invoices-dialog';
import { ReceiveFromInvoicesDialog } from '../components/receive-from-invoices-dialog';
import { SettleCheckDialog } from '../components/settle-check-dialog';
import { checkSchema, voucherSchema } from '../schema';
import type { Check } from '../types';

const collect = jest.fn();
const settle = jest.fn();

jest.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/ar/invoices',
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('../api', () => ({
  useBankAccounts: () => ({ bankAccounts: [] }),
  useCreateBankAccount: () => ({ mutate: jest.fn(), isPending: false }),
  useCollectInvoices: () => ({ mutate: collect, isPending: false }),
  useSettleCheck: () => ({ mutate: settle, isPending: false }),
  useUnpaidInvoices: (clientId: number | null) => ({
    invoices: clientId === 1 ? rows.filter((row) => !row.voucherNumber) : [],
    isPending: false,
  }),
}));
jest.mock('@/features/clients/api/get-all', () => ({
  useGetAllClients: () => ({ clients: [{ id: 1, name: 'client 1' }], isGetClientsPending: false }),
}));
jest.mock('@/hooks/use-pagination-params', () => ({
  usePaginationParams: () => ({ page: 1, pageSize: 10 }),
}));
jest.mock('@/features/invoices/api/get-all', () => ({
  useGetAllInvoices: () => ({ invoices: rows, totalCount: rows.length, isPending: false }),
}));
jest.mock('@/components/common/entities-toolbar', () => () => null);
jest.mock('@/components/common/table-pagination', () => () => null);
jest.mock('@/features/invoices/components/invoice-print-button', () => ({
  InvoicePrintButton: () => null,
}));
jest.mock('@/features/invoices/components/services-claim-print-button', () => ({
  ServicesClaimPrintButton: () => null,
}));
jest.mock('@/components/main-table/api/get-one', () => ({
  useGetGridByPageKey: () => ({ gridConfig: undefined }),
}));
jest.mock('@/components/main-table/api/update', () => ({
  useUpdateGrid: () => ({ updateGridMutation: jest.fn() }),
}));

function invoice(id: number, clientId: number, netAmount: number, voucherNumber: number | null) {
  return {
    id,
    code: String(1000 + id),
    clientId,
    clientName: `client ${clientId}`,
    netAmount,
    voucherNumber,
  } as InvoiceView;
}

const rows = [
  invoice(1, 1, 100.1, null),
  invoice(2, 1, 200.2, null),
  invoice(3, 2, 50, null),
  invoice(4, 1, 10, 7),
];

const box = (index: number) => screen.getAllByRole('checkbox')[index];

beforeEach(() => jest.clearAllMocks());

describe('selecting invoices', () => {
  it('locks the selection to the first client and skips collected invoices', () => {
    render(<InvoicesPageClient />);
    expect(box(3)).toBeDisabled();
    expect(box(2)).toBeEnabled();

    fireEvent.click(box(0));
    expect(box(1)).toBeEnabled();
    expect(box(2)).toBeDisabled();

    fireEvent.click(screen.getByText('clearSelection'));
    expect(box(2)).toBeEnabled();
  });

  it('sends every selected invoice to the collection', () => {
    render(<InvoicesPageClient />);
    fireEvent.click(box(0));
    fireEvent.click(box(1));
    fireEvent.click(screen.getByText('collectAction'));
    expect(screen.getByText('300.30')).toBeInTheDocument();

    fireEvent.click(screen.getByText('confirm'));
    expect(collect).toHaveBeenCalledWith(
      expect.objectContaining({ invoiceIds: [1, 2], method: 'CASH', check: undefined }),
    );
  });
});

describe('CollectInvoicesDialog', () => {
  it('cannot confirm without a date', () => {
    render(
      <CollectInvoicesDialog invoices={[rows[0]]} onClose={jest.fn()} onCollected={jest.fn()} />,
    );
    fireEvent.change(screen.getByLabelText('date'), { target: { value: '' } });
    expect(screen.getByText('confirm').closest('button')).toBeDisabled();
  });
});

describe('ReceiveFromInvoicesDialog', () => {
  it('goes on only after the client and an invoice are chosen', () => {
    render(<ReceiveFromInvoicesDialog onClose={jest.fn()} />);
    expect(screen.getByText('next').closest('button')).toBeDisabled();
    expect(screen.queryByLabelText('1001')).not.toBeInTheDocument();
  });
});

describe('SettleCheckDialog', () => {
  const check = {
    id: 3,
    direction: 'PAYABLE',
    kind: 'OPEN',
    amount: 90,
    checkNumber: '55',
    partyName: 'supplier',
    bankName: 'CIB',
    accountNumber: '1',
  } as Check;

  it('pays an issued check from its own bank', async () => {
    render(<SettleCheckDialog check={check} onClose={jest.fn()} />);
    fireEvent.click(screen.getByText('confirm'));
    await waitFor(() =>
      expect(settle).toHaveBeenCalledWith(
        expect.objectContaining({ method: 'BANK', bankAccountId: undefined }),
      ),
    );
  });
});

describe('schemas', () => {
  const t = (key: string) => key;
  const base = {
    date: '2026-12-17',
    amount: '10.50',
    partyName: 'a',
    purpose: 'b',
    counterAccountId: 1,
    bankAccountId: 0,
  };
  const paths = (result: { error?: { issues: Array<{ path: PropertyKey[] }> } }) =>
    result.error?.issues.map((issue) => issue.path[0]) ?? [];

  it('needs a bank account for a bank voucher', () => {
    const cash = { ...base, type: 'RECEIPT', method: 'CASH' };
    expect(voucherSchema(t).safeParse(cash).success).toBe(true);
    expect(paths(voucherSchema(t).safeParse({ ...cash, method: 'BANK' }))).toEqual([
      'bankAccountId',
    ]);
  });

  it.each(['0', '-1', '1.234', 'abc'])('rejects the amount %s', (amount) => {
    const values = { ...base, type: 'RECEIPT', method: 'CASH', amount };
    expect(paths(voucherSchema(t).safeParse(values))).toEqual(['amount']);
  });

  it('asks each check direction for its own bank', () => {
    const values = {
      ...base,
      checkNumber: '1',
      kind: 'POST_DATED',
      dueDate: '',
      bankName: '',
    };
    expect(paths(checkSchema(t).safeParse({ ...values, direction: 'RECEIVABLE' }))).toEqual([
      'dueDate',
      'bankName',
    ]);
    expect(
      paths(checkSchema(t).safeParse({ ...values, kind: 'OPEN', direction: 'PAYABLE' })),
    ).toEqual(['bankAccountId']);
  });
});
