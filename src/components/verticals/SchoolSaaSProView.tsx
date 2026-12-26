import React, { useMemo, useState } from 'react';
import {
  GraduationCap,
  ShieldCheck,
  FileSpreadsheet,
  Sparkles,
  Receipt,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
  BrainCircuit,
  Lock,
  Building2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type { AppState, Language } from '../../types';
import { t } from '../../lib/i18n';
import { formatDzd, formatNumber } from '../../lib/format';
import { api } from '../../lib/api';
import { isBrowserOffline, isNetworkFailure, queueForLaterSync } from '../../lib/offlineQueue';

interface Props {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

type SubTab = 'school_saas' | 'safe_import' | 'ai_invoices';

const SAMPLE_STUDENTS_CSV =
  'name,class_name,guardian_name,guardian_phone,fee_dzd\n' +
  'يوسف بن عمر,الخامسة ابتدائي — أ,عمر بن عمر,0664556677,12000\n' +
  'مريم قاسمي,الرابعة ابتدائي — ب,أحمد قاسمي,0771223344,11500';

const SAMPLE_AI_INVOICE_TEXT =
  'المورد: مؤسسة الأطلس لتوزيع المواد الغذائية — غرداية\n' +
  'فاتورة: FAT-2026-5502\n' +
  'التاريخ: 2026-12-25\n' +
  'NIF: 001647120098341\n' +
  'سميد خشن 10كغ | 20 | 1150\n' +
  'حليب 1ل مبستر | 48 | 65';

export const SchoolSaaSProView: React.FC<Props> = ({ state, onFullState, onToast }) => {
  const lang: Language = state.settings.language;
  const [subTab, setSubTab] = useState<SubTab>('school_saas');
  const [busy, setBusy] = useState(false);

  // School Tuition state
  const [tStudent, setTStudent] = useState('');
  const [tClass, setTClass] = useState('الرابعة ابتدائي — أ');
  const [tTerm, setTTerm] = useState('الفصل الثاني 2026');
  const [tAmount, setTAmount] = useState('12000');
  const [tPaid, setTPaid] = useState('12000');
  const [tMethod, setTMethod] = useState('cash');
  const [lastTafqeet, setLastTafqeet] = useState<string | null>(null);

  // Safe CSV/Excel Import state
  const [impDataset, setImpDataset] = useState<'students' | 'products' | 'invoices'>('students');
  const [impFileName, setImpFileName] = useState('students-batch.csv');
  const [impRawCsv, setImpRawCsv] = useState(SAMPLE_STUDENTS_CSV);
  const [exportedCsvPreview, setExportedCsvPreview] = useState<{ fileName: string; rowCount: number; csv: string } | null>(null);

  // AI Supplier Invoice Scanner state
  const [invText, setInvText] = useState(SAMPLE_AI_INVOICE_TEXT);
  const [invSupplierHint, setInvSupplierHint] = useState('');
  const [alSupplier, setAlSupplier] = useState('مؤسسة الأطلس لتوزيع المواد الغذائية — غرداية');
  const [alRawLabel, setAlRawLabel] = useState('حليب 1ل مبستر');
  const [alSku, setAlSku] = useState('DAI-LAIT-1L');
  const [alProdName, setAlProdName] = useState('حليب مبستر كامل الدسم 1 لتر (DLC قصير)');

  const tuitions = state.schoolTuitionFees || [];
  const importBatches = state.schoolImportBatches || [];
  const aiInvoices = state.aiSupplierInvoices || [];
  const aliases = state.supplierProductAliases || [];

  const tuitionTotals = useMemo(() => {
    const expected = tuitions.reduce((a, r) => a + Number(r.amountDzd || 0), 0);
    const collected = tuitions.reduce((a, r) => a + Number(r.paidDzd || 0), 0);
    const remaining = tuitions.reduce((a, r) => a + Number(r.remainingDzd || 0), 0);
    return { expected, collected, remaining };
  }, [tuitions]);

  const runAction = async (fn: () => Promise<void>, okMsg: string | (() => string)) => {
    setBusy(true);
    try {
      await fn();
      onToast(typeof okMsg === 'function' ? okMsg() : okMsg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'حدث خطأ أثناء العملية');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* VIP Hero Banner */}
      <div
        className="rounded-3xl border p-6 relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, rgba(99,102,241,0.16) 0%, rgba(14,165,233,0.12) 50%, rgba(15,23,42,0.88) 100%)',
          borderColor: 'var(--accent-border-strong)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                {t(lang, 'الموجة 6E — المدارس SaaS Pro + الاستيراد الآمن + مسح فواتير AI', 'Vague 6E — Écoles SaaS Pro + Import Sécurisé + Factures IA', 'Wave 6E — School SaaS Pro + Safe Import + AI Invoice Scanner')}
              </span>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                {t(lang, 'عزل تام عن EL NAJAH SCHOOL', 'Isolation totale EL NAJAH SCHOOL', 'EL NAJAH SCHOOL Fully Isolated')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black" style={{ color: 'var(--text-primary)' }}>
              {t(
                lang,
                'منظومة المدارس SaaS Pro، الاستيراد الآمن Excel/CSV وقارئ فواتير الموردين بالذكاء الاصطناعي',
                'Suite Écoles SaaS Pro, Import Sécurisé Excel/CSV & Scanner IA Factures Fournisseurs',
                'School SaaS Pro, Safe CSV/Excel Staging Import & AI Supplier Invoice Scanner'
              )}
            </h2>
            <p className="text-xs sm:text-sm max-w-3xl" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'تحصيل الرسوم الدراسية بالتفقيط، استيراد وتصدير CSV/Excel محمي ضد حقن الصيغ (=,+,-,@) بمرحلة معاينة واعتماد آمن، وماسح فواتير موردين ذكي بمنع التكرار SHA-256 وتعلّم ذاتي لأسماء الموردين SupplierProductAlias.',
                'Scolarité avec Tafqeet, import/export CSV/Excel protégé contre l’injection de formules, et scanner IA de factures fournisseurs avec déduplication SHA-256 et apprentissage automatique des alias.',
                'Tuition receipts with Tafqeet, formula-injection-safe CSV/Excel staging import/export, and AI supplier invoice scanner with SHA-256 dedup & self-learning SupplierProductAlias.'
              )}
            </p>
          </div>
          <div className="px-4 py-3 rounded-2xl border text-xs space-y-1" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center gap-1.5 font-black text-amber-300">
              <Lock className="w-3.5 h-3.5" />
              {t(lang, 'حماية Acer 8GB RAM / 128GB SSD', 'Garde-fou Acer 8GB RAM', 'Acer 8GB RAM Guardrail')}
            </div>
            <div style={{ color: 'var(--text-secondary)' }}>
              {t(lang, 'Ollama محلي: معطّل افتراضياً (استدلال سحابي + محلل محلي خفيف)', 'Ollama local : désactivé par défaut', 'Local Ollama: disabled by default (Cloud + lightweight parser)')}
            </div>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          {[
            {
              label: t(lang, 'الرسوم المحصّلة / المتبقية', 'Scolarité Encaissée / Reste', 'Collected / Remaining Tuition'),
              value: formatDzd(tuitionTotals.collected, lang),
              sub: `${t(lang, 'المتبقي', 'Reste', 'Remaining')}: ${formatDzd(tuitionTotals.remaining, lang)}`,
              icon: <Receipt className="w-4 h-4 text-emerald-400" />,
            },
            {
              label: t(lang, 'دفعات الاستيراد الآمن', 'Lots Import Sécurisé', 'Safe Import Batches'),
              value: formatNumber(importBatches.length),
              sub: `${importBatches.filter((b) => b.mode === 'committed').length} ${t(lang, 'معتمدة', 'validés', 'committed')} · ${importBatches.reduce((a, b) => a + Number(b.formulaInjectionBlocked || 0), 0)} ${t(lang, 'حقن محظور', 'injections bloquées', 'injections blocked')}`,
              icon: <FileSpreadsheet className="w-4 h-4 text-sky-400" />,
            },
            {
              label: t(lang, 'فواتير الموردين الممسوحة AI', 'Factures Fournisseurs IA', 'AI Scanned Supplier Invoices'),
              value: formatNumber(aiInvoices.length),
              sub: `${aiInvoices.filter((i) => i.status === 'applied').length} ${t(lang, 'مرحّلة للمخزون', 'intégrées au stock', 'applied to stock')}`,
              icon: <BrainCircuit className="w-4 h-4 text-violet-400" />,
            },
            {
              label: t(lang, 'أسماء الموردين المتعلَّمة', 'Alias Fournisseurs Appris', 'Learned Supplier Aliases'),
              value: formatNumber(aliases.length),
              sub: t(lang, 'تعلّم ذاتي تلقائي (SupplierProductAlias)', 'Apprentissage automatique continu', 'Self-learning automatic SKU mapping'),
              icon: <Sparkles className="w-4 h-4 text-amber-400" />,
            },
          ].map((k, idx) => (
            <div key={idx} className="rounded-2xl p-3.5 border" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center justify-between text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                <span>{k.label}</span>
                {k.icon}
              </div>
              <div className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>{k.value}</div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>{k.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            { id: 'school_saas', ar: 'إدارة المدارس SaaS والرسوم وتصدير CSV', fr: 'Écoles SaaS, Scolarité & Export CSV', en: 'School SaaS, Tuition & Safe CSV Export', icon: <GraduationCap className="w-4 h-4" /> },
            { id: 'safe_import', ar: 'الاستيراد الآمن (Excel / CSV مع معاينة واعتماد)', fr: 'Import Sécurisé (Excel / CSV Staging)', en: 'Safe Import (Excel / CSV Staging & Commit)', icon: <FileSpreadsheet className="w-4 h-4" /> },
            { id: 'ai_invoices', ar: 'ماسح فواتير الموردين AI + التعلّم الذاتي', fr: 'Scanner Factures IA + Alias Appris', en: 'AI Supplier Invoice Scanner + Self-Learning', icon: <BrainCircuit className="w-4 h-4" /> },
          ] as { id: SubTab; ar: string; fr: string; en: string; icon: React.ReactNode }[]
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className="px-4 py-2.5 rounded-2xl border text-xs font-extrabold flex items-center gap-2 transition cursor-pointer"
              style={{
                background: active ? 'var(--accent-bg)' : 'var(--bg-surface)',
                borderColor: active ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
              }}
            >
              {tab.icon}
              <span>{t(lang, tab.ar, tab.fr, tab.en)}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SCHOOL SAAS PRO, TUITION RECEIPTS & SAFE CSV EXPORT */}
      {subTab === 'school_saas' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Legacy Isolation Guardrail Card */}
          <div className="lg:col-span-2 rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ background: 'rgba(16,185,129,0.08)', borderColor: 'rgba(16,185,129,0.3)' }}>
            <div className="flex items-start gap-3">
              <Building2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <div className="font-black text-emerald-300">
                  {t(lang, 'ضمان عزل خادم EL NAJAH SCHOOL وقواعد الأمان', 'Garantie d’isolement du serveur EL NAJAH SCHOOL', 'EL NAJAH SCHOOL Server Isolation Guaranteed')}
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {t(
                    lang,
                    'خادم EL NAJAH SCHOOL القديم معزول بالكامل ولا توجد أي كتابة أو اتصال مباشر به — جميع البيانات هنا تعمل ضمن سحابة EL GOLEA CLOUD المعزولة بـ RLS لكل مؤسسة.',
                    'L’ancien serveur EL NAJAH SCHOOL reste strictement isolé — toutes les opérations s’exécutent dans le tenant RLS EL GOLEA CLOUD.',
                    'Legacy EL NAJAH SCHOOL server remains strictly isolated — all operations run inside EL GOLEA CLOUD tenant RLS.'
                  )}
                </div>
              </div>
            </div>
            <button
              disabled={busy}
              onClick={() =>
                runAction(async () => {
                  const res = await api.exportSafeCsv('students');
                  setExportedCsvPreview({ fileName: res.fileName, rowCount: res.rowCount, csv: res.csv });
                }, 'تم توليد ملف CSV آمن بترميز UTF-8 BOM ✓')
              }
              className="px-4 py-2 rounded-xl text-xs font-black bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              {t(lang, 'تصدير قائمة التلاميذ CSV آمن', 'Exporter Élèves CSV Sécurisé', 'Export Safe Students CSV')}
            </button>
          </div>

          {/* Tuition Fee Collection Form */}
          <div className="rounded-3xl border p-5 space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <h3 className="font-black text-base flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Receipt className="w-4 h-4 text-emerald-400" />
              {t(lang, 'تحصيل رسوم دراسية وطباعة وصل بالتفقيط', 'Encaissement Scolarité & Reçu avec Tafqeet', 'Collect Tuition Fee & Tafqeet Receipt')}
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input value={tStudent} onChange={(e) => setTStudent(e.target.value)} placeholder="اسم التلميذ الكامل" className="col-span-2 px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input value={tClass} onChange={(e) => setTClass(e.target.value)} placeholder="القسم" className="px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input value={tTerm} onChange={(e) => setTTerm(e.target.value)} placeholder="الفصل / الموسم" className="px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input type="number" value={tAmount} onChange={(e) => setTAmount(e.target.value)} placeholder="إجمالي الرسوم DZD" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input type="number" value={tPaid} onChange={(e) => setTPaid(e.target.value)} placeholder="المبلغ المدفوع DZD" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <select value={tMethod} onChange={(e) => setTMethod(e.target.value)} className="col-span-2 px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                <option value="cash">نقداً (Cash)</option>
                <option value="edahabia">البطاقة الذهبية (Edahabia)</option>
                <option value="ccp">حساب بريدي CCP</option>
                <option value="cib">بطاقة بنكية CIB</option>
              </select>
            </div>
            <button
              disabled={busy || !tStudent.trim()}
              onClick={() => {
                let queuedOfflineMsg: string | null = null;
                return runAction(async () => {
                  const payload = {
                    studentName: tStudent,
                    classNameAr: tClass,
                    termAr: tTerm,
                    amountDzd: Number(tAmount),
                    paidDzd: Number(tPaid),
                    paymentMethod: tMethod,
                  };
                  if (isBrowserOffline()) {
                    await queueForLaterSync('school_tuition', payload);
                    queuedOfflineMsg = 'حُفظ الإيصال محلياً على الجهاز وسيُزامَن تلقائياً عند عودة الاتصال ✓';
                    setTStudent('');
                    setLastTafqeet('');
                    return;
                  }
                  try {
                    const res = await api.createSchoolTuitionFee(payload);
                    setLastTafqeet(res.tafqeetAr);
                    onFullState(res.state);
                    setTStudent('');
                  } catch (err) {
                    if (!isNetworkFailure(err)) throw err;
                    await queueForLaterSync('school_tuition', payload);
                    queuedOfflineMsg = 'انقطع الاتصال — حُفظ الإيصال محلياً وسيُزامَن تلقائياً ✓';
                    setTStudent('');
                    setLastTafqeet('');
                  }
                }, () => queuedOfflineMsg ?? 'تم إصدار وصل الرسوم الدراسية وتسجيل المبلغ ✓');
              }}
              className="w-full py-2.5 rounded-2xl font-black text-xs bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 cursor-pointer"
            >
              {t(lang, 'تسجيل التحصيل وإصدار الوصل', 'Enregistrer l’Encaissement', 'Record Tuition Payment')}
            </button>
            {lastTafqeet && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs font-bold text-emerald-300">
                التفقيط: {lastTafqeet}
              </div>
            )}
          </div>

          {/* Tuition Receipts & Exported CSV Box */}
          <div className="rounded-3xl border p-5 space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <h3 className="font-black text-sm" style={{ color: 'var(--text-primary)' }}>
              {t(lang, 'سجل وصولات الرسوم الدراسية + معاينة CSV الآمن', 'Registre Scolarité + Aperçu CSV Sécurisé', 'Tuition Receipts Log + Safe CSV Preview')}
            </h3>
            {exportedCsvPreview && (
              <div className="p-3 rounded-2xl border text-xs space-y-1" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border-strong)' }}>
                <div className="font-black text-sky-300">
                  📄 {exportedCsvPreview.fileName} ({exportedCsvPreview.rowCount} صفوف · UTF-8 BOM)
                </div>
                <pre className="text-[11px] overflow-x-auto p-2 rounded-lg bg-slate-900" style={{ color: '#6ee7b7' }} dir="ltr">
                  {exportedCsvPreview.csv}
                </pre>
              </div>
            )}
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {tuitions.map((r) => (
                <div key={r.id} className="p-3 rounded-2xl border flex items-center justify-between text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <div className="font-black" style={{ color: 'var(--text-primary)' }}>{r.receiptNo} — {r.studentName}</div>
                    <div style={{ color: 'var(--text-muted)' }}>{r.classNameAr} · {r.termAr} · {r.paymentMethod}</div>
                  </div>
                  <div className="text-end">
                    <div className="font-black text-emerald-400">{formatDzd(r.paidDzd, lang)}</div>
                    <div className="text-[10px] text-amber-300">{r.status === 'paid' ? 'مسدد بالكامل' : `متبقي ${r.remainingDzd} دج`}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SAFE CSV / EXCEL STAGING IMPORT */}
      {subTab === 'safe_import' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-3xl border p-5 space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-black text-base flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <Upload className="w-4 h-4 text-sky-400" />
                {t(lang, 'استيراد آمن Excel / CSV (معاينة → تحقق → اعتماد)', 'Import Sécurisé Excel / CSV (Aperçu → Validation → Commit)', 'Safe Excel / CSV Import (Preview → Validate → Commit)')}
              </h3>
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 font-bold">
                🛡️ {t(lang, 'حماية حقن الصيغ مفعّلة', 'Anti-injection formules actif', 'Formula Injection Guard Active')}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <select
                value={impDataset}
                onChange={(e) => setImpDataset(e.target.value as typeof impDataset)}
                className="px-3 py-2 rounded-xl border font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <option value="students">التلاميذ والمدرسة (students)</option>
                <option value="products">منتجات المكتبة والسوبرماركت (products)</option>
                <option value="invoices">فواتير موردين (invoices)</option>
              </select>
              <input
                value={impFileName}
                onChange={(e) => setImpFileName(e.target.value)}
                placeholder="اسم الملف"
                className="px-3 py-2 rounded-xl border font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>
            <textarea
              rows={6}
              dir="ltr"
              value={impRawCsv}
              onChange={(e) => setImpRawCsv(e.target.value)}
              className="w-full p-3 rounded-xl border text-xs font-mono"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setImpRawCsv('name,class_name,guardian_name,guardian_phone,fee_dzd\n=CMD|calc,الخامس,أحمد,0664112233,12000\nتلميذ بدون هاتف,الرابع,علي,0499999999,10000')}
                className="px-3 py-1.5 rounded-xl border text-[11px] font-bold text-amber-300 cursor-pointer"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                تجربة اختبار حماية حقن الصيغ (=CMD) + صف خاطئ
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  runAction(async () => {
                    const res = await api.previewSafeImport({ dataset: impDataset, fileName: impFileName, rawCsvText: impRawCsv });
                    onFullState(res.state);
                  }, 'تمت المعاينة الآمنة للبيانات بدون إدراج نهائي بعد ✓')
                }
                className="flex-1 py-2.5 rounded-2xl font-black text-xs bg-sky-500/20 text-sky-200 border border-sky-400/40 cursor-pointer"
              >
                {t(lang, '1) تحليل ومعاينة آمنة (Staging Preview)', '1) Analyser & Prévisualiser (Staging)', '1) Stage & Validate Preview')}
              </button>
            </div>
          </div>

          {/* Staged Batches Ready to Commit */}
          <div className="rounded-3xl border p-5 space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <h3 className="font-black text-sm" style={{ color: 'var(--text-primary)' }}>
              {t(lang, 'دفعات الاستيراد المحضّرة (تتطلب تأكيدك قبل الإدراج)', 'Lots en Attente de Validation', 'Staged Import Batches (Confirm Before Commit)')}
            </h3>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {importBatches.length === 0 ? (
                <div className="text-xs opacity-70 py-8 text-center">{t(lang, 'لا توجد دفعات استيراد بعد', 'Aucun lot importé', 'No staged batches yet')}</div>
              ) : (
                importBatches.map((b) => (
                  <div key={b.id} className="p-4 rounded-2xl border space-y-2 text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="font-black" style={{ color: 'var(--text-primary)' }}>
                        {b.batchCode} — {b.fileName} ({b.dataset})
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full font-black ${b.mode === 'committed' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'}`}>
                        {b.mode === 'committed' ? 'معتمد ومدرج ✓' : 'بانتظار الاعتماد'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap text-[11px]">
                      <span className="text-emerald-300 font-bold">صالحة: {b.validRows}</span>
                      <span className="text-rose-300 font-bold">مرفوضة: {b.invalidRows}</span>
                      <span className="text-amber-300 font-bold">حقن صيغ محظور: {b.formulaInjectionBlocked}</span>
                    </div>
                    {(b.errors || []).length > 0 && (
                      <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-400/30 text-rose-200 space-y-0.5">
                        {(b.errors || []).map((e, i) => (
                          <div key={i}>سطر {e.row}: {e.reason}</div>
                        ))}
                      </div>
                    )}
                    {b.mode === 'preview' && b.validRows > 0 && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          runAction(async () => {
                            const res = await api.commitSafeImport(b.id, { confirmCommit: true });
                            onFullState(res.state);
                          }, `تم اعتماد وإدراج ${b.validRows} سجلاً بأمان تام ✓`)
                        }
                        className="w-full py-2 rounded-xl font-black bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {t(lang, '2) تأكيد واعتماد الإدراج في قاعدة البيانات', '2) Confirmer et Intégrer en Base', '2) Confirm & Commit to Database')}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AI SUPPLIER INVOICE SCANNER + SELF-LEARNING ALIAS */}
      {subTab === 'ai_invoices' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Scan Invoice */}
          <div className="rounded-3xl border p-5 space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <h3 className="font-black text-base flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <BrainCircuit className="w-5 h-5 text-violet-400" />
              {t(lang, 'ماسح فواتير الموردين بالذكاء الاصطناعي (SHA-256 منع تكرار)', 'Scanner IA Factures Fournisseurs (Anti-Doublon SHA-256)', 'AI Supplier Invoice Scanner (SHA-256 Dedup)')}
            </h3>
            <input
              value={invSupplierHint}
              onChange={(e) => setInvSupplierHint(e.target.value)}
              placeholder="تلميح اسم المورد (اختياري إذا لم يكن في النص)"
              className="w-full px-3 py-2 rounded-xl border text-xs font-bold"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <textarea
              rows={6}
              value={invText}
              onChange={(e) => setInvText(e.target.value)}
              placeholder="المورد: ...&#10;فاتورة: ...&#10;اسم المنتج | الكمية | سعر الوحدة"
              className="w-full p-3 rounded-xl border text-xs"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <button
              disabled={busy || !invText.trim()}
              onClick={() =>
                runAction(async () => {
                  const res = await api.scanAiSupplierInvoice({ rawInvoiceText: invText, supplierNameHint: invSupplierHint || undefined });
                  onFullState(res.state);
                }, 'تم مسح وتحليل فاتورة المورد ومطابقة الأسماء المتعلَّمة ✓')
              }
              className="w-full py-2.5 rounded-2xl font-black text-xs bg-violet-500/20 text-violet-200 border border-violet-400/40 cursor-pointer flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              {t(lang, 'مسح وتحليل فاتورة المورد الآن (فحص SHA-256 + TVA 19%)', 'Scanner & Analyser la Facture (SHA-256 + TVA 19%)', 'Scan & Parse Supplier Invoice (SHA-256 + 19% TVA)')}
            </button>

            {/* Self-Learning SupplierProductAlias */}
            <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <h4 className="font-black text-xs flex items-center gap-1.5 text-amber-300">
                <RefreshCw className="w-3.5 h-3.5" />
                {t(lang, 'التعلّم الذاتي لأسماء منتجات الموردين (SupplierProductAlias)', 'Apprentissage Alias Produits Fournisseurs', 'Self-Learning SupplierProductAlias')}
              </h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input value={alSupplier} onChange={(e) => setAlSupplier(e.target.value)} placeholder="اسم المورد" className="col-span-2 px-3 py-1.5 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
                <input value={alRawLabel} onChange={(e) => setAlRawLabel(e.target.value)} placeholder="الاسم في فاتورة المورد" className="px-3 py-1.5 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
                <input value={alSku} onChange={(e) => setAlSku(e.target.value.toUpperCase())} placeholder="SKU المطابق" className="px-3 py-1.5 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
                <input value={alProdName} onChange={(e) => setAlProdName(e.target.value)} placeholder="اسم المنتج المعتمد" className="col-span-2 px-3 py-1.5 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              </div>
              <button
                disabled={busy || !alSupplier || !alRawLabel || !alSku}
                onClick={() =>
                  runAction(async () => {
                    const res = await api.saveSupplierProductAlias({
                      supplierName: alSupplier,
                      rawLabel: alRawLabel,
                      mappedSku: alSku,
                      mappedProductNameAr: alProdName,
                    });
                    onFullState(res.state);
                  }, 'تم حفظ قاعدة الربط الذكي — ستُطبّق تلقائياً في الفواتير القادمة ✓')
                }
                className="w-full py-2 rounded-xl font-black text-xs bg-amber-500/20 text-amber-200 border border-amber-400/40 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                {t(lang, 'حفظ ربط ذكي (المورد + الاسم الخام ← SKU)', 'Enregistrer l’Alias Intelligent', 'Save Supplier Alias Rule')}
              </button>
              <div className="flex items-center gap-1.5 flex-wrap">
                {aliases.map((a) => (
                  <span key={a.id} className="px-2.5 py-1 rounded-xl bg-amber-500/10 border border-amber-400/30 text-[11px] font-bold text-amber-200">
                    {a.rawLabel} → {a.mappedSku} ({a.timesUsed}×)
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Scanned Invoices Queue with Human-Confirmed Apply */}
          <div className="rounded-3xl border p-5 space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <h3 className="font-black text-sm" style={{ color: 'var(--text-primary)' }}>
              {t(lang, 'الفواتير الممسوحة — مراجعة بشرية وترحيل للمخزون والمحاسبة', 'Factures Scannées — Validation Humaine & Stock', 'Scanned Invoices — Human Review & 1-Click Restock')}
            </h3>
            <div className="space-y-3 max-h-[520px] overflow-y-auto">
              {aiInvoices.map((inv) => (
                <div key={inv.id} className="p-4 rounded-2xl border space-y-2 text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="font-black" style={{ color: 'var(--text-primary)' }}>
                      {inv.scanCode} — {inv.supplierName}
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full font-black ${inv.status === 'applied' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-violet-500/20 text-violet-200'}`}>
                      {inv.status === 'applied' ? `مرحّلة (${inv.appliedPurchaseNo}) ✓` : 'جاهزة للمراجعة والترحيل'}
                    </span>
                  </div>
                  <div style={{ color: 'var(--text-muted)' }}>
                    فاتورة: {inv.invoiceNo} · تاريخ: {inv.invoiceDate} {inv.supplierNif ? `· NIF: ${inv.supplierNif}` : ''}
                  </div>
                  <div className="space-y-1">
                    {(inv.parsedItems || []).map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-xl bg-black/15">
                        <span>
                          {it.rawLabel} → <strong className="text-emerald-300">{it.mappedSku}</strong> ({it.qty} × {it.unitCostDzd} دج)
                          {it.aliasMatched && <span className="ms-1.5 text-amber-300 font-bold">★ alias</span>}
                        </span>
                        <span className="font-black">{it.lineTotalDzd} دج</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between font-black pt-1">
                    <span>HT: {inv.subtotalHtDzd} · TVA 19%: {inv.tvaDzd}</span>
                    <span className="text-emerald-400">TTC: {formatDzd(inv.totalTtcDzd, lang)}</span>
                  </div>
                  {inv.tafqeetAr && <div className="text-[11px] text-amber-200">التفقيط: {inv.tafqeetAr}</div>}
                  {inv.status === 'scanned' && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        runAction(async () => {
                          const res = await api.applyAiSupplierInvoice(inv.id, { confirmApply: true });
                          onFullState(res.state);
                        }, 'تم ترحيل الفاتورة للمخزون والمشتريات والمحاسبة بنجاح ✓')
                      }
                      className="w-full py-2 rounded-xl font-black bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
                      {t(lang, 'تأكيد بشري وترحيل للمخزون والمشتريات (ACH)', 'Confirmer & Intégrer au Stock (ACH)', 'Human Confirm & Restock + Book Purchase (ACH)')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
