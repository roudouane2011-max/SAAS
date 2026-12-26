import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Crown,
  Trash2,
  Headphones,
  Send,
  ShieldCheck,
  Mail,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import type { AppState, ClientTier } from '../../types';
import { formatMoney, getTierMeta } from '../../lib/format';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface ClientsViewProps {
  state: AppState;
  openAddModalInitially?: boolean;
  onCloseInitialModal?: () => void;
  onStatePatch: (patch: Partial<AppState>) => void;
  onToast: (msg: string) => void;
}

const SECTOR_LABELS: Record<string, { ar: string; en: string }> = {
  all: { ar: 'كل القطاعات', en: 'All Sectors' },
  schools: { ar: 'مدارس خاصة', en: 'Schools' },
  retail: { ar: 'محلات تجارية', en: 'Retail Stores' },
  accounting: { ar: 'محاسبين', en: 'Accountants' },
  clinics: { ar: 'عيادات', en: 'Clinics' },
  business: { ar: 'شركات ووكالات', en: 'Businesses' },
};

export const VipClientsView: React.FC<ClientsViewProps> = ({
  state,
  openAddModalInitially,
  onCloseInitialModal,
  onStatePatch,
  onToast,
}) => {
  const { settings, clients, conciergeTickets } = state;
  const lang = settings.language;
  const currency = settings.currency;

  const [search, setSearch] = useState('');
  const [sectorFilter, setSectorFilter] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<'ALL' | ClientTier>('ALL');
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    nameEn: '',
    contact: '',
    email: '',
    phone: '',
    nif: '',
    rc: '',
    countryAr: 'الجزائر — غرداية',
    countryEn: 'Algeria — Ghardaia',
    sector: 'retail',
    tier: 'DIAMOND' as ClientTier,
    mrrUsd: 250,
    creditBalanceUsd: 0,
    status: 'vip_concierge',
  });

  const [conciergeSubject, setConciergeSubject] = useState('');

  const modalOpen = showAddModal || Boolean(openAddModalInitially);
  const closeModal = () => {
    setShowAddModal(false);
    onCloseInitialModal?.();
  };

  const filtered = useMemo(() => {
    return clients.filter((c) => {
      const matchesSector = sectorFilter === 'all' || (c.sector || 'business') === sectorFilter;
      const matchesTier = tierFilter === 'ALL' || c.tier === tierFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.countryAr.toLowerCase().includes(q) ||
        c.countryEn.toLowerCase().includes(q);
      return matchesSector && matchesTier && matchesSearch;
    });
  }, [clients, sectorFilter, tierFilter, search]);

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSubmitting(true);
    try {
      const res = await api.addClient({
        ...form,
        nameEn: form.nameEn.trim() || form.name.trim(),
        contactEn: form.contact.trim() || 'VIP Director',
        mrrUsd: Number(form.mrrUsd) || 150,
      });
      onStatePatch({
        clients: res.clients,
        activity: res.activity,
        metrics: res.metrics,
      });
      setForm({
        name: '',
        nameEn: '',
        contact: '',
        email: '',
        phone: '',
        nif: '',
        rc: '',
        countryAr: 'الجزائر — غرداية',
        countryEn: 'Algeria — Ghardaia',
        sector: 'retail',
        tier: 'DIAMOND',
        mrrUsd: 250,
        creditBalanceUsd: 0,
        status: 'vip_concierge',
      });
      closeModal();
      onToast(
        t(
          lang,
          'تمت إضافة المؤسسة VIP الجديدة وتحديث الإيراد الشهري بنجاح!',
          'New VIP organization added and MRR updated live!'
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleConcierge = async (id: string, current: string) => {
    const nextStatus = current === 'vip_concierge' ? 'active' : 'vip_concierge';
    try {
      const res = await api.updateClient(id, { status: nextStatus });
      onStatePatch({ clients: res.clients, activity: res.activity, metrics: res.metrics });
      onToast(
        nextStatus === 'vip_concierge'
          ? t(lang, 'تم تفعيل كونسيرج VIP الفوري لهذه المؤسسة', 'VIP Concierge priority activated')
          : t(lang, 'تم تحديث الحالة إلى نشط', 'Account updated to Active')
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleUpgradeTier = async (id: string, currentTier: ClientTier) => {
    const order: ClientTier[] = ['PRO', 'GOLD', 'PLATINUM', 'DIAMOND'];
    const nextTier = order[Math.min(order.length - 1, order.indexOf(currentTier) + 1)];
    if (nextTier === currentTier) return;
    const priceMap: Record<ClientTier, number> = { PRO: 120, GOLD: 195, PLATINUM: 290, DIAMOND: 450 };
    try {
      const res = await api.updateClient(id, {
        tier: nextTier,
        mrrUsd: priceMap[nextTier],
        status: nextTier === 'DIAMOND' ? 'vip_concierge' : 'active',
      });
      onStatePatch({ clients: res.clients, activity: res.activity, metrics: res.metrics });
      onToast(t(lang, 'تمت ترقية باقة المؤسسة VIP بنجاح!', 'Organization upgraded to higher VIP tier!'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await api.deleteClient(id);
      onStatePatch({ clients: res.clients, activity: res.activity, metrics: res.metrics });
      onToast(t(lang, 'تم حذف المؤسسة من السجل', 'Account removed'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleConciergeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conciergeSubject.trim()) return;
    try {
      const res = await api.createConciergeTicket(conciergeSubject.trim());
      onStatePatch({ conciergeTickets: res.conciergeTickets, activity: res.activity });
      setConciergeSubject('');
      onToast(
        t(
          lang,
          `تم تسجيل طلب الكونسيرج VIP برمز ${res.ticket.code} (SLA < 1 ساعة)`,
          `VIP Concierge ticket ${res.ticket.code} opened (<1h SLA)`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const tiers: ('ALL' | ClientTier)[] = ['ALL', 'DIAMOND', 'PLATINUM', 'GOLD', 'PRO'];

  return (
    <div className="space-y-6">
      <div className="vip-surface-gold p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold flex items-center gap-2">
              <Crown className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'سجل المؤسسات والعملاء والكونسيرج VIP', 'Multi-Sector VIP Clients & Concierge CRM')}</span>
            </h2>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'إدارة موحدة لعملاء المدارس الخاصة، المحلات التجارية، مكاتب المحاسبة، العيادات، والشركات مع دعم كونسيرج ماسي 24/7.',
                'Unified CRM for private schools, retail stores, CPA offices, clinics & enterprises with 24/7 Diamond Concierge.'
              )}
            </p>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm vip-btn-primary shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t(lang, 'إضافة مؤسسة / عميل VIP', 'Add VIP Organization')}</span>
          </button>
        </div>

        {/* Sector Filter Row */}
        <div className="mt-5 flex items-center gap-1.5 flex-wrap">
          {Object.entries(SECTOR_LABELS).map(([key, labels]) => {
            const active = sectorFilter === key;
            return (
              <button
                key={key}
                onClick={() => setSectorFilter(key)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
                style={{
                  background: active ? 'var(--accent-gradient)' : 'var(--bg-surface-elevated)',
                  color: active ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                  border: active ? '1px solid transparent' : '1px solid var(--border-subtle)',
                }}
              >
                {lang === 'ar' ? labels.ar : labels.en}
              </button>
            );
          })}
        </div>

        {/* Search & Tier Filter */}
        <div className="mt-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3.5"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'ابحث بالمدرسة، المحل، المكتب، البريد، أو المدينة...', 'Search organization, email, or city...')}
              className="vip-input w-full py-2.5 ps-10 pe-4 text-sm"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {tiers.map((tr) => {
              const active = tierFilter === tr;
              const label = tr === 'ALL' ? t(lang, 'كل الباقات', 'All Tiers') : getTierMeta(tr, lang).label;
              return (
                <button
                  key={tr}
                  onClick={() => setTierFilter(tr)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--bg-surface-elevated)',
                    color: active ? 'var(--accent-bright)' : 'var(--text-secondary)',
                    border: active ? '1px solid var(--accent-border-strong)' : '1px solid var(--border-subtle)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Client Cards Grid */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((client) => {
            const meta = getTierMeta(client.tier, lang);
            const isConcierge = client.status === 'vip_concierge';
            const secLabel = SECTOR_LABELS[client.sector || 'business'] || SECTOR_LABELS.business;
            return (
              <div
                key={client.id}
                className="p-4 rounded-2xl border flex flex-col justify-between gap-4 vip-card-hover"
                style={{
                  background: 'var(--bg-surface-elevated)',
                  borderColor: isConcierge ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                }}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-xl flex items-center justify-center font-black text-base shrink-0"
                        style={{
                          background: 'var(--accent-soft)',
                          color: 'var(--accent-bright)',
                          border: '1px solid var(--accent-border)',
                        }}
                      >
                        {(lang === 'ar' ? client.name : client.nameEn).slice(0, 1)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm truncate">
                          {lang === 'ar' ? client.name : client.nameEn}
                        </div>
                        <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                          {lang === 'ar' ? secLabel.ar : secLabel.en} • {lang === 'ar' ? client.contact : client.contactEn}
                        </div>
                      </div>
                    </div>
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${meta.badgeClass}`}>
                      {meta.label}
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <div className="flex items-center gap-2 truncate">
                      <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                      <span dir="ltr" className="truncate">{client.email}</span>
                    </div>
                    <div className="flex items-center gap-2 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                      <span className="truncate">{lang === 'ar' ? client.countryAr : client.countryEn}</span>
                    </div>
                    {(client.nif || client.rc || client.phone) && (
                      <div className="flex items-center gap-2 flex-wrap text-[10px] font-mono pt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {client.phone && <span>📞 {client.phone}</span>}
                        {client.nif && <span>NIF: {client.nif}</span>}
                        {client.rc && <span>RC: {client.rc}</span>}
                      </div>
                    )}
                    {Boolean(client.creditBalanceUsd && client.creditBalanceUsd > 0) && (
                      <div className="mt-2 p-2 rounded-lg border flex items-center justify-between gap-2 bg-amber-500/10 border-amber-500/30">
                        <span className="text-[11px] font-bold text-amber-400">
                          {t(lang, 'رصيد آجل (Dette):', 'Credit Balance:', 'Solde Crédit:')}{' '}
                          <strong className="font-mono" dir="ltr">{formatMoney(client.creditBalanceUsd || 0, currency, lang)}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await api.updateClient(client.id, { creditBalanceUsd: 0 });
                              onStatePatch({ clients: res.clients, activity: res.activity, metrics: res.metrics });
                              onToast(t(lang, `تمت تسوية وتحصيل رصيد "${client.name}" ✓`, `Settled credit balance for "${client.name}" ✓`));
                            } catch (err) {
                              onToast(err instanceof Error ? err.message : 'Error');
                            }
                          }}
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                        >
                          {t(lang, 'تسديد ✓', 'Settle ✓', 'Régler ✓')}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {t(lang, 'الاشتراك الشهري', 'Monthly MRR')}
                    </div>
                    <div className="font-mono font-extrabold text-sm" style={{ color: 'var(--accent-bright)' }} dir="ltr">
                      {formatMoney(client.mrrUsd, currency, lang)}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleUpgradeTier(client.id, client.tier)}
                      disabled={client.tier === 'DIAMOND'}
                      title={t(lang, 'ترقية الباقة', 'Upgrade VIP Tier')}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold vip-btn-secondary disabled:opacity-40"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleToggleConcierge(client.id, client.status)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors"
                      style={{
                        background: isConcierge ? 'var(--accent-gradient)' : 'var(--bg-surface)',
                        color: isConcierge ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                        border: '1px solid var(--accent-border)',
                      }}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{isConcierge ? t(lang, 'كونسيرج VIP', 'VIP Desk') : t(lang, 'تفعيل VIP', 'Enable VIP')}</span>
                    </button>
                    <button
                      onClick={() => handleDelete(client.id)}
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* VIP Concierge Priority Desk */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 vip-surface-gold p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-2">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: 'var(--accent-gradient)', color: 'var(--accent-btn-text)' }}
            >
              <Headphones className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">
                {t(lang, 'مكتب الكونسيرج الخاص VIP 24/7', 'VIP 24/7 Private Concierge Desk')}
              </h3>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'تخصيص المدارس، طابعات POS، الجباية، و White-Label', 'Custom school SMS, POS printers, tax filings & domains')}
              </div>
            </div>
          </div>

          <form onSubmit={handleConciergeSubmit} className="mt-4 space-y-3">
            <textarea
              rows={3}
              value={conciergeSubject}
              onChange={(e) => setConciergeSubject(e.target.value)}
              placeholder={t(
                lang,
                'مثال: أريد تفعيل إشعارات هاتفية لأولياء الأمور في المدارس وربط طابعة حرارية للمحلات...',
                'e.g., Enable automated school SMS alerts & barcode POS printers for retail clients...'
              )}
              className="vip-input w-full p-3 text-sm resize-none"
            />
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl text-sm vip-btn-primary flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>{t(lang, 'إرسال طلب كونسيرج فوري (SLA < 1 ساعة)', 'Submit VIP Concierge Request')}</span>
            </button>
          </form>
        </div>

        <div className="xl:col-span-7 vip-surface-gold p-5 sm:p-6">
          <h3 className="text-base font-extrabold mb-4">
            {t(lang, 'سجل تذاكر الكونسيرج VIP', 'VIP Concierge Tickets')}
          </h3>
          <div className="space-y-3">
            {conciergeTickets.map((ticket) => (
              <div
                key={ticket.id}
                className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="text-xs font-mono font-bold px-2 py-0.5 rounded-md"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
                    >
                      {ticket.code}
                    </span>
                    <span className="text-[11px] font-bold theme-amber-text">
                      {t(lang, 'أولوية ماسية', 'DIAMOND SLA')}
                    </span>
                  </div>
                  <div className="text-sm font-semibold mt-1.5">
                    {lang === 'ar' ? ticket.subjectAr : ticket.subjectEn}
                  </div>
                </div>
                <span
                  className="text-xs font-bold px-3 py-1 rounded-full shrink-0 self-start sm:self-center"
                  style={{
                    background: ticket.status === 'completed' ? 'rgba(16,185,129,0.16)' : 'var(--accent-soft)',
                    color: ticket.status === 'completed' ? 'var(--success)' : 'var(--accent-bright)',
                  }}
                >
                  {ticket.status === 'completed'
                    ? t(lang, 'مكتمل ✓', 'Resolved ✓')
                    : t(lang, 'قيد التنفيذ السريع', 'In Progress')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Add VIP Client Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div
            className="w-full max-w-lg rounded-2xl border p-6 relative"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--accent-border-strong)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold flex items-center gap-2">
                <Crown className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'إضافة مؤسسة / عميل VIP جديد', 'Onboard New VIP Organization')}</span>
              </h3>
              <button onClick={closeModal} className="p-1.5 rounded-lg opacity-75 hover:opacity-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddClient} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {t(lang, 'اسم المؤسسة / العميل', 'Organization / Client Name')}
                  </label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder={t(lang, 'مثال: مدرسة الفجر الخاصة / مجمع النور التجاري', 'e.g. Al Fajr Private School')}
                    className="vip-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">
                    {t(lang, 'الاسم بالإنجليزية (اختياري)', 'Name in English')}
                  </label>
                  <input
                    value={form.nameEn}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                    placeholder="Al Fajr School"
                    className="vip-input w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'القطاع / النشاط', 'Industry Vertical')}</label>
                  <select
                    value={form.sector}
                    onChange={(e) => setForm({ ...form, sector: e.target.value })}
                    className="vip-input w-full px-3 py-2 text-sm"
                  >
                    <option value="schools">{t(lang, 'مدرسة خاصة', 'Private School')}</option>
                    <option value="retail">{t(lang, 'محل تجاري / متجر', 'Retail Store')}</option>
                    <option value="accounting">{t(lang, 'مكتب محاسبة', 'Accounting Office')}</option>
                    <option value="clinics">{t(lang, 'عيادة طبية / حجوزات', 'Clinic / Booking')}</option>
                    <option value="business">{t(lang, 'شركة / وكالة / أخرى', 'Enterprise / Agency')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'الشخص المسؤول', 'Contact Person')}</label>
                  <input
                    value={form.contact}
                    onChange={(e) => setForm({ ...form, contact: e.target.value })}
                    placeholder={t(lang, 'أ. محمد سعيد', 'M. Said')}
                    className="vip-input w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'البريد الإلكتروني', 'Email')}</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="vip@org.dz"
                    className="vip-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'باقة VIP', 'VIP Tier')}</label>
                  <select
                    value={form.tier}
                    onChange={(e) => setForm({ ...form, tier: e.target.value as ClientTier })}
                    className="vip-input w-full px-3 py-2 text-sm"
                  >
                    <option value="DIAMOND">VIP Diamond</option>
                    <option value="PLATINUM">VIP Platinum</option>
                    <option value="GOLD">VIP Gold</option>
                    <option value="PRO">Pro Executive</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'الاشتراك ($/شهر)', 'MRR ($/mo)')}</label>
                  <input
                    type="number"
                    min={10}
                    value={form.mrrUsd}
                    onChange={(e) => setForm({ ...form, mrrUsd: Number(e.target.value) })}
                    className="vip-input w-full px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'الهاتف', 'Phone', 'Téléphone')}</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="0660..."
                    className="vip-input w-full px-3 py-2 text-xs font-mono"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">NIF / RC ({t(lang, 'جبائي', 'Tax ID', 'Fiscal')})</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={form.nif}
                      onChange={(e) => setForm({ ...form, nif: e.target.value })}
                      placeholder="NIF"
                      className="vip-input w-full px-2 py-2 text-xs font-mono"
                      dir="ltr"
                    />
                    <input
                      value={form.rc}
                      onChange={(e) => setForm({ ...form, rc: e.target.value })}
                      placeholder="RC"
                      className="vip-input w-full px-2 py-2 text-xs font-mono"
                      dir="ltr"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'الرصيد الآجل ($)', 'Opening Credit ($)', 'Solde Crédit ($)')}</label>
                  <input
                    type="number"
                    min={0}
                    value={form.creditBalanceUsd}
                    onChange={(e) => setForm({ ...form, creditBalanceUsd: Number(e.target.value) })}
                    className="vip-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'المدينة / البلد', 'City / Country')}</label>
                <input
                  value={lang === 'ar' ? form.countryAr : form.countryEn}
                  onChange={(e) =>
                    setForm({ ...form, countryAr: e.target.value, countryEn: e.target.value })
                  }
                  className="vip-input w-full px-3 py-2 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3">
                <button type="button" onClick={closeModal} className="px-4 py-2 rounded-xl text-sm vip-btn-secondary">
                  {t(lang, 'إلغاء', 'Cancel')}
                </button>
                <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl text-sm vip-btn-primary">
                  {submitting ? t(lang, 'جاري الحفظ...', 'Saving...') : t(lang, 'حفظ وإضافة VIP', 'Save VIP Account')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
