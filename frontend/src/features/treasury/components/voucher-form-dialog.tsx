'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { DraftBanner } from '@/components/common/draft-banner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import AccountLeafTreeSelect from '@/features/accounting/accounts/components/account-leaf-tree-select';
import { useFormDraft } from '@/hooks/use-form-draft';

import { useCreateVoucher } from '../api';
import { voucherSchema, type VoucherFormValues } from '../schema';
import { BankAccountField } from './bank-account-field';
import { AmountWords, Choice, Field, today } from './fields';

type Props = { onClose: () => void };

/** Mounted only while open, so every opening starts from a clean form. */
export function VoucherFormDialog({ onClose }: Props) {
  const t = useTranslations('treasury');
  const form = useForm<VoucherFormValues>({
    resolver: zodResolver(voucherSchema(t)),
    defaultValues: {
      type: 'RECEIPT',
      method: 'CASH',
      date: today(),
      amount: '',
      partyName: '',
      purpose: '',
      counterAccountId: 0,
      bankAccountId: 0,
    },
  });
  const { errors } = form.formState;
  const [type, method, amount] = useWatch({
    control: form.control,
    name: ['type', 'method', 'amount'],
  });
  const draft = useFormDraft({ formKey: 'vouchers:create', form });
  const create = useCreateVoucher(() => {
    draft.clear();
    onClose();
  });

  const submit = form.handleSubmit((values) =>
    create.mutate({
      ...values,
      amount: Number(values.amount),
      bankAccountId: values.method === 'BANK' ? values.bankAccountId : undefined,
    }),
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('newVoucher')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <DraftBanner restoredAt={draft.restoredAt} onStartOver={draft.discard} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('voucherType')} htmlFor="type">
              <Controller
                control={form.control}
                name="type"
                render={({ field }) => (
                  <Choice
                    id="type"
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'RECEIPT', label: t('type.RECEIPT') },
                      { value: 'PAYMENT', label: t('type.PAYMENT') },
                    ]}
                  />
                )}
              />
            </Field>
            <Field label={t('method')} htmlFor="method">
              <Controller
                control={form.control}
                name="method"
                render={({ field }) => (
                  <Choice
                    id="method"
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'CASH', label: t('methods.CASH') },
                      { value: 'BANK', label: t('methods.BANK') },
                    ]}
                  />
                )}
              />
            </Field>
          </div>
          {method === 'BANK' ? (
            <Controller
              control={form.control}
              name="bankAccountId"
              render={({ field }) => (
                <BankAccountField
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.bankAccountId?.message}
                />
              )}
            />
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('date')} htmlFor="date" error={errors.date?.message}>
              <Input id="date" type="date" {...form.register('date')} />
            </Field>
            <Field label={t('amount')} htmlFor="amount" error={errors.amount?.message}>
              <Input id="amount" inputMode="decimal" {...form.register('amount')} />
            </Field>
          </div>
          <AmountWords amount={amount} />
          <Field
            label={type === 'RECEIPT' ? t('payer') : t('beneficiary')}
            htmlFor="partyName"
            error={errors.partyName?.message}
          >
            <Input id="partyName" maxLength={255} {...form.register('partyName')} />
          </Field>
          <Field label={t('counterAccount')} error={errors.counterAccountId?.message}>
            <Controller
              control={form.control}
              name="counterAccountId"
              render={({ field }) => (
                <AccountLeafTreeSelect value={field.value || null} onChange={field.onChange} />
              )}
            />
          </Field>
          <Field label={t('purpose')} htmlFor="purpose" error={errors.purpose?.message}>
            <Textarea id="purpose" maxLength={500} {...form.register('purpose')} />
          </Field>
          <p className="text-sm text-muted-foreground">{t('numberIsAutomatic')}</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('cancel')}
            </Button>
            <Button type="submit" loading={create.isPending}>
              {t('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
