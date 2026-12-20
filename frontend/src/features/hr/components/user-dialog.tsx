'use client';

import { useEffect, useState } from 'react';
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
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useGetAllBranches } from '@/features/branches/api/get-all';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { usePermissions } from '@/hooks/auth/use-permissions';
import { useRoles } from '@/features/roles/hooks/use-roles';

import { useCreateHrUser, useUpdateHrUser } from '../hooks/use-hr-users';
import type { HrProfile, HrUser, HrUserForm } from '../types';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** User to edit; leave out to create one. */
  user?: HrUser;
  /** Starting values for a new user (from the Add buttons of drivers, assistants, employees). */
  preset?: { profile?: HrProfile; branchId?: number };
};

const EMPTY: HrUserForm = {
  profile: 'NONE',
  licenseNumber: '',
  licenseExpiryDate: '',
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  roleId: undefined,
  branchId: undefined,
  status: 'AVAILABLE',
};

const PASSWORD_MIN = 8;

export function UserDialog({ open, onOpenChange, user, preset }: Props) {
  const t = useTranslations('hr.users');
  const { can } = usePermissions();
  const roles = useRoles(open);
  const { branches } = useGetAllBranches({ page: 1, pageSize: 200 } as never);
  const [form, setForm] = useState<HrUserForm>(EMPTY);

  useEffect(() => {
    if (!open) return;
    setForm(
      user
        ? {
            firstName: user.firstName ?? '',
            lastName: user.lastName ?? '',
            email: user.email ?? '',
            password: '',
            roleId: user.roleId ?? undefined,
            branchId: user.branchId ?? undefined,
            status: user.status === 'UNAVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE',
            profile: 'NONE',
            licenseNumber: '',
            licenseExpiryDate: '',
          }
        : { ...EMPTY, profile: preset?.profile ?? 'NONE', branchId: preset?.branchId },
    );
  }, [open, user, preset]);

  const done = () => {
    toast.success(t('saved'));
    onOpenChange(false);
  };
  const create = useCreateHrUser({ onSuccess: done });
  const update = useUpdateHrUser({ onSuccess: done });
  const isPending = create.isPending || update.isPending;

  const set = <K extends keyof HrUserForm>(key: K, value: HrUserForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  // Picking a role needs the matching HR permission; the API checks it too.
  const canPickRole = can('hr', user ? 'edit' : 'create');
  const needsLogin = form.profile === 'NONE' || form.profile === 'EMPLOYEE';
  const passwordOk = user
    ? form.password === '' || form.password.length >= PASSWORD_MIN
    : needsLogin
      ? form.password.length >= PASSWORD_MIN
      : form.password === '' || form.password.length >= PASSWORD_MIN;
  const valid =
    form.firstName.trim() !== '' &&
    (needsLogin ? form.email.trim() !== '' : true) &&
    passwordOk &&
    (user !== undefined || form.profile !== 'NONE' || form.roleId !== undefined) &&
    (form.profile !== 'DRIVER' ||
      (form.licenseNumber.trim() !== '' && form.licenseExpiryDate !== ''));

  const save = () => {
    const payload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      ...(form.email.trim() ? { email: form.email.trim() } : {}),
      status: form.status,
      activated: form.status === 'AVAILABLE',
      ...(form.password ? { password: form.password } : {}),
      ...(!user && form.profile !== 'NONE'
        ? {
            profile: form.profile,
            ...(form.profile === 'DRIVER'
              ? {
                  licenseNumber: form.licenseNumber.trim(),
                  licenseExpiryDate: form.licenseExpiryDate,
                }
              : {}),
          }
        : {}),
      ...(form.roleId !== undefined ? { roleId: form.roleId } : {}),
      // Toggle off clears the branch on edit; on create it is simply left out.
      ...(form.branchId !== undefined
        ? { branchId: form.branchId }
        : user
          ? { branchId: null }
          : {}),
    };
    if (user) update.mutate({ id: user.id, data: payload });
    else create.mutate(payload);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{user ? t('editTitle') : t('createTitle')}</DialogTitle>
          <DialogDescription>{t('hint')}</DialogDescription>
        </DialogHeader>

        {!user && (
          <div className="grid gap-2">
            <Label>{t('profile')}</Label>
            <Select value={form.profile} onValueChange={(v) => set('profile', v as HrProfile)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(['NONE', 'EMPLOYEE', 'DRIVER', 'DRIVER_ASSISTANT'] as const).map((p) => (
                  <SelectItem key={p} value={p}>
                    {t(`profiles.${p}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="hr-first-name">{t('firstName')}</Label>
            <Input
              id="hr-first-name"
              value={form.firstName}
              onChange={(e) => set('firstName', e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="hr-last-name">{t('lastName')}</Label>
            <Input
              id="hr-last-name"
              value={form.lastName}
              onChange={(e) => set('lastName', e.target.value)}
            />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="hr-email">{t('email')}</Label>
            <Input
              id="hr-email"
              type="email"
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
            />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="hr-password">{user ? t('newPassword') : t('password')}</Label>
            <Input
              id="hr-password"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => set('password', e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              {user ? t('passwordKeep') : t('passwordRule', { min: PASSWORD_MIN })}
            </p>
          </div>

          <div className="grid gap-2">
            <Label>{t('role')}</Label>
            <Select
              disabled={!canPickRole}
              value={form.roleId ? String(form.roleId) : ''}
              onValueChange={(v) => set('roleId', Number(v))}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t('rolePlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {(roles.data ?? []).map((r) => (
                  <SelectItem key={r.id} value={String(r.id)}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>{t('status')}</Label>
            <Select
              value={form.status}
              onValueChange={(v) => set('status', v as HrUserForm['status'])}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="AVAILABLE">{t('statuses.AVAILABLE')}</SelectItem>
                <SelectItem value="UNAVAILABLE">{t('statuses.UNAVAILABLE')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {!user && form.profile === 'DRIVER' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="hr-license">{t('licenseNumber')}</Label>
              <Input
                id="hr-license"
                value={form.licenseNumber}
                onChange={(e) => set('licenseNumber', e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="hr-license-exp">{t('licenseExpiry')}</Label>
              <Input
                id="hr-license-exp"
                type="date"
                value={form.licenseExpiryDate}
                onChange={(e) => set('licenseExpiryDate', e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="grid gap-3 rounded-lg border p-3">
          <div className="flex items-center justify-between">
            <Label htmlFor="hr-branch-toggle">{t('inBranch')}</Label>
            <Switch
              id="hr-branch-toggle"
              checked={form.branchId !== undefined}
              onCheckedChange={(on) =>
                set('branchId', on && branches[0] ? Number(branches[0].id) : undefined)
              }
            />
          </div>
          {form.branchId !== undefined && (
            <Select value={String(form.branchId)} onValueChange={(v) => set('branchId', Number(v))}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder={t('branchPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={String(b.id)}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <p className="text-xs text-muted-foreground">{t('branchHint')}</p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('cancel')}
          </Button>
          <Button onClick={save} disabled={!valid || isPending} loading={isPending}>
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
