import React from 'react';
import type { Language, SaasSettings } from '../../types';

/**
 * EL GOLEA CLOUD — Tenant Brand Mark (Phase 8F)
 * --------------------------------------------------------------------------
 * Every customer business (مدرسة النجاح، محل أمين للهواتف...) carries its OWN
 * identity: uploaded logo when set, otherwise a monogram tile in the
 * tenant's brand color (or the platform navy/gold default). Used in the
 * sidebar, printed invoices (thermal/A4) and official school sheets, so a
 * customer always sees HIS name/logo — powered by EL GOLEA as a small badge.
 */
export function tenantDisplayName(settings: SaasSettings, lang: Language): string {
  if (lang === 'ar') return settings.brandNameAr || 'EL GOLEA';
  if (lang === 'fr') return settings.brandNameFr || settings.brandNameEn || 'EL GOLEA';
  return settings.brandNameEn || settings.brandNameAr || 'EL GOLEA';
}

interface TenantBrandMarkProps {
  settings: SaasSettings;
  lang: Language;
  size?: number;
}

export const TenantBrandMark: React.FC<TenantBrandMarkProps> = ({ settings, lang, size = 40 }) => {
  if (settings.logoDataUrl) {
    return (
      <img
        src={settings.logoDataUrl}
        alt={tenantDisplayName(settings, lang)}
        style={{ width: size, height: size, objectFit: 'contain' }}
        className="rounded-lg shrink-0 bg-white/90 p-0.5"
      />
    );
  }
  const name = tenantDisplayName(settings, lang);
  const initial = (name.trim()[0] || 'E').toUpperCase();
  const bg = settings.primaryColorHex && /^#[0-9a-fA-F]{6}$/.test(settings.primaryColorHex)
    ? settings.primaryColorHex
    : 'linear-gradient(135deg,#0f172a,#334155)';
  return (
    <div
      className="rounded-lg shrink-0 flex items-center justify-center font-black text-white shadow"
      style={{ width: size, height: size, background: bg, fontSize: Math.max(12, Math.round(size * 0.45)) }}
      aria-label={name}
      title={name}
    >
      {initial}
    </div>
  );
};
