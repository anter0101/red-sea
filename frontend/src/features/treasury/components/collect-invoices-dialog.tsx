'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'react-toastify';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatMoney } from '@/features/invoices/components/money';
import type { InvoiceView } from '@/features/invoices/types';

import { useCollectInvoices } from '../api';
import type { CheckKind, MoneyMethod } from '../types';
import { BankAccountField } from './bank-account-field';
import { AmountWords, Choice, Field, today } from './fields';

type Props = {
  /** Unpaid invoices of one client. */
  invoices: InvoiceView[];
  /** Skips the method choice, e.g. when receiving a check. */
  fixedMethod?: MoneyMethod;
  onClose: () => void;
  onCollected: () => void;
};

export function CollectInvoicesDialog({ invoices, fixedMethod, onClose, onCollected }: Props) {
  const t = useTranslations('treasury');
  const [method, setMethod] = useState<MoneyMethod>(fixedMethod ?? 'CASH');
  const [date, setDate] = useState(today);
  const [bankAccountId, setBankAccountId] = useState(0);
  const [checkNumber, setCheckNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [kind, setKind] = useState<CheckKind>('POST_DATED');
  const [dueDate, setDueDate] = useState('');
  const collect = useCollectInvoices((voucher) => {
    toast.success(t('collectedToast', { number: voucher.number }));
    onCollected();
  });

  // Summed in piasters to avoid float drift.
  const total = invoices.reduce((sum, row) => sum + Math.round(row.netAmount * 100), 0) / 100;
  const byCheck = method === 'CHECK';
  const complete =
    !!date &&
    (method !== 'BANK' || bankAccountId > 0) &&
    (!byCheck || (!!checkNumber.trim() && !!bankName.trim() && (kind === 'OPEN' || !!dueDate)));

  const submit = () =>
    collect.mutate({
      invoiceIds: invoices.map((row) => row.id),
      method,
      date,
      bankAccountId: method === 'BANK' ? bankAccountId : undefined,
      check: byCheck
        ? { checkNumber, bankName, kind, dueDate: kind === 'POST_DATED' ? dueDate : undefined }
        : undefined,
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {fixedMethod === 'CHECK' ? t('receiveCheck') : t('collectInvoices')}
          </DialogTitle>
          <DialogDescription>{invoices[0]?.clientName}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <ul className="divide-y rounded-md border text-sm">
            {invoices.map((row) => (
              <li key={row.id} className="flex justify-between px-3 py-1.5">
                <span>{row.code}</span>
                <span dir="ltr">{formatMoney(row.netAmount)}</span>
              </li>
            ))}
            <li className="flex justify-between px-3 py-2 font-bold">
              <span>{t('total')}</span>
              <span dir="ltr">{formatMoney(total)}</span>
            </li>
          </ul>
          <AmountWords amount={total} />
          <div className="grid gap-4 sm:grid-cols-2">
            {fixedMethod ? null : (
              <Field label={t('method')} htmlFor="collectMethod">
                <Choice
                  id="collectMethod"
                  value={method}
                  onChange={setMethod}
                  options={[
                    { value: 'CASH', label: t('methods.CASH') },
                    { value: 'BANK', label: t('methods.BANK') },
                    { value: 'CHECK', label: t('methods.CHECK') },
                  ]}
                />
              </Field>
            )}
            <Field label={t('date')} htmlFor="collectDate">
              <Input
                id="collectDate"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />
            </Field>
          </div>
          {method === 'BANK' ? (
            <BankAccountField value={bankAccountId} onChange={setBankAccountId} />
          ) : null}
          {byCheck ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('checkNumber')} htmlFor="collectCheckNumber">
                <Input
                  id="collectCheckNumber"
                  maxLength={60}
                  value={checkNumber}
                  onChange={(event) => setCheckNumber(event.target.value)}
                />
              </Field>
              <Field label={t('drawnOnBank')} htmlFor="collectBankName">
                <Input
                  id="collectBankName"
                  maxLength={120}
                  value={bankName}
                  onChange={(event) => setBankName(event.target.value)}
                />
              </Field>
              <Field label={t('checkKind')} htmlFor="collectKind">
                <Choice
                  id="collectKind"
                  value={kind}
                  onChange={setKind}
                  options={[
                    { value: 'POST_DATED', label: t('kinds.POST_DATED') },
                    { value: 'OPEN', label: t('kinds.OPEN') },
                  ]}
                />
              </Field>
              {kind === 'POST_DATED' ? (
                <Field label={t('dueDate')} htmlFor="collectDueDate">
                  <Input
                    id="collectDueDate"
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                  />
                </Field>
              ) : null}
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="button" loading={collect.isPending} disabled={!complete} onClick={submit}>
            {t('confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
