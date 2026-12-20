'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'react-toastify';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { PERMISSION_ACTIONS } from '@/lib/permissions';

import { useCreateRole, usePermissionCatalog, useUpdateRole } from '../hooks/use-roles';
import type { Role } from '../types';
import {
  isModuleFull,
  moduleLabel,
  toggleModule,
  togglePermission,
} from '../utils/permission-grid';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Role to edit; leave out to create one. */
  role?: Role;
};

const ADMIN_ROLE = 'ADMIN';

export function RoleDialog({ open, onOpenChange, role }: Props) {
  const t = useTranslations('roles');
  const locale = useLocale();
  const catalog = usePermissionCatalog();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (!open) {return;}
    setName(role?.name ?? '');
    setDescription(role?.description ?? '');
    setSelected(role?.permissions ?? []);
  }, [open, role]);

  const done = () => {
    toast.success(t('saved'));
    onOpenChange(false);
  };
  const create = useCreateRole({ onSuccess: done });
  const update = useUpdateRole({ onSuccess: done });
  const isPending = create.isPending || update.isPending;

  // ADMIN always has every permission and cannot be edited.
  const readOnly = role?.name === ADMIN_ROLE;
  const nameLocked = !!role?.isSystem;
  const canSave = name.trim().length > 0 && !readOnly && !isPending;

  const save = () => {
    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
      permissions: selected,
    };
    if (role) {update.mutate({ id: role.id, data: payload });}
    else {create.mutate(payload);}
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{role ? t('editTitle') : t('createTitle')}</DialogTitle>
          <DialogDescription>{readOnly ? t('adminLocked') : t('gridHint')}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="role-name">{t('name')}</Label>
            <Input
              id="role-name"
              value={name}
              disabled={nameLocked}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="role-description">{t('description')}</Label>
            <Input
              id="role-description"
              value={description}
              disabled={readOnly}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="p-2 text-start font-medium">{t('module')}</th>
                {PERMISSION_ACTIONS.map((action) => (
                  <th key={action} className="p-2 text-center font-medium">
                    {t(`actions.${action}`)}
                  </th>
                ))}
                <th className="p-2 text-center font-medium">{t('all')}</th>
              </tr>
            </thead>
            <tbody>
              {(catalog.data ?? []).map((info) => (
                <tr key={info.module} className="border-t">
                  <td className="p-2">{moduleLabel(info, locale)}</td>
                  {PERMISSION_ACTIONS.map((action) => (
                    <td key={action} className="p-2 text-center">
                      <Checkbox
                        aria-label={`${moduleLabel(info, locale)} ${t(`actions.${action}`)}`}
                        disabled={readOnly}
                        checked={readOnly || selected.includes(`${info.module}:${action}`)}
                        onCheckedChange={(checked) =>
                          setSelected((prev) =>
                            togglePermission(prev, info.module, action, checked === true),
                          )
                        }
                      />
                    </td>
                  ))}
                  <td className="p-2 text-center">
                    <Checkbox
                      aria-label={`${moduleLabel(info, locale)} ${t('all')}`}
                      disabled={readOnly}
                      checked={readOnly || isModuleFull(selected, info.module)}
                      onCheckedChange={(checked) =>
                        setSelected((prev) => toggleModule(prev, info.module, checked === true))
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('cancel')}
          </Button>
          <Button onClick={save} disabled={!canSave} loading={isPending}>
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
