'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

import { useExpiringDocuments } from '../hooks/use-expiring-documents';
import {
  EXPIRY_WINDOWS,
  KNOWN_DOCUMENT_TYPES,
  filterExpiring,
  urgency,
  type ExpiryFilter,
} from '../utils/expiry';

const BADGE_CLASS = {
  expired: 'bg-destructive text-white',
  urgent: 'bg-amber-500 text-white',
  soon: 'bg-secondary text-secondary-foreground',
} as const;

export function ExpiryPageClient() {
  const t = useTranslations('hr.expiry');
  const [days, setDays] = useState<number>(EXPIRY_WINDOWS[0]);
  const [filter, setFilter] = useState<ExpiryFilter>('ALL');
  const query = useExpiringDocuments(days);

  const items = filterExpiring(query.data?.items ?? [], filter);
  const typeLabel = (type: string) =>
    (KNOWN_DOCUMENT_TYPES as readonly string[]).includes(type) ? t(`types.${type}`) : type;

  const summary: Array<{ key: ExpiryFilter; label: string; value: number }> = [
    { key: 'ALL', label: t('all'), value: (query.data?.expired ?? 0) + (query.data?.soon ?? 0) },
    { key: 'EXPIRED', label: t('expired'), value: query.data?.expired ?? 0 },
    { key: 'SOON', label: t('soon', { days }), value: query.data?.soon ?? 0 },
  ];

  return (
    <div className="container mx-auto max-w-6xl p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">{t('title')}</h1>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>
        <div className="flex gap-1" role="group" aria-label={t('window')}>
          {EXPIRY_WINDOWS.map((window) => (
            <Button
              key={window}
              size="sm"
              variant={window === days ? 'default' : 'outline'}
              onClick={() => setDays(window)}
            >
              {t('windowDays', { days: window })}
            </Button>
          ))}
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {summary.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => setFilter(card.key)}
            className={cn(
              'rounded-xl border bg-white p-4 text-start shadow-sm transition-colors',
              filter === card.key && 'border-primary ring-1 ring-primary',
            )}
          >
            <div className="text-sm text-muted-foreground">{card.label}</div>
            <div className="text-2xl font-bold">{card.value}</div>
          </button>
        ))}
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('person')}</TableHead>
            <TableHead>{t('role')}</TableHead>
            <TableHead>{t('document')}</TableHead>
            <TableHead>{t('expiryDate')}</TableHead>
            <TableHead>{t('status')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const level = urgency(item);
            return (
              <TableRow key={`${item.userId}-${item.documentType}-${item.expiryDate}`}>
                <TableCell>
                  <div className="font-medium">{item.name}</div>
                  <div className="text-xs text-muted-foreground">{item.email}</div>
                </TableCell>
                <TableCell>{item.role}</TableCell>
                <TableCell>{typeLabel(item.documentType)}</TableCell>
                <TableCell dir="ltr" className="text-start">
                  {item.expiryDate}
                </TableCell>
                <TableCell>
                  <Badge className={BADGE_CLASS[level]}>
                    {level === 'expired'
                      ? t('expiredAgo', { days: Math.abs(item.daysLeft) })
                      : item.daysLeft === 0
                        ? t('today')
                        : t('daysLeft', { days: item.daysLeft })}
                  </Badge>
                </TableCell>
              </TableRow>
            );
          })}
          {!query.isPending && items.length === 0 && (
            <TableRow>
              <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                {t('empty')}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
