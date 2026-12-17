'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { z } from 'zod';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useGetOne } from '@/hooks/base/get-one';
import { usePut } from '@/hooks/base/update';
import { zodResolver } from '@hookform/resolvers/zod';

import type { CompanySettings, CompanySettingsFormValues, CompanySettingsPayload } from '../types';

const schema = (invalidNumber: string) =>
  z.object({
    name: z.string().trim().min(1),
    taxCard: z.string().trim().min(1),
    commercialRegister: z.string().trim().min(1),
    invoiceStartNumber: z
      .string()
      .trim()
      .regex(/^([1-9]\d{0,8})?$/, invalidNumber),
  });

export function CompanySettingsForm() {
  const t = useTranslations('companySettings');
  const settings = useGetOne<CompanySettings, Error>({
    endPoint: '/api/company-settings',
    queryKey: ['company-settings'],
  });
  const { mutate, isPending } = usePut<CompanySettings, Error, CompanySettingsPayload>({
    endPoint: '/api/company-settings',
    queryKey: ['company-settings'],
    onSuccess: () => toast.success(t('saved')),
  });

  const form = useForm<CompanySettingsFormValues>({
    resolver: zodResolver(schema(t('invoiceStartNumberInvalid'))),
    defaultValues: { name: '', taxCard: '', commercialRegister: '', invoiceStartNumber: '' },
  });
  const locked = settings.data?.invoiceNumberLocked ?? false;
  const [pending, setPending] = useState<CompanySettingsPayload | null>(null);

  const submit = ({ invoiceStartNumber, ...header }: CompanySettingsFormValues) => {
    const startNumber = invoiceStartNumber ? Number(invoiceStartNumber) : undefined;
    const data = { ...header, invoiceStartNumber: startNumber };
    if (startNumber !== undefined && startNumber !== settings.data?.invoiceStartNumber) {
      setPending(data);
      return;
    }
    mutate({ data });
  };

  useEffect(() => {
    if (!settings.data) {
      return;
    }
    form.reset({
      name: settings.data.name ?? '',
      taxCard: settings.data.taxCard ?? '',
      commercialRegister: settings.data.commercialRegister ?? '',
      invoiceStartNumber: settings.data.invoiceStartNumber?.toString() ?? '',
    });
  }, [settings.data, form]);

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className="mx-auto max-w-xl space-y-4" dir="rtl">
        <h1 className="text-xl font-semibold">{t('title')}</h1>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('name')}</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="taxCard"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('taxCard')}</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="commercialRegister"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('commercialRegister')}</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="invoiceStartNumber"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('invoiceStartNumber')}</FormLabel>
              <FormControl>
                <Input {...field} inputMode="numeric" dir="ltr" disabled={locked} />
              </FormControl>
              <FormDescription>
                {locked
                  ? t('invoiceNumberLocked', {
                      next: String(settings.data?.invoiceNextNumber ?? ''),
                    })
                  : t('invoiceStartNumberHint')}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex justify-end pt-2">
          <Button type="submit" loading={isPending || settings.isPending}>
            {t('save')}
          </Button>
        </div>
      </form>
      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>{t('confirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('confirmDescription', { number: String(pending?.invoiceStartNumber ?? '') })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => pending && mutate({ data: pending })}>
              {t('confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Form>
  );
}
