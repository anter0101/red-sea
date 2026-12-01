'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { DraftBanner } from '@/components/common/draft-banner';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useFormDraft } from '@/hooks/use-form-draft';
import { zodResolver } from '@hookform/resolvers/zod';

import { useCreateBranch } from '../api/create';
import { useEditBranch } from '../api/update';
import type { IBranch } from '../types';
import type { BranchFormValues } from '../types/create-schema';
import { BranchSchema } from '../types/create-schema';

interface BranchFormProps {
  branch?: IBranch; // Edit mode if provided
}

export const BranchForm = ({ branch }: BranchFormProps) => {
  const t = useTranslations('branches');
  const router = useRouter();

  const { createBranchMutate, isCreateBranchPending } = useCreateBranch();
  const { editBranchMutation, isEditBranchLoading } = useEditBranch();

  const form = useForm<BranchFormValues>({
    resolver: zodResolver(BranchSchema),
    defaultValues: {
      name: '',
    },
  });

  const draft = useFormDraft({
    formKey: 'branches:create',
    form,
    enabled: !branch,
  });

  useEffect(() => {
    if (branch) {
      form.reset({
        name: branch.name ?? '',
      });
    }
  }, [branch, form]);

  const onSubmit = (data: BranchFormValues) => {
    console.log('SUBMIT DATA:', data);

    if (branch?.id) {
      // Edit mode
      editBranchMutation(
        { id: branch.id, data },
        {
          onSuccess: () => {
            draft.clear();
            router.push('/branches');
          },
        },
      );
    } else {
      // Create mode
      createBranchMutate(data, {
        onSuccess: () => {
          draft.clear();
          router.push('/branches');
        },
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <DraftBanner restoredAt={draft.restoredAt} onStartOver={draft.discard} />
        {/* اسم الفرع */}
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>اسم الفرع</FormLabel>
              <FormControl>
                <Input placeholder="اسم الفرع" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-4 pt-4">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            إلغاء
          </Button>
          <Button type="submit" loading={isCreateBranchPending || isEditBranchLoading}>
            حفظ
          </Button>
        </div>
      </form>
    </Form>
  );
};
