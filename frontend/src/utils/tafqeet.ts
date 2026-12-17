/* eslint-disable no-magic-numbers -- number-to-words tables and Arabic agreement rules */
/** Writes an amount in Egyptian pounds as Arabic words. */

const UNITS = [
  '',
  'واحد',
  'اثنان',
  'ثلاثة',
  'أربعة',
  'خمسة',
  'ستة',
  'سبعة',
  'ثمانية',
  'تسعة',
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];
const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUNDREDS = [
  '',
  'مائة',
  'مائتان',
  'ثلاثمائة',
  'أربعمائة',
  'خمسمائة',
  'ستمائة',
  'سبعمائة',
  'ثمانمائة',
  'تسعمائة',
];
const SCALES = [
  { value: 1_000_000_000, one: 'مليار', two: 'ملياران', twoOf: 'مليارا', many: 'مليارات' },
  { value: 1_000_000, one: 'مليون', two: 'مليونان', twoOf: 'مليونا', many: 'ملايين' },
  { value: 1_000, one: 'ألف', two: 'ألفان', twoOf: 'ألفا', many: 'آلاف' },
];

function belowThousand(n: number): string {
  const rest = n % 100;
  const parts = [HUNDREDS[Math.floor(n / 100)]];
  if (rest < 20) parts.push(UNITS[rest]);
  else parts.push([UNITS[rest % 10], TENS[Math.floor(rest / 10)]].filter(Boolean).join(' و'));
  return parts.filter(Boolean).join(' و');
}

function integerWords(n: number): string {
  const parts: string[] = [];
  let rest = n;
  for (const scale of SCALES) {
    const group = Math.floor(rest / scale.value);
    rest %= scale.value;
    if (!group) continue;
    if (group === 1) parts.push(scale.one);
    // "ألفا جنيه" when the currency follows directly, "ألفان و..." otherwise.
    else if (group === 2) parts.push(rest ? scale.two : scale.twoOf);
    else {
      const counted = group % 100 >= 3 && group % 100 <= 10 ? scale.many : scale.one;
      const words = group === 200 ? 'مائتا' : belowThousand(group);
      parts.push(`${words} ${counted}`);
    }
  }
  if (rest) parts.push(belowThousand(rest));
  return parts.join(' و');
}

function pounds(n: number): string {
  if (n === 1) return 'جنيه مصري واحد';
  if (n === 2) return 'جنيهان مصريان';
  const last = n % 100;
  return `${integerWords(n)} ${last >= 3 && last <= 10 ? 'جنيهات مصرية' : 'جنيه مصري'}`;
}

function piasters(n: number): string {
  if (n === 1) return 'قرش واحد';
  if (n === 2) return 'قرشان';
  return `${belowThousand(n)} ${n <= 10 ? 'قروش' : 'قرشًا'}`;
}

/** Empty for zero, negative, non-numeric or too large values. */
export function amountInWords(value: number): string {
  const total = Math.round(value * 100);
  if (!Number.isFinite(total) || total <= 0 || total >= 1_000_000_000_000) return '';
  const whole = Math.floor(total / 100);
  const fraction = total % 100;
  const parts = [whole ? pounds(whole) : '', fraction ? piasters(fraction) : ''];
  return `فقط ${parts.filter(Boolean).join(' و')} لا غير`;
}
