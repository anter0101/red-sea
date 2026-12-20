'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useGetAllClients } from '@/features/clients/api/get-all';
import { formatMoney } from '@/features/invoices/components/money';

import { useUnpaidInvoices } from '../api';
import { CollectInvoicesDialog } from './collect-invoices-dialog';
import { Field } from './fields';

type Props = { onClose: () => void };

/**
 * Receive a check from the system: pick the client, tick their unpaid invoices, then fill in the
 * check. The receipt voucher and the check are created together.
 */
export function ReceiveFromInvoicesDialog({ onClose }: Props) {
  const t = useTranslations('treasury');
  const [clientId, setClientId] = useState<number | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [filling, setFilling] = useState(false);
  const { clients, isGetClientsPending } = useGetAllClients({ page: 1, pageSize: 100 });
  const { invoices, isPending } = useUnpaidInvoices(clientId);
  const chosen = invoices.filter((row) => picked.includes(row.id));

  if (filling && chosen.length) {
    return (
      <CollectInvoicesDialog
        invoices={chosen}
        fixedMethod="CHECK"
        onClose={() => setFilling(false)}
        onCollected={onClose}
      />
    );
  }

  const toggle = (id: number, checked: boolean) =>
    setPicked((current) => (checked ? [...current, id] : current.filter((value) => value !== id)));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('receiveFromInvoices')}</DialogTitle>
          <DialogDescription>{t('receiveFromInvoicesHint')}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <Field label={t('client')} htmlFor="receiveClient">
            <Select
              value={clientId ? String(clientId) : ''}
              disabled={isGetClientsPending}
              onValueChange={(value) => {
                setClientId(Number(value));
                setPicked([]);
              }}
            >
              <SelectTrigger id="receiveClient" className="w-full">
                <SelectValue placeholder={t('chooseClient')} />
              </SelectTrigger>
              <SelectContent>
                {clients.map((client) => (
                  <SelectItem key={client.id} value={String(client.id)}>
                    {client.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {clientId ? (
            <ul className="divide-y rounded-md border text-sm">
              {isPending ? <li className="px-3 py-2">{t('loading')}</li> : null}
              {!isPending && !invoices.length ? (
                <li className="px-3 py-2">{t('noUnpaidInvoices')}</li>
              ) : null}
              {invoices.map((row) => (
                <li key={row.id} className="flex items-center gap-3 px-3 py-1.5">
                  <Checkbox
                    aria-label={row.code}
                    checked={picked.includes(row.id)}
                    onCheckedChange={(checked) => toggle(row.id, checked === true)}
                  />
                  <span className="flex-1">{row.code}</span>
                  <span dir="ltr">{formatMoney(row.netAmount)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="button" disabled={!chosen.length} onClick={() => setFilling(true)}>
            {t('next')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
