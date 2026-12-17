import { z } from 'zod';

type Translate = (key: string) => string;

const amount = (t: Translate) =>
  z.string().refine((value) => /^\d+(\.\d{1,2})?$/.test(value.trim()) && Number(value) > 0, {
    message: t('errors.amount'),
  });

const required = (t: Translate) => z.string().trim().min(1, t('errors.required'));

export const voucherSchema = (t: Translate) =>
  z
    .object({
      type: z.enum(['RECEIPT', 'PAYMENT']),
      method: z.enum(['CASH', 'BANK']),
      date: required(t),
      amount: amount(t),
      partyName: required(t),
      purpose: required(t),
      counterAccountId: z.number().positive(t('errors.account')),
      bankAccountId: z.number(),
    })
    .superRefine((values, ctx) => {
      if (values.method === 'BANK' && !values.bankAccountId) {
        ctx.addIssue({ code: 'custom', path: ['bankAccountId'], message: t('errors.bank') });
      }
    });

export const checkSchema = (t: Translate) =>
  z
    .object({
      direction: z.enum(['RECEIVABLE', 'PAYABLE']),
      date: required(t),
      amount: amount(t),
      partyName: required(t),
      purpose: required(t),
      counterAccountId: z.number().positive(t('errors.account')),
      checkNumber: required(t),
      kind: z.enum(['POST_DATED', 'OPEN']),
      dueDate: z.string(),
      bankName: z.string(),
      bankAccountId: z.number(),
    })
    .superRefine((values, ctx) => {
      const issue = (path: string, key: string) =>
        ctx.addIssue({ code: 'custom', path: [path], message: t(key) });
      if (values.kind === 'POST_DATED' && !values.dueDate) issue('dueDate', 'errors.required');
      if (values.direction === 'RECEIVABLE' && !values.bankName.trim()) {
        issue('bankName', 'errors.required');
      }
      if (values.direction === 'PAYABLE' && !values.bankAccountId) {
        issue('bankAccountId', 'errors.bank');
      }
    });

export type VoucherFormValues = z.infer<ReturnType<typeof voucherSchema>>;
export type CheckFormValues = z.infer<ReturnType<typeof checkSchema>>;
