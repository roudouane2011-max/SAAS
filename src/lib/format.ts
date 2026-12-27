import type { ClientTier, Currency, Language, VipTheme } from '../types';

const RATES: Record<Currency, number> = {
  USD: 1,
  DZD: 138,
  EUR: 0.92,
};

export function formatDzd(amountDzd: number, lang: Language): string {
  const localeTag = lang === 'ar' ? 'ar-DZ' : lang === 'fr' ? 'fr-DZ' : 'en-US';
  const formatted = new Intl.NumberFormat(localeTag, { maximumFractionDigits: 0 }).format(Number(amountDzd || 0));
  if (lang === 'ar') return `${formatted} دج`;
  if (lang === 'fr') return `${formatted} DA`;
  return `DZD ${formatted}`;
}

/** DZD-first display (owner decision 2026-12-27): a dinar-entered amount
 * shows in DZD; a legacy USD amount shows as USD labelled legacy — it is
 * NEVER converted at an invented rate (the old 135/138 multipliers). */
export function formatDzdFirst(dzd: number | undefined | null, usd: number | undefined | null, lang: Language): string {
  if (dzd !== undefined && dzd !== null && Number(dzd) > 0) return formatDzd(Number(dzd), lang);
  const v = Number(usd || 0);
  const formatted = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(v);
  return lang === 'ar' ? `$${formatted} (قديم)` : `$${formatted} (legacy)`;
}
export const isDzdRecord = (dzd: number | undefined | null): boolean => Number(dzd || 0) > 0;

export function formatNumber(value: number, lang: Language = 'ar'): string {
  const localeTag = lang === 'ar' ? 'ar-DZ' : lang === 'fr' ? 'fr-DZ' : 'en-US';
  return new Intl.NumberFormat(localeTag, { maximumFractionDigits: 2 }).format(Number(value || 0));
}

export function convertUsd(amountUsd: number, currency: Currency): number {
  return Math.round(amountUsd * RATES[currency]);
}

export function formatMoney(amountUsd: number, currency: Currency, lang: Language): string {
  const value = convertUsd(amountUsd, currency);
  const localeTag = lang === 'ar' ? 'ar-DZ' : lang === 'fr' ? 'fr-DZ' : 'en-US';
  const formatted = new Intl.NumberFormat(localeTag, {
    maximumFractionDigits: 0,
  }).format(value);

  if (currency === 'DZD') {
    if (lang === 'ar') return `${formatted} دج`;
    if (lang === 'fr') return `${formatted} DA`;
    return `DZD ${formatted}`;
  }
  if (currency === 'EUR') {
    return lang === 'fr' ? `${formatted} €` : `€${formatted}`;
  }
  return `$${formatted}`;
}

export function formatCompactMoney(amountUsd: number, currency: Currency, lang: Language): string {
  const value = convertUsd(amountUsd, currency);
  if (value >= 1_000_000) {
    const m = (value / 1_000_000).toFixed(2);
    return currency === 'DZD' ? `${m}M دج` : `${currency === 'EUR' ? '€' : '$'}${m}M`;
  }
  if (value >= 10_000) {
    const k = (value / 1_000).toFixed(1);
    return currency === 'DZD' ? `${k}K دج` : `${currency === 'EUR' ? '€' : '$'}${k}K`;
  }
  return formatMoney(amountUsd, currency, lang);
}

export function getTierMeta(tier: ClientTier, lang: Language) {
  const map: Record<ClientTier, { label: string; badgeClass: string; dotClass: string }> = {
    DIAMOND: {
      label: lang === 'ar' ? 'الماسي' : lang === 'fr' ? 'Diamant' : 'Diamond',
      badgeClass: 'theme-diamond-badge',
      dotClass: 'bg-amber-400',
    },
    PLATINUM: {
      label: lang === 'ar' ? 'البلاتيني' : lang === 'fr' ? 'Platine' : 'Platinum',
      badgeClass: 'theme-platinum-badge',
      dotClass: 'bg-slate-300',
    },
    GOLD: {
      label: lang === 'ar' ? 'الذهبي' : lang === 'fr' ? 'Or' : 'Gold',
      badgeClass: 'theme-gold-badge',
      dotClass: 'bg-yellow-400',
    },
    PRO: {
      label: lang === 'ar' ? 'الاحتراف Pro' : lang === 'fr' ? 'Pro' : 'Pro',
      badgeClass: 'theme-pro-badge',
      dotClass: 'bg-emerald-400',
    },
  };
  return map[tier];
}

export const VIP_THEMES: {
  id: VipTheme;
  nameAr: string;
  nameFr: string;
  nameEn: string;
  swatch: string;
  descAr: string;
  descEn: string;
}[] = [
  {
    id: 'gold',
    nameAr: 'الذهب الملكي',
    nameFr: 'Or Royal',
    nameEn: 'Royal Obsidian Gold',
    swatch: 'linear-gradient(135deg, #F5D77F, #B38720)',
    descAr: 'فخامة سوداء داكنة مع لمسات الذهب الملكي',
    descEn: 'Deep obsidian luxury accented with brushed champagne gold',
  },
  {
    id: 'emerald',
    nameAr: 'الزمرد الإمبراطوري',
    nameFr: 'Émeraude',
    nameEn: 'Imperial Emerald',
    swatch: 'linear-gradient(135deg, #6EE7B7, #047857)',
    descAr: 'أخضر زمردي ليلي ممزوج بلمسات ذهبية راقية',
    descEn: 'Nocturnal emerald obsidian blended with refined gold trim',
  },
  {
    id: 'sapphire',
    nameAr: 'الياقوت التنفيذي',
    nameFr: 'Saphir Exécutif',
    nameEn: 'Executive Sapphire',
    swatch: 'linear-gradient(135deg, #93C5FD, #1D4ED8)',
    descAr: 'أزرق ملكي ليلي مع بريق البلاتين التنفيذي',
    descEn: 'Midnight royal sapphire with executive platinum highlights',
  },
  {
    id: 'ivory',
    nameAr: 'الرخام الأبيض والذهب',
    nameFr: 'Ivoire & Or',
    nameEn: 'Luxury Ivory & Gold',
    swatch: 'linear-gradient(135deg, #FFFFFF, #D4AF37)',
    descAr: 'أناقة كلاسيكية مشرقة بطابع تنفيذي فاخر',
    descEn: 'Timeless executive ivory marble with champagne gold details',
  },
];
