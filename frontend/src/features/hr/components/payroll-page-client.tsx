'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { toast } from 'react-toastify';

import { Can } from '@/components/common/can';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import {
  useGrantLoan,
  usePayroll,
  usePayrollMoney,
  useRecordCommission,
  useRecordWorkDay,
  useSaveSalary,
} from '../hooks/use-payroll';
import { useHrUsers } from '../hooks/use-hr-users';
import type { PayrollRow } from '../types';
import { currentMonth, payrollToCsv } from '../utils/payroll';

const SALARY_TYPES = [
  'FIXED',
  'MONTHLY',
  'DAILY',
  'COMMISSION',
  'NOLON_PERCENT',
  'HOURLY',
] as const;
const today = () => new Date().toISOString().slice(0, 10);

type Action =
  | { kind: 'salary'; row?: PayrollRow }
  | { kind: 'day'; row: PayrollRow }
  | { kind: 'commission'; row: PayrollRow }
  | { kind: 'pay'; row: PayrollRow }
  | { kind: 'deduct'; row: PayrollRow }
  | { kind: 'repay'; row: PayrollRow }
  | { kind: 'loan'; row?: PayrollRow };

export function PayrollPageClient() {
  const t = useTranslations('hr.payroll');
  const [month, setMonth] = useState(currentMonth());
  const query = usePayroll(month);
  const [action, setAction] = useState<Action | null>(null);

  const rows = query.data?.rows ?? [];
  const money = (n: number) => n.toLocaleString('en', { minimumFractionDigits: 2 });

  const exportCsv = () => {
    const csv = payrollToCsv(rows, [
      t('name'),
      t('type'),
      t('workDays'),
      t('base'),
      t('workDaysPay'),
      t('commissions'),
      t('total'),
      t('deductions'),
      t('net'),
      t('paid'),
      t('loanRepaid'),
      t('remaining'),
      t('payStatus'),
      t('loanOutstanding'),
    ]);
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `payroll-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container mx-auto max-w-6xl p-4">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">{t('title')}</h1>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="grid gap-1">
            <Label htmlFor="payroll-month">{t('month')}</Label>
            <Input
              id="payroll-month"
              type="month"
              value={month}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
              className="w-44"
            />
          </div>
          <Button variant="outline" onClick={exportCsv} disabled={rows.length === 0}>
            {t('export')}
          </Button>
          <Can module="hr" action="create">
            <Button onClick={() => setAction({ kind: 'salary' })}>{t('addSalary')}</Button>
          </Can>
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('name')}</TableHead>
            <TableHead>{t('type')}</TableHead>
            <TableHead>{t('workDays')}</TableHead>
            <TableHead>{t('total')}</TableHead>
            <TableHead>{t('deductions')}</TableHead>
            <TableHead>{t('net')}</TableHead>
            <TableHead>{t('paid')}</TableHead>
            <TableHead>{t('remaining')}</TableHead>
            <TableHead>{t('payStatus')}</TableHead>
            <TableHead>{t('loanOutstanding')}</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.userId}>
              <TableCell className="font-medium">
                <Link href={`/hr/users/${row.userId}`} className="hover:underline">
                  {row.name}
                </Link>
                {row.note && (
                  <Badge variant="outline" className="ms-2">
                    {t(`notes.${row.note}`)}
                  </Badge>
                )}
              </TableCell>
              <TableCell>{row.salaryType ? t(`types.${row.salaryType}`) : '—'}</TableCell>
              <TableCell>{row.workDays}</TableCell>
              <TableCell
                title={`${t('base')} ${money(row.base)} + ${t('workDaysPay')} ${money(row.workDaysPay)} + ${t('commissions')} ${money(row.commissions)}`}
              >
                {money(row.total)}
              </TableCell>
              <TableCell>{money(row.deductions)}</TableCell>
              <TableCell className="font-bold">{money(row.net)}</TableCell>
              <TableCell>{money(row.paid + row.loanRepaid)}</TableCell>
              <TableCell className="font-bold">{money(row.remaining)}</TableCell>
              <TableCell>
                <Badge
                  className={
                    row.payStatus === 'PAID'
                      ? 'bg-green-600 text-white'
                      : row.payStatus === 'PARTIAL'
                        ? 'bg-amber-500 text-white'
                        : 'bg-secondary text-secondary-foreground'
                  }
                >
                  {t(`status.${row.payStatus}`)}
                </Badge>
              </TableCell>
              <TableCell>{row.loanOutstanding > 0 ? money(row.loanOutstanding) : '—'}</TableCell>
              <TableCell>
                <Can module="hr" action="edit">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="sm" variant="outline">
                        {t('actions')}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setAction({ kind: 'pay', row })}>
                        {t('pay')}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setAction({ kind: 'deduct', row })}>
                        {t('deduct')}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setAction({ kind: 'repay', row })}>
                        {t('repay')}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setAction({ kind: 'loan', row })}>
                        {t('newLoan')}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => setAction({ kind: 'day', row })}>
                        {t('addDay')}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setAction({ kind: 'commission', row })}>
                        {t('addCommission')}
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setAction({ kind: 'salary', row })}>
                        {t('editSalary')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </Can>
              </TableCell>
            </TableRow>
          ))}
          {!query.isPending && rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={11} className="py-8 text-center text-muted-foreground">
                {t('empty')}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={5}>{t('grandTotal')}</TableCell>
            <TableCell className="font-bold">{money(query.data?.grandTotal ?? 0)}</TableCell>
            <TableCell colSpan={5} />
          </TableRow>
        </TableFooter>
      </Table>

      <ActionDialog action={action} month={month} onClose={() => setAction(null)} />
    </div>
  );
}

function ActionDialog({
  action,
  month,
  onClose,
}: {
  action: Action | null;
  month: string;
  onClose: () => void;
}) {
  const t = useTranslations('hr.payroll');
  const done = () => {
    toast.success(t('saved'));
    onClose();
  };
  const saveSalary = useSaveSalary({ onSuccess: done });
  const recordDay = useRecordWorkDay({ onSuccess: done });
  const recordCommission = useRecordCommission({ onSuccess: done });
  const pay = usePayrollMoney('payments', { onSuccess: done });
  const deduct = usePayrollMoney('deductions', { onSuccess: done });
  const repay = usePayrollMoney('loan-repayments', { onSuccess: done });
  const grantLoan = useGrantLoan({ onSuccess: done });
  const [note, setNote] = useState('');

  const [userId, setUserId] = useState('');
  const [type, setType] = useState('MONTHLY');
  const [amount, setAmount] = useState('');
  const [daily, setDaily] = useState('');
  const [date, setDate] = useState(today());
  const [value, setValue] = useState('');
  const [seeded, setSeeded] = useState<Action | null>(null);

  // Reset the fields each time a different action opens.
  if (action !== seeded) {
    setSeeded(action);
    setUserId(action?.kind === 'salary' && action.row ? String(action.row.userId) : '');
    setType(
      action?.kind === 'salary' && action.row?.salaryType ? action.row.salaryType : 'MONTHLY',
    );
    setAmount('');
    setDaily('');
    setDate(today());
    setNote('');
    const row = action && action.kind !== 'salary' ? action.row : undefined;
    if (action?.kind === 'salary') setUserId(action.row ? String(action.row.userId) : '');
    if (action?.kind === 'loan') setUserId(row ? String(row.userId) : '');
    setValue(
      action?.kind === 'pay' && row
        ? String(row.remaining)
        : action?.kind === 'repay' && row
          ? String(Math.min(row.remaining, row.loanOutstanding))
          : '',
    );
  }

  const users = useHrUsers({ page: 1, pageSize: 200 } as never);
  const pending =
    saveSalary.isPending ||
    recordDay.isPending ||
    recordCommission.isPending ||
    pay.isPending ||
    deduct.isPending ||
    repay.isPending ||
    grantLoan.isPending;

  const submit = () => {
    if (!action) return;
    if (action.kind === 'salary') {
      saveSalary.mutate({
        userId: Number(userId),
        salaryType: type,
        ...(amount ? { salaryAmount: Number(amount) } : {}),
        ...(daily ? { dailyWorkPrice: Number(daily) } : {}),
      });
    } else if (action.kind === 'day') {
      recordDay.mutate({ userId: action.row.userId, workDate: date });
    } else if (action.kind === 'pay' || action.kind === 'deduct' || action.kind === 'repay') {
      const body = {
        userId: action.row.userId,
        month,
        amount: Number(value),
        ...(note ? { note } : {}),
      };
      (action.kind === 'pay' ? pay : action.kind === 'deduct' ? deduct : repay).mutate(body);
    } else if (action.kind === 'loan') {
      grantLoan.mutate({
        userId: Number(userId),
        amount: Number(value),
        loanDate: date,
        ...(note ? { note } : {}),
      });
    } else {
      recordCommission.mutate({
        userId: action.row.userId,
        amount: Number(value),
        commissionDate: date,
      });
    }
  };

  const valid =
    action?.kind === 'salary'
      ? userId !== '' && (amount !== '' || daily !== '')
      : action?.kind === 'loan'
        ? userId !== '' && Number(value) > 0
        : action?.kind === 'commission' ||
            action?.kind === 'pay' ||
            action?.kind === 'deduct' ||
            action?.kind === 'repay'
          ? Number(value) > 0
          : action?.kind === 'day';

  return (
    <Dialog open={action !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {action ? t(`dialog.${action.kind}`) : ''}
            {action && action.kind !== 'salary' && action.row ? ` — ${action.row.name}` : ''}
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-4">
          {action?.kind === 'salary' && (
            <>
              <div className="grid gap-2">
                <Label>{t('person')}</Label>
                <Select value={userId} onValueChange={setUserId} disabled={!!action.row}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t('pickPerson')} />
                  </SelectTrigger>
                  <SelectContent>
                    {users.users.map((u) => (
                      <SelectItem key={u.id} value={String(u.id)}>
                        {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>{t('type')}</Label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SALARY_TYPES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {t(`types.${s}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-2">
                  <Label>{t('salaryAmount')}</Label>
                  <Input
                    type="number"
                    min="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label>{t('dailyPrice')}</Label>
                  <Input
                    type="number"
                    min="0"
                    value={daily}
                    onChange={(e) => setDaily(e.target.value)}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{t('salaryHint')}</p>
            </>
          )}
          {action?.kind === 'loan' && !action.row && (
            <div className="grid gap-2">
              <Label>{t('person')}</Label>
              <Select value={userId} onValueChange={setUserId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t('pickPerson')} />
                </SelectTrigger>
                <SelectContent>
                  {users.users.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {action && ['pay', 'deduct', 'repay'].includes(action.kind) && (
            <p className="text-xs text-muted-foreground">
              {t('forMonth', { month })}
              {action.kind === 'repay' && action.row
                ? ` · ${t('loanOutstanding')}: ${action.row.loanOutstanding}`
                : ''}
            </p>
          )}
          {action && ['day', 'commission', 'loan'].includes(action.kind) && (
            <div className="grid gap-2">
              <Label>{t('date')}</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          )}
          {action && ['commission', 'pay', 'deduct', 'repay', 'loan'].includes(action.kind) && (
            <div className="grid gap-2">
              <Label>{t('amount')}</Label>
              <Input
                type="number"
                min="0"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </div>
          )}
          {action && ['pay', 'deduct', 'repay', 'loan'].includes(action.kind) && (
            <div className="grid gap-2">
              <Label>{t('note')}</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button onClick={submit} disabled={!valid || pending} loading={pending}>
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
