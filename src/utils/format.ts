const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export function toBnDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatBDT(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const absFormatted = Math.abs(safe).toLocaleString('en-IN');
  const sign = safe < 0 ? '-' : '';
  return `${sign}${toBnDigits(absFormatted)}৳`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayISO(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatBnDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return toBnDigits(isoDate || '');
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const monthName = BN_MONTHS[(m ?? 1) - 1] ?? '';
  return `${toBnDigits(d)} ${monthName} ${toBnDigits(y)}`;
}

export function formatBnTime(isoTimestamp: string): string {
  try {
    const dt = new Date(isoTimestamp);
    const hours = dt.getHours();
    const mins = String(dt.getMinutes()).padStart(2, '0');
    const period = hours >= 12 ? 'অপরাহ্ন' : 'পূর্বাহ্ন';
    const h12 = hours % 12 === 0 ? 12 : hours % 12;
    return `${toBnDigits(h12)}:${toBnDigits(mins)} ${period}`;
  } catch {
    return '';
  }
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
