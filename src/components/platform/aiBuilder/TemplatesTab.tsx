// Wave 13A — TemplatesTab section of AiBuilderStudioView, extracted verbatim (ADR-047).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Plus } from 'lucide-react';
import type {
  AppState,
  CommerceVerticalId,
  Language,
} from '../../../types';
import { t } from '../../../lib/i18n';
import type { COMMERCE_VERTICALS } from '../../../lib/commerceVerticals';

type VerticalEntry = (typeof COMMERCE_VERTICALS)[number];

interface TemplatesTabProps {
  lang: Language;
  busy: boolean;
  canManageOrg: boolean;
  filteredVerticals: VerticalEntry[];
  verticalSearch: string;
  setVerticalSearch: Dispatch<SetStateAction<string>>;
  settings: AppState['settings'];
  onOpenShopVertical: (verticalId: CommerceVerticalId, customModal?: boolean) => void;
  handleApplyVerticalBundle: (verticalId: CommerceVerticalId) => void | Promise<void>;
}

export function TemplatesTab({ lang, busy, canManageOrg, filteredVerticals, verticalSearch, setVerticalSearch, settings, onOpenShopVertical, handleApplyVerticalBundle }: TemplatesTabProps) {
  return (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-base font-black">
                {t(lang, 'مكتبة 14 قالب قطاعي ذكي جاهزة للتطبيق بضغطة زر', '14 Smart Vertical Templates — 1-Click Full Bundle', '14 Modèles Sectoriels Intelligents')}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {t(
                  lang,
                  'تطبيق أي قالب يضبط قطاع المحل + الحقول المخصصة + الأصناف الأولية + تقرير مخصص + قاعدة سير عمل آلي تلقائياً.',
                  'Applying any bundle configures shop vertical + custom fields + starter SKUs + custom report + auto workflow in 1 click.'
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={verticalSearch}
                onChange={(e) => setVerticalSearch(e.target.value)}
                placeholder={t(lang, 'ابحث عن قطاع...', 'Search vertical...', 'Chercher secteur...')}
                className="px-3 py-2 rounded-xl border text-xs bg-transparent w-52"
                style={{ borderColor: 'var(--border-strong)' }}
              />
              <button
                type="button"
                onClick={() => onOpenShopVertical('custom_shop', true)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t(lang, 'نشاط مخصص (اسم حر)', 'Custom Vertical', 'Secteur libre')}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredVerticals.map((v) => {
              const isCurrent = settings.shopVertical === v.id;
              const isNewPhase4 = ['auto_parts', 'pharmacy', 'furniture_decor'].includes(v.id);
              return (
                <div
                  key={v.id}
                  className="p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: isCurrent ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-10 h-10 rounded-xl text-xl flex items-center justify-center" style={{ background: 'var(--accent-soft)' }}>
                          {v.emoji}
                        </span>
                        <div>
                          <h4 className="text-sm font-black leading-tight">
                            {lang === 'ar' ? v.labelAr : lang === 'fr' ? v.labelFr : v.labelEn}
                          </h4>
                          <div className="text-[10px] font-mono opacity-75 mt-0.5">{v.id} · {v.units.length} units</div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold theme-pro-badge">
                            {t(lang, 'القطاع الحالي ✓', 'Active ✓', 'Actif ✓')}
                          </span>
                        )}
                        {isNewPhase4 && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold theme-diamond-badge">
                            {t(lang, 'جديد v4', 'NEW v4', 'NOUVEAU v4')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-[11px] line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                      {lang === 'ar' ? v.descAr : lang === 'fr' ? v.descFr : v.descEn}
                    </div>

                    <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                        {lang === 'ar' ? v.badgeAr : lang === 'fr' ? v.badgeFr : v.badgeEn}
                      </span>
                      <span className="mx-1.5 opacity-50">·</span>
                      {t(lang, 'الوحدة:', 'Unit:', 'Unité:')} <strong>{v.defaultUnit}</strong>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {v.supportsRestaurantMode && <span className="px-2 py-0.5 rounded-md text-[10px] font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>tables_kitchen</span>}
                      {v.supportsWholesalePrice && <span className="px-2 py-0.5 rounded-md text-[10px] font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>wholesale_price</span>}
                      {v.supportsExpiryDate && <span className="px-2 py-0.5 rounded-md text-[10px] font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>expiry_batch</span>}
                      {v.supportsSerialNumber && <span className="px-2 py-0.5 rounded-md text-[10px] font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>serial_imei</span>}
                      {v.supportsFractionalQty && <span className="px-2 py-0.5 rounded-md text-[10px] font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>fractional_qty</span>}
                      {v.supportsBarcode && <span className="px-2 py-0.5 rounded-md text-[10px] font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>barcode_scan</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    {canManageOrg && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleApplyVerticalBundle(v.id)}
                        className="flex-1 py-2 px-2.5 rounded-xl text-[11px] font-extrabold vip-btn-primary disabled:opacity-50"
                      >
                        {t(lang, 'تطبيق الحزمة الذكية ✓', '1-Click Bundle ✓', 'Appliquer Pack ✓')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenShopVertical(v.id, false)}
                      className="py-2 px-3 rounded-xl text-[11px] font-bold vip-btn-secondary"
                    >
                      {t(lang, 'فتح POS', 'Open POS', 'Ouvrir POS')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
  );
}
