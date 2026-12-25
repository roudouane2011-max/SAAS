/**
 * Algerian Arabic Amount-in-Words (التفقيط العربي) — EL GOLEA DEV Heritage (inspired by PhonePro)
 * Converts numeric amounts up to 999,999,999 into clear, natural Arabic words
 * for official Algerian A4 & 80mm commercial invoices and receipts.
 */
const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
const TEENS = [
  'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر',
  'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر',
];
const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

function threeDigits(n: number): string {
  let s = '';
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h > 0) s += HUNDREDS[h];
  if (rest > 0) {
    if (s.length > 0) s += ' و';
    if (rest < 10) s += ONES[rest];
    else if (rest < 20) s += TEENS[rest - 10];
    else {
      const u = rest % 10;
      const t = Math.floor(rest / 10);
      if (u > 0) s += ONES[u] + ' و';
      s += TENS[t];
    }
  }
  return s;
}

function groupWords(val: number, one: string, two: string, few: string, many: string): string {
  if (val === 1) return one;
  if (val === 2) return two;
  if (val >= 3 && val <= 10) return `${threeDigits(val)} ${few}`;
  return `${threeDigits(val)} ${many}`;
}

export function numberToArabicWords(amount: number): string {
  const safe = Math.max(0, Math.floor(Math.abs(Number(amount) || 0)));
  if (safe === 0) return 'صفر';
  let remaining = safe;
  const billions = Math.floor(remaining / 1_000_000_000);
  remaining %= 1_000_000_000;
  const millions = Math.floor(remaining / 1_000_000);
  remaining %= 1_000_000;
  const thousands = Math.floor(remaining / 1_000);
  const ones = remaining % 1_000;

  const parts: string[] = [];
  if (billions > 0) parts.push(groupWords(billions, 'مليار', 'ملياران', 'مليارات', 'مليار'));
  if (millions > 0) parts.push(groupWords(millions, 'مليون', 'مليونان', 'ملايين', 'مليون'));
  if (thousands > 0) parts.push(groupWords(thousands, 'ألف', 'ألفان', 'آلاف', 'ألف'));
  if (ones > 0) parts.push(threeDigits(ones));
  return parts.join(' و');
}

export function formatArabicTafqeet(amount: number, currency: 'DZD' | 'USD' | 'EUR' = 'DZD'): string {
  const num = Math.max(0, Number(amount) || 0);
  const whole = Math.floor(num);
  const cents = Math.round((num - whole) * 100);
  const unit =
    currency === 'DZD'
      ? 'ديناراً جزائرياً'
      : currency === 'EUR'
        ? 'يورو'
        : 'دولاراً أمريكياً';
  const subUnit = currency === 'DZD' ? 'سنتيم' : currency === 'EUR' ? 'سنت' : 'سنت';
  let out = `فقط ${numberToArabicWords(whole)} ${unit}`;
  if (cents > 0) out += ` و${numberToArabicWords(cents)} ${subUnit}`;
  return `${out} لا غير.`;
}
