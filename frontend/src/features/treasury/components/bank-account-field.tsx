'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { useBankAccounts, useCreateBankAccount } from '../api';
import { Field } from './fields';

type Props = {
  value: number;
  onChange: (id: number) => void;
  error?: string;
};

/** Picks a company bank account, or adds one (it is also added to the chart of accounts). */
export function BankAccountField({ value, onChange, error }: Props) {
  const t = useTranslations('treasury');
  const { bankAccounts } = useBankAccounts();
  const [adding, setAdding] = useState(false);
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const create = useCreateBankAccount((bank) => {
    onChange(bank.id);
    setAdding(false);
    setBankName('');
    setAccountNumber('');
  });

  return (
    <Field label={t('bankAccount')} error={error}>
      <div className="flex gap-2">
        <Select
          value={value ? String(value) : ''}
          onValueChange={(next) => next && onChange(Number(next))}
        >
          <SelectTrigger className="w-full" aria-label={t('bankAccount')}>
            <SelectValue placeholder={t('chooseBank')} />
          </SelectTrigger>
          <SelectContent>
            {bankAccounts.map((bank) => (
              <SelectItem key={bank.id} value={String(bank.id)}>
                {bank.bankName} - {bank.accountNumber}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" variant="outline" onClick={() => setAdding((open) => !open)}>
          <Plus className="h-4 w-4" />
          {t('newBankAccount')}
        </Button>
      </div>
      {adding ? (
        <div className="grid gap-2 rounded-md border p-3 sm:grid-cols-[1fr_1fr_auto]">
          <Input
            aria-label={t('bankName')}
            placeholder={t('bankName')}
            maxLength={120}
            value={bankName}
            onChange={(event) => setBankName(event.target.value)}
          />
          <Input
            aria-label={t('accountNumber')}
            placeholder={t('accountNumber')}
            maxLength={60}
            value={accountNumber}
            onChange={(event) => setAccountNumber(event.target.value)}
          />
          <Button
            type="button"
            loading={create.isPending}
            disabled={!bankName.trim() || !accountNumber.trim()}
            onClick={() => create.mutate({ bankName, accountNumber })}
          >
            {t('save')}
          </Button>
        </div>
      ) : null}
    </Field>
  );
}
