'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

import { usePermissions } from '@/hooks/auth/use-permissions';
import { writeModulesForPath } from '@/lib/permissions';

import { Button } from '../ui/button';

type EntityHeaderProps = {
  name: string;
  onDelete?: () => void;
};

export default function EntityHeader({ name, onDelete }: EntityHeaderProps) {
  // The delete button follows the page's module `delete` permission.
  const pathname = usePathname();
  const { can } = usePermissions();
  const modules = writeModulesForPath(pathname);
  const canDelete = !modules || can(modules, 'delete');

  return (
    <section className="flex items-center justify-between">
      <h1 className="titleStyle">{name}</h1>
      <div className="flex items-center gap-2">
        {onDelete && canDelete && (
          <Button className="bg-destructive hover:bg-destructive/80" onClick={onDelete}>
            مسح الحساب
          </Button>
        )}
      </div>
    </section>
  );
}
