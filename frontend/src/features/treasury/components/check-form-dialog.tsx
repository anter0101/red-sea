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

import { useCreateCheck } from '../api';
import { checkSchema, type CheckFormValues } from '../schema';
import type { CheckDirection } from '../types';
import { BankAccountField } from './bank-account-field';
import { AmountWords, Choice, Field, today } from './fields';

type Props = { direction: CheckDirection; onClose: () => void };

export function CheckFormDialog({ direction, onClose }: Props) {
  const t = useTranslations('treasury');
  const receivable = direction === 'RECEIVABLE';
  const form = useForm<CheckFormValues>({
    resolver: zodResolver(checkSchema(t)),
    defaultValues: {
      direction,
      date: today(),
      amount: '',
      partyName: '',
      purpose: '',
      counterAccountId: 0,
      checkNumber: '',
      kind: 'POST_DATED',
      dueDate: '',
      bankName: '',
      bankAccountId: 0,
    },
  });
  const { errors } = form.formState;
  const [kind, amount] = useWatch({ control: form.control, name: ['kind', 'amount'] });
  const draft = useFormDraft({ formKey: `checks:create:${direction}`, form });
  const create = useCreateCheck(() => {
    draft.clear();
    onClose();
  });

  const submit = form.handleSubmit((values) =>
    create.mutate({
      ...values,
      amount: Number(values.amount),
      dueDate: values.kind === 'POST_DATED' ? values.dueDate : undefined,
      bankName: receivable ? values.bankName : undefined,
      bankAccountId: receivable ? undefined : values.bankAccountId,
    }),
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{receivable ? t('receiveCheck') : t('issueCheck')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <DraftBanner restoredAt={draft.restoredAt} onStartOver={draft.discard} />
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
            label={receivable ? t('drawer') : t('payee')}
            htmlFor="partyName"
            error={errors.partyName?.message}
          >
            <Input id="partyName" maxLength={255} {...form.register('partyName')} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label={t('checkNumber')}
              htmlFor="checkNumber"
              error={errors.checkNumber?.message}
            >
              <Input id="checkNumber" maxLength={60} {...form.register('checkNumber')} />
            </Field>
            <Field label={t('checkKind')} htmlFor="kind">
              <Controller
                control={form.control}
                name="kind"
                render={({ field }) => (
                  <Choice
                    id="kind"
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'POST_DATED', label: t('kinds.POST_DATED') },
                      { value: 'OPEN', label: t('kinds.OPEN') },
                    ]}
                  />
                )}
              />
            </Field>
          </div>
          {kind === 'POST_DATED' ? (
            <Field label={t('dueDate')} htmlFor="dueDate" error={errors.dueDate?.message}>
              <Input id="dueDate" type="date" {...form.register('dueDate')} />
            </Field>
          ) : null}
          {receivable ? (
            <Field label={t('drawnOnBank')} htmlFor="bankName" error={errors.bankName?.message}>
              <Input id="bankName" maxLength={120} {...form.register('bankName')} />
            </Field>
          ) : (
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
          )}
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
          <p className="text-sm text-muted-foreground">{t('serialIsAutomatic')}</p>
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
