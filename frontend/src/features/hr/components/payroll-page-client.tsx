'use client';

import { useState } from 'react';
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
  usePayroll,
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
  | { kind: 'commission'; row: PayrollRow };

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
            <TableHead>{t('base')}</TableHead>
            <TableHead>{t('workDaysPay')}</TableHead>
            <TableHead>{t('commissions')}</TableHead>
            <TableHead>{t('total')}</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.userId}>
              <TableCell className="font-medium">
                {row.name}
                {row.note && (
                  <Badge variant="outline" className="ms-2">
                    {t(`notes.${row.note}`)}
                  </Badge>
                )}
              </TableCell>
              <TableCell>{row.salaryType ? t(`types.${row.salaryType}`) : '—'}</TableCell>
              <TableCell>{row.workDays}</TableCell>
              <TableCell>{money(row.base)}</TableCell>
              <TableCell>{money(row.workDaysPay)}</TableCell>
              <TableCell>{money(row.commissions)}</TableCell>
              <TableCell className="font-bold">{money(row.total)}</TableCell>
              <TableCell>
                <Can module="hr" action="edit">
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setAction({ kind: 'salary', row })}
                    >
                      {t('editSalary')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setAction({ kind: 'day', row })}
                    >
                      {t('addDay')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setAction({ kind: 'commission', row })}
                    >
                      {t('addCommission')}
                    </Button>
                  </div>
                </Can>
              </TableCell>
            </TableRow>
          ))}
          {!query.isPending && rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                {t('empty')}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={6}>{t('grandTotal')}</TableCell>
            <TableCell className="font-bold">{money(query.data?.grandTotal ?? 0)}</TableCell>
            <TableCell />
          </TableRow>
        </TableFooter>
      </Table>

      <ActionDialog action={action} onClose={() => setAction(null)} />
    </div>
  );
}

function ActionDialog({ action, onClose }: { action: Action | null; onClose: () => void }) {
  const t = useTranslations('hr.payroll');
  const done = () => {
    toast.success(t('saved'));
    onClose();
  };
  const saveSalary = useSaveSalary({ onSuccess: done });
  const recordDay = useRecordWorkDay({ onSuccess: done });
  const recordCommission = useRecordCommission({ onSuccess: done });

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
    setValue('');
  }

  const users = useHrUsers({ page: 1, pageSize: 200 } as never);
  const pending = saveSalary.isPending || recordDay.isPending || recordCommission.isPending;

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
      : action?.kind === 'commission'
        ? Number(value) > 0
        : action?.kind === 'day';

  return (
    <Dialog open={action !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {action?.kind === 'salary'
              ? t(action.row ? 'editSalary' : 'addSalary')
              : action?.kind === 'day'
                ? t('addDay')
                : t('addCommission')}
            {action && action.kind !== 'salary' ? ` — ${action.row.name}` : ''}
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
          {action && action.kind !== 'salary' && (
            <div className="grid gap-2">
              <Label>{t('date')}</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          )}
          {action?.kind === 'commission' && (
            <div className="grid gap-2">
              <Label>{t('commissionAmount')}</Label>
              <Input
                type="number"
                min="0"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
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
