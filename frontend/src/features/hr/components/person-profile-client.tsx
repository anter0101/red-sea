'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import { usePersonProfile } from '../hooks/use-person-profile';
import { LOG_KINDS, filterLog, logMonths, type LogFilter } from '../utils/person-log';

const money = (n: number) => n.toLocaleString('en', { minimumFractionDigits: 2 });

export function PersonProfileClient({ userId }: { userId: number }) {
  const t = useTranslations('hr.profile');
  const tp = useTranslations('hr.payroll');
  const query = usePersonProfile(userId);
  const [filter, setFilter] = useState<LogFilter>('ALL');
  const [month, setMonth] = useState('');

  const person = query.data;
  if (!person) {
    return <div className="p-6 text-muted-foreground">{query.isError ? t('notFound') : '…'}</div>;
  }

  const rows = filterLog(person.log, filter, month);
  const stats = [
    { label: t('totalPaid'), value: person.totalPaid },
    { label: t('totalDeductions'), value: person.totalDeductions },
    { label: t('totalLoans'), value: person.totalLoans },
    { label: t('loanOutstanding'), value: person.loanOutstanding },
  ];

  return (
    <div className="container mx-auto max-w-5xl p-4">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{person.name}</h1>
          <p className="text-sm text-muted-foreground">{person.email}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-sm">
            <Badge variant="secondary">{person.role}</Badge>
            {person.branchName && <Badge variant="outline">{person.branchName}</Badge>}
            {person.salaryType && (
              <Badge variant="outline">
                {tp(`types.${person.salaryType}`)}
                {person.salaryAmount ? ` · ${money(person.salaryAmount)}` : ''}
                {person.dailyWorkPrice ? ` · ${t('perDay')} ${money(person.dailyWorkPrice)}` : ''}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/hr/users">{t('back')}</Link>
          </Button>
          <Button asChild>
            <Link href="/hr/payroll">{t('openPayroll')}</Link>
          </Button>
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border bg-white p-4 shadow-sm">
            <div className="text-sm text-muted-foreground">{s.label}</div>
            <div className="text-xl font-bold">{money(s.value)}</div>
          </div>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{t('log')}</h2>
        <div className="flex gap-2">
          <Select value={filter} onValueChange={(v) => setFilter(v as LogFilter)}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t('allKinds')}</SelectItem>
              {LOG_KINDS.map((k) => (
                <SelectItem key={k} value={k}>
                  {t(`kinds.${k}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={month || 'ALL'} onValueChange={(v) => setMonth(v === 'ALL' ? '' : v)}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t('allMonths')}</SelectItem>
              {logMonths(person.log).map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('date')}</TableHead>
            <TableHead>{t('kind')}</TableHead>
            <TableHead>{t('month')}</TableHead>
            <TableHead>{t('amount')}</TableHead>
            <TableHead>{t('entry')}</TableHead>
            <TableHead>{t('note')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={`${r.kind}-${r.entryId}`}>
              <TableCell dir="ltr" className="text-start">
                {r.date}
              </TableCell>
              <TableCell>
                <Badge variant={r.kind === 'PAYMENT' ? 'default' : 'secondary'}>
                  {t(`kinds.${r.kind}`)}
                </Badge>
              </TableCell>
              <TableCell>{r.month ?? '—'}</TableCell>
              <TableCell className="font-medium">
                {r.kind === 'WORK_DAY' ? '—' : money(r.amount)}
              </TableCell>
              <TableCell dir="ltr" className="text-start">
                {r.transactionCode ?? '—'}
              </TableCell>
              <TableCell className="text-muted-foreground">{r.note ?? ''}</TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                {t('empty')}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
