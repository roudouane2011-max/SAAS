import React from 'react';
import { X, Printer, ShieldCheck, CheckCircle2, FileText } from 'lucide-react';
import type { Language, SaasSubscriptionInvoice } from '../../types';
import { t } from '../../lib/i18n';
import { formatArabicTafqeet } from '../../lib/arabicTafqeet';

interface SaasInvoiceModalProps {
  invoice: SaasSubscriptionInvoice;
  lang: Language;
  onClose: () => void;
}

export const SaasInvoiceModal: React.FC<SaasInvoiceModalProps> = ({ invoice, lang, onClose }) => {
  const fmtNum = (v: number) => v.toLocaleString(lang === 'ar' ? 'fr-DZ' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div
        className="w-full max-w-3xl rounded-3xl border p-6 space-y-5 my-auto shadow-2xl"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}
      >
        {/* Top Toolbar */}
        <div className="flex items-center justify-between gap-3 no-print pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5" style={{ color: 'var(--accent-bright)' }} />
            <div>
              <h3 className="text-base font-black">
                {t(lang, 'فاتورة اشتراك سحابية رسمية A4 — EL GOLEA CLOUD', 'Official A4 SaaS Subscription Invoice — EL GOLEA CLOUD', 'Facture Officielle A4 — EL GOLEA CLOUD')}
              </h3>
              <div className="text-[11px] font-mono opacity-75">{invoice.invoiceNumber}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl text-xs font-extrabold vip-btn-primary flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>{t(lang, 'طباعة A4', 'Print A4', 'Imprimer A4')}</span>
            </button>
            <button type="button" onClick={onClose} className="p-2 rounded-xl vip-btn-secondary">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Invoice Sheet */}
        <div className="p-6 rounded-2xl border space-y-5 text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)' }}>
          {/* Header: Seller & Invoice Meta */}
          <div className="flex items-start justify-between gap-4 flex-wrap pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="space-y-1">
              <div className="text-base font-black" style={{ color: 'var(--accent-bright)' }}>
                {lang === 'ar' ? invoice.seller.nameAr : lang === 'fr' ? invoice.seller.nameFr : invoice.seller.nameEn}
              </div>
              <div className="opacity-80">{lang === 'ar' ? invoice.seller.addressAr : invoice.seller.addressEn}</div>
              <div className="font-mono text-[11px] opacity-75" dir="ltr">
                NIF: {invoice.seller.nif} · RC: {invoice.seller.rc} · NIS: {invoice.seller.nis} · AI: {invoice.seller.ai}
              </div>
              <div className="font-mono text-[11px] opacity-75" dir="ltr">{invoice.seller.email}</div>
            </div>

            <div className="text-end space-y-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold theme-pro-badge inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {invoice.status.toUpperCase()} ({invoice.mode.toUpperCase()})
              </span>
              <div className="text-sm font-black font-mono mt-1">{invoice.invoiceNumber}</div>
              <div className="text-[11px] font-mono opacity-75">{t(lang, 'التاريخ:', 'Date:')} {invoice.issuedAt}</div>
              <div className="text-[11px] font-mono opacity-75" dir="ltr">Ref: {invoice.plan.gatewayRef}</div>
            </div>
          </div>

          {/* Buyer Legal Block */}
          <div className="p-3.5 rounded-xl border grid grid-cols-1 sm:grid-cols-2 gap-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <div>
              <div className="text-[10px] font-bold opacity-60 uppercase">{t(lang, 'المشترك / المؤسسة المستفيدة', 'Subscriber Organization')}</div>
              <div className="text-sm font-black mt-0.5">{lang === 'ar' ? invoice.buyer.orgNameAr : invoice.buyer.orgNameEn}</div>
              <div className="opacity-80 mt-0.5">{invoice.buyer.address}</div>
              {invoice.buyer.email && <div className="font-mono text-[11px] opacity-75">{invoice.buyer.email}</div>}
            </div>
            <div className="font-mono text-[11px] space-y-0.5 sm:text-end" dir="ltr">
              <div>NIF: <strong>{invoice.buyer.nif}</strong></div>
              <div>RC: <strong>{invoice.buyer.rc}</strong></div>
              <div>NIS: <strong>{invoice.buyer.nis}</strong> · AI: <strong>{invoice.buyer.ai}</strong></div>
              <div>Country: <strong>{invoice.buyer.countryCode}</strong></div>
            </div>
          </div>

          {/* Line Items Table */}
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-[11px]" style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}>
                <th className="py-2 text-start">{t(lang, 'البيان / الوصف', 'Description')}</th>
                <th className="py-2 text-center">{t(lang, 'الكمية', 'Qty')}</th>
                <th className="py-2 text-end">{t(lang, 'المبلغ خارج الضريبة (HT)', 'Unit Price (HT)')}</th>
                <th className="py-2 text-end">{t(lang, 'الإجمالي HT', 'Total HT')}</th>
              </tr>
            </thead>
            <tbody>
              {invoice.lineItems.map((li, i) => (
                <tr key={i} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="py-3 font-bold">{lang === 'ar' ? li.descriptionAr : li.descriptionEn}</td>
                  <td className="py-3 text-center font-mono">{li.qty}</td>
                  <td className="py-3 text-end font-mono">{fmtNum(li.unitPriceHt)} {invoice.currency}</td>
                  <td className="py-3 text-end font-mono font-bold">{fmtNum(li.totalHt)} {invoice.currency}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals & Legal Footnote */}
          <div className="flex items-start justify-between gap-4 flex-wrap pt-2">
            <div className="space-y-1.5 max-w-md">
              <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
                <span>{t(lang, 'وثيقة اشتراك إلكتروني موثّقة ومعزولة RLS', 'Verified RLS-Isolated Cloud Subscription Document')}</span>
              </div>
              <p className="text-[11px] leading-relaxed opacity-80">{invoice.legalMentionAr}</p>
              <div className="text-[10px] font-mono opacity-70">
                {t(lang, 'بوابة الدفع:', 'Payment Gateway:')} {invoice.plan.gateway.toUpperCase()} · {t(lang, 'الدورة:', 'Cycle:')} {invoice.plan.billingCycle}
              </div>
            </div>

            <div className="w-64 p-3.5 rounded-xl border space-y-1.5 font-mono" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
              <div className="flex justify-between">
                <span className="opacity-75">{t(lang, 'المجموع HT', 'Subtotal HT')}:</span>
                <span>{fmtNum(invoice.subtotalHt)} {invoice.currency}</span>
              </div>
              <div className="flex justify-between">
                <span className="opacity-75">{invoice.taxLabel} ({invoice.tvaRate}%):</span>
                <span>{fmtNum(invoice.tvaAmount)} {invoice.currency}</span>
              </div>
              <div className="flex justify-between text-sm font-black pt-2 border-t" style={{ borderColor: 'var(--border-strong)', color: 'var(--accent-bright)' }}>
                <span>{t(lang, 'الإجمالي TTC', 'Total TTC')}:</span>
                <span>{fmtNum(invoice.totalTtc)} {invoice.currency}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
