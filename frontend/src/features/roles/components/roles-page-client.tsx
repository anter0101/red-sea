'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';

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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import { useDeleteRole, useRoles } from '../hooks/use-roles';
import type { Role } from '../types';

import { RoleDialog } from './role-dialog';

export function RolesPageClient() {
  const t = useTranslations('roles');
  const roles = useRoles();
  const [editing, setEditing] = useState<Role | undefined>();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState<Role | undefined>();

  const remove = useDeleteRole({
    onSuccess: () => {
      toast.success(t('deleted'));
      setDeleting(undefined);
    },
  });

  const openCreate = () => {
    setEditing(undefined);
    setDialogOpen(true);
  };
  const openEdit = (role: Role) => {
    setEditing(role);
    setDialogOpen(true);
  };

  return (
    <div className="container mx-auto max-w-5xl p-4">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">{t('title')}</h1>
        <Button onClick={openCreate}>
          <Plus /> {t('add')}
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('name')}</TableHead>
            <TableHead>{t('description')}</TableHead>
            <TableHead>{t('users')}</TableHead>
            <TableHead>{t('permissionsCount')}</TableHead>
            <TableHead className="w-24" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {(roles.data ?? []).map((role) => (
            <TableRow key={role.id}>
              <TableCell className="font-medium">
                {role.name} {role.isSystem && <Badge variant="secondary">{t('system')}</Badge>}
              </TableCell>
              <TableCell>{role.description}</TableCell>
              <TableCell>{role.userCount}</TableCell>
              <TableCell>{role.permissions.length}</TableCell>
              <TableCell>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('edit')}
                    onClick={() => openEdit(role)}
                  >
                    <Pencil />
                  </Button>
                  {!role.isSystem && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t('delete')}
                      onClick={() => setDeleting(role)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <RoleDialog open={dialogOpen} onOpenChange={setDialogOpen} role={editing} />

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteTitle', { name: deleting?.name ?? '' })}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && deleting.userCount > 0
                ? t('deleteHasUsers', { count: deleting.userCount })
                : t('deleteDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={!deleting || deleting.userCount > 0}
              onClick={() => deleting && remove.mutate(String(deleting.id))}
            >
              {t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
