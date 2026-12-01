'use client';

import { useFormatter, useNow, useTranslations } from 'next-intl';
import { History } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DraftBannerProps {
  /** When the restored draft was last saved; nothing is shown while it is null. */
  restoredAt: number | null;
  onStartOver: () => void;
  className?: string;
}

export function DraftBanner({ restoredAt, onStartOver, className }: DraftBannerProps) {
  const t = useTranslations('common.draft');
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });

  if (restoredAt === null) {
    return null;
  }

  return (
    <div
      role="status"
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/30 bg-primary/5 px-4 py-2 text-sm',
        className,
      )}
    >
      <span className="flex items-center gap-2 text-foreground">
        <History className="size-4 text-primary" aria-hidden="true" />
        {t('restored', { time: format.relativeTime(restoredAt, now) })}
      </span>
      <Button type="button" variant="ghost" size="sm" onClick={onStartOver}>
        {t('start-over')}
      </Button>
    </div>
  );
}
