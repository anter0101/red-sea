'use client';

import { useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Printer } from 'lucide-react';
import { useReactToPrint } from 'react-to-print';

import { Button } from '@/components/ui/button';
import { amountInWords } from '@/utils/tafqeet';
import { formatMoney } from '@/features/invoices/components/money';

export type PrintField = [label: string, value: string | number | null];

type Props = {
  title: string;
  number: number;
  amount: number;
  fields: PrintField[];
};

/** Prints a voucher or check record. The printed paper is always Arabic. */
export function PrintDocumentButton({ title, number, amount, fields }: Props) {
  const t = useTranslations('treasury');
  const printRef = useRef<HTMLDivElement>(null);
  const print = useReactToPrint({
    contentRef: printRef,
    documentTitle: `${title} ${number}`,
    pageStyle: '@page { size: A5 landscape; margin: 10mm; }',
  });

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        title={t('print')}
        aria-label={t('print')}
        onClick={(event) => {
          event.stopPropagation();
          print();
        }}
      >
        <Printer className="h-4 w-4" />
      </Button>
      <div className="hidden">
        <div ref={printRef} dir="rtl" className="p-4 text-base text-black">
          <div className="mb-4 flex items-center justify-between border-b border-black pb-2">
            <h1 className="text-2xl font-bold">{title}</h1>
            <span className="text-lg font-bold">
              {t('number')}: {number}
            </span>
          </div>
          <table className="w-full border-collapse">
            <tbody>
              {[
                [t('amount'), formatMoney(amount)] as PrintField,
                [t('amountInWords'), amountInWords(amount)] as PrintField,
                ...fields,
              ]
                .filter(([, value]) => value !== null && value !== '')
                .map(([label, value]) => (
                  <tr key={label}>
                    <th className="w-40 border border-black p-1.5 text-start">{label}</th>
                    <td className="border border-black p-1.5">{value}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          <div className="mt-10 flex justify-between">
            <span>{t('signAccountant')}: ................</span>
            <span>{t('signRecipient')}: ................</span>
          </div>
        </div>
      </div>
    </>
  );
}
