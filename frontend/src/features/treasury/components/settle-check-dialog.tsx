'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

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

import { useSettleCheck } from '../api';
import type { Check } from '../types';
import { BankAccountField } from './bank-account-field';
import { Choice, Field, today } from './fields';

type Props = {
  check: Pick<
    Check,
    | 'id'
    | 'direction'
    | 'kind'
    | 'amount'
    | 'checkNumber'
    | 'partyName'
    | 'bankName'
    | 'accountNumber'
  >;
  onClose: () => void;
};

/** Collects a received check, or pays an issued one. */
export function SettleCheckDialog({ check, onClose }: Props) {
  const t = useTranslations('treasury');
  const receivable = check.direction === 'RECEIVABLE';
  const chooseMethod = receivable && check.kind === 'OPEN';
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState<'CASH' | 'BANK'>(chooseMethod ? 'CASH' : 'BANK');
  const [bankAccountId, setBankAccountId] = useState(0);
  const settle = useSettleCheck(check.id, onClose);
  const needsBank = receivable && method === 'BANK';

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{receivable ? t('collectCheck') : t('payCheck')}</DialogTitle>
          <DialogDescription>
            {check.checkNumber} · {check.partyName} · {formatMoney(check.amount)}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label={t('date')} htmlFor="settleDate">
            <Input
              id="settleDate"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
          {chooseMethod ? (
            <Field label={t('method')} htmlFor="settleMethod">
              <Choice
                id="settleMethod"
                value={method}
                onChange={setMethod}
                options={[
                  { value: 'CASH', label: t('methods.CASH') },
                  { value: 'BANK', label: t('methods.BANK') },
                ]}
              />
            </Field>
          ) : null}
          {needsBank ? (
            <BankAccountField value={bankAccountId} onChange={setBankAccountId} />
          ) : null}
          {!receivable ? (
            <p className="text-sm text-muted-foreground">
              {t('paidFrom', { bank: `${check.bankName} - ${check.accountNumber}` })}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            type="button"
            loading={settle.isPending}
            disabled={!date || (needsBank && !bankAccountId)}
            onClick={() =>
              settle.mutate({
                date,
                method,
                bankAccountId: needsBank ? bankAccountId : undefined,
              })
            }
          >
            {t('confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
