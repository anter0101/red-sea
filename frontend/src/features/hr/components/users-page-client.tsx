'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useTranslations } from 'next-intl';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';

import { Can } from '@/components/common/can';
import TablePagination from '@/components/common/table-pagination';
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
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useGetAllBranches } from '@/features/branches/api/get-all';
import { useRoles } from '@/features/roles/hooks/use-roles';
import { usePermissions } from '@/hooks/auth/use-permissions';
import { usePaginationParams } from '@/hooks/use-pagination-params';

import { useDeleteHrUser, useHrUsers } from '../hooks/use-hr-users';
import type { HrUser } from '../types';

import { UserDialog } from './user-dialog';

export function UsersPageClient() {
  const t = useTranslations('hr.users');
  const { data: session } = useSession();
  const { can } = usePermissions();
  const params = usePaginationParams();
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const { users, totalCount, isPending } = useHrUsers({ ...params, search: search || undefined });
  const roles = useRoles(can('hr', 'view'));
  const { branches } = useGetAllBranches({ page: 1, pageSize: 200 } as never);

  const searchParams = useSearchParams();
  const preset = useMemo(() => {
    const kind = searchParams.get('create');
    const profile = (
      { employee: 'EMPLOYEE', driver: 'DRIVER', assistant: 'DRIVER_ASSISTANT' } as const
    )[kind as 'employee' | 'driver' | 'assistant'];
    const branch = Number(searchParams.get('branch'));
    return profile ? { profile, branchId: branch > 0 ? branch : undefined } : undefined;
  }, [searchParams]);

  const [editing, setEditing] = useState<HrUser | undefined>();
  const [dialogOpen, setDialogOpen] = useState(false);
  // Arriving from an Add button of drivers / assistants / employees opens the form ready.
  useEffect(() => {
    if (preset && can('hr', 'create')) {
      setEditing(undefined);
      setDialogOpen(true);
    }
  }, [preset, can]);
  const [deleting, setDeleting] = useState<HrUser | undefined>();

  const remove = useDeleteHrUser({
    onSuccess: () => {
      toast.success(t('deleted'));
      setDeleting(undefined);
    },
  });

  const roleName = (user: HrUser) =>
    roles.data?.find((r) => r.id === user.roleId)?.name ?? user.role ?? '';
  const fullName = (user: HrUser) =>
    [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username || '';
  const myId = Number(session?.user?.id);

  return (
    <div className="container mx-auto max-w-6xl p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{t('title')}</h1>
        <div className="flex gap-2">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(searchText.trim());
            }}
          >
            <Input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t('search')}
              className="w-56"
            />
            <Button type="submit" variant="outline">
              {t('searchButton')}
            </Button>
          </form>
          <Can module="hr" action="create">
            <Button
              onClick={() => {
                setEditing(undefined);
                setDialogOpen(true);
              }}
            >
              <Plus /> {t('add')}
            </Button>
          </Can>
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('name')}</TableHead>
            <TableHead>{t('email')}</TableHead>
            <TableHead>{t('role')}</TableHead>
            <TableHead>{t('branch')}</TableHead>
            <TableHead>{t('status')}</TableHead>
            <TableHead className="w-24" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell className="font-medium">
                <Link href={`/hr/users/${user.id}`} className="hover:underline">
                  {fullName(user)}
                </Link>
              </TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>
                <Badge variant="secondary">{roleName(user)}</Badge>
              </TableCell>
              <TableCell>
                {branches.find((b) => Number(b.id) === user.branchId)?.name ?? '—'}
              </TableCell>
              <TableCell>
                {user.status === 'UNAVAILABLE'
                  ? t('statuses.UNAVAILABLE')
                  : t('statuses.AVAILABLE')}
              </TableCell>
              <TableCell>
                <div className="flex gap-1">
                  <Can module="hr" action="edit">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t('edit')}
                      onClick={() => {
                        setEditing(user);
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil />
                    </Button>
                  </Can>
                  {user.id !== myId && (
                    <Can module="hr" action="delete">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('delete')}
                        onClick={() => setDeleting(user)}
                      >
                        <Trash2 />
                      </Button>
                    </Can>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
          {!isPending && users.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                {t('empty')}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <TablePagination totalCount={totalCount} />

      <UserDialog open={dialogOpen} onOpenChange={setDialogOpen} user={editing} preset={preset} />

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('deleteTitle', { name: deleting ? fullName(deleting) : '' })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t('deleteDescription')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleting && remove.mutate(String(deleting.id))}>
              {t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
