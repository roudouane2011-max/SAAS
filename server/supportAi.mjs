/**
 * EL GOLEA CLOUD — Phase 8G: Support AI + Human Ticket Escalation
 * --------------------------------------------------------------------------
 * A customer stuck in the app asks "اسأل AI" (floating widget). Answers are
 * grounded in a curated trilingual knowledge base of THIS platform's features;
 * when an AI provider is configured (AI_SUPPORT_ENDPOINT), the provider is
 * asked first with the KB context attached and its answer is used — otherwise
 * the KB answers honestly (source='knowledge_base', never faked as a live LLM).
 * When nothing matches (or the customer insists), the conversation escalates
 * into a support ticket (with screen/role/lang context + transcript) that the
 * EL GOLEA team picks up in the Launch Center. Errors captured on the device
 * can be attached to the same ticket flow.
 */

export const SUPPORT_CATEGORIES = ['question', 'problem', 'suggestion'];
export const SUPPORT_STATUSES = ['open', 'in_progress', 'resolved', 'closed'];

export function ensureSupportStore(store) {
  store.supportTickets = Array.isArray(store.supportTickets) ? store.supportTickets : [];
  return store.supportTickets;
}

const KB = [
  {
    key: 'offline_mode',
    keywords: ['offline', 'دون اتصال', 'بدون نت', 'بدون انترنت', 'انقطع الاتصال', 'قطع النت', 'hors ligne', 'hors-ligne', 'sans connexion', 'لا يوجد اتصال'],
    answer: {
      ar: 'نعم، يعمل البرنامج دون اتصال: بعد أول فتح تُحفظ عمليات البيع والرسوم على جهازك (في قاعدة الجهاز المحلية) ثم تُزامَن تلقائياً إلى السحابة عند عودة الاتصال مرة واحدة فقط دون تكرار. راقب عدّاد «المعلّقة على الجهاز» في مركز الإطلاق.',
      en: 'Yes, the app works offline: after the first load, sales and tuition are stored in your device database and synced automatically to the cloud once connectivity returns (exactly once, never duplicated). Watch the "pending on device" counter in the Launch Center.',
      fr: 'Oui, l\'application fonctionne hors ligne : après le premier chargement, les ventes et frais sont stockés localement puis synchronisés automatiquement au retour de la connexion (une seule fois, sans doublon).',
    },
  },
  {
    key: 'sync_reconnect',
    keywords: ['sync', 'مزامنة', 'تزامن', 'زامن', 'synchronisation', 'synchroniser', 'retour de connexion', 'عودة الاتصال'],
    answer: {
      ar: 'عند عودة الاتصال تُرفع العمليات المعلقة تلقائياً (أو يدوياً بزر المزامنة في مركز الإطلاق / زر  في الجوال). كل عملية لها معرّف فريد فلا تُحتسب مرتين مهما تكررت المحاولة، وستظهر في «آخر الوصولات» بحالتها.',
      en: 'When connectivity returns, queued operations upload automatically (or via the Sync button in the Launch Center / mobile app). Each operation has a unique id, so it is applied exactly once however often the device retries.',
      fr: 'Au retour de la connexion, les opérations en attente se synchronisent automatiquement (ou via le bouton Synchroniser). Chaque opération est appliquée exactement une fois, sans doublon.',
    },
  },
  {
    key: 'license_7days',
    keywords: ['ترخيص', 'مهلة', 'سبعة أيام', '7 أيام', 'انتهى الترخيص', 'license', 'licence', 'grace', 'grâce', 'renew'],
    answer: {
      ar: 'الترخيص دون اتصال صالح 7 أيام من أول تفعيل. عند انتهائه تتوقف العمليات الجديدة دون حذف المحفوظة. جدّده ببساطة بالاتصال بالإنترنت مرة واحدة (يُجدَّد تلقائياً عند فتح التطبيق متصلاً) أو بزر «تجديد الترخيص الآن» في مركز الإطلاق.',
      en: 'The offline license lasts 7 days from activation. After expiry, NEW offline operations pause (queued ones are kept). Renew by connecting once — it refreshes automatically at app start, or use "Renew License" in the Launch Center.',
      fr: 'La licence hors-ligne dure 7 jours dès l\'activation. Après expiration, les nouvelles opérations sont suspendues (la file est conservée). Renouvelez en vous connectant une fois.',
    },
  },
  {
    key: 'branding_logo',
    keywords: ['شعار', 'logo', 'هوية', 'brand', 'couleur', 'لون الهوية', 'اسم المحل', 'اسم المدرسة'],
    answer: {
      ar: 'من «استوديو الهوية» (Brand Studio) ارفع شعار مؤسستك واختر اسمها بالعربية/الفرنسية/الإنجليزية ولونها — سيظهر الشعار والاسم في الواجهة وفواتيرك ووصولاتك وأوراق مدرستك، ولكل مؤسسة هويتها الخاصة المنعزلة تماماً عن غيرها.',
      en: 'In the Brand Studio, upload your business logo and set your name (AR/FR/EN) and color — the logo and name appear across your UI, invoices and receipts. Each business identity is fully isolated from the others.',
      fr: 'Dans le Studio Marque, téléversez votre logo et définissez votre nom (AR/FR/EN) et votre couleur — ils apparaîtront dans l\'interface, vos factures et reçus.',
    },
  },
  {
    key: 'quick_sale',
    keywords: ['بيع سريع', 'باركود', 'كاشير', 'نقطة بيع', 'vente', 'caisse', 'barcode', 'quick sale', 'إتمام البيع'],
    answer: {
      ar: 'من وحدة «المكتبة والسوبرماركت» أدخل الباركود أو الرمز والكمية ثم «إتمام البيع السريع»: يُخصم المخزون فوراً ويُطبع الوصل. دون اتصال تُحفظ العملية على الجهاز وتُزامَن لاحقاً مرة واحدة.',
      en: 'In the Bookstore/Supermarket module, enter the barcode/SKU and quantity, then "Complete Quick Sale": stock is deducted instantly and the receipt prints. Offline, the sale is queued locally and synced once later.',
      fr: 'Dans le module Librairie/Supermarché, saisissez le code-barres et la quantité puis « Valider la vente » : le stock est déduit aussitôt et le reçu s\'imprime.',
    },
  },
  {
    key: 'tuition',
    keywords: ['رسوم', 'أقساط', 'tuition', 'scolarité', 'فصل دراسي', 'إيصال رسوم', 'تحصيل'],
    answer: {
      ar: 'من «School SaaS Pro» املأ اسم التلميذ والقسم والمبلغ والمدفوع وطريقة الدفع (نقداً/CCP/الذهبية/CIB): يصدر وصل رسمي بالتفقيط العربي، ويُحتسب المتبقي تلقائياً. دون اتصال يُحفظ الإيصال محلياً ويُرقَّم عند المزامنة.',
      en: 'In School SaaS Pro, enter the student, class, amount, paid sum and method (cash/CCP/Edahabia/CIB): an official Arabic Tafqeet receipt is issued and the remaining balance computed automatically.',
      fr: 'Dans School SaaS Pro, saisissez l\'élève, la classe, le montant et le payé : un reçu officiel en Tafqeet arabe est émis, le reste calculé automatiquement.',
    },
  },
  {
    key: 'invoice_print',
    keywords: ['طباعة', 'فاتورة', 'وصل', 'print', 'imprimer', 'facture', 'reçu', 'thermal', 'حراري', 'a4'],
    answer: {
      ar: 'من قائمة العمليات افتح الفاتورة ثم «طباعة»: اختر حراري 80mm للكاشير أو A4 للفاتورة الضريبية الكاملة — تظهر بهما شعار مؤسستك واسمها ومعرفاتها (NIF/RC) تلقائياً.',
      en: 'Open the invoice from the sales list and press Print: choose the 80mm thermal ticket or the full A4 tax invoice — both carry your logo, name and tax IDs automatically.',
      fr: 'Ouvrez la facture depuis la liste des ventes puis Imprimer : ticket thermique 80mm ou facture A4 complète — avec votre logo, nom et identifiants fiscaux.',
    },
  },
  {
    key: 'language',
    keywords: ['لغة', 'عربي', 'فرنسي', 'انجليزي', 'language', 'langue', 'english', 'changer la langue'],
    answer: {
      ar: 'غيّر لغة الواجهة (عربي/فرنسي/إنجليزي) من محوّل اللغة في الأعلى أو من الإعدادات — تنعكس فوراً على كامل المنصة بما فيها الفواتير والتفقيط يبقى عربياً دائماً كما يجب قانونياً.',
      en: 'Switch the interface language (Arabic/French/English) from the language switcher at the top or in Settings — it applies instantly platform-wide. Amounts in words (Tafqeet) always stay Arabic, as legally required.',
      fr: 'Changez la langue de l\'interface (arabe/français/anglais) via le sélecteur en haut ou les Paramètres — application immédiate.',
    },
  },
  {
    key: 'users_roles',
    keywords: ['مستخدم', 'صلاحية', 'صلاحيات', 'دور', 'موظف', 'user', 'rôle', 'permission', 'équipe', 'فريق'],
    answer: {
      ar: 'من «المؤسسة والأعضاء» ادعُ فريقك بأدوار (مالك/مدير/محاسب/بائع/مخزون/مشاهد): يرى كل مستخدم فقط مؤسسته وصلاحياته (RBAC) — المشاهد لا يستطيع البيع أو المزامنة، وكل عملية موثقة في سجل التدقيق.',
      en: 'From Organization & Members, invite your team with roles (owner/admin/accountant/sales/stock/viewer): each user sees only their tenant and permissions (RBAC) — viewers cannot sell or sync, and every action is audited.',
      fr: 'Dans Organisation & Membres, invitez votre équipe avec des rôles (propriétaire/admin/comptable/vendeur/stock/lecteur) : chacun ne voit que son organisation et ses permissions.',
    },
  },
  {
    key: 'subscription_payment',
    keywords: ['اشتراك', 'دفع', 'subscription', 'abonnement', 'chargily', 'paiement', 'تجديد الاشتراك', 'باقة'],
    answer: {
      ar: 'الاشتراك يُدار من قسم «الفوترة» وبوابة Chargily (CIB/الذهبية) حالياً — الدفع الدولي بـStripe سيُفعَّل مع أول زبون دولي. عند انتهاء التجربة يتحول الحساب لوضع القراءة فقط دون فقدان أي بيانات، ويُستأنف العمل فور التجديد.',
      en: 'Subscriptions are handled in Billing via Chargily (CIB/Edahabia) for now — Stripe activates with the first international client. On expiry the account becomes read-only without data loss, and work resumes instantly upon renewal.',
      fr: 'Les abonnements se gèrent dans Facturation via Chargily (CIB/Edahabia) pour l\'instant — Stripe s\'activera au premier client international. À l\'expiration : lecture seule sans perte de données.',
    },
  },
  {
    key: 'notifications',
    keywords: ['واتساب', 'whatsapp', 'رسائل', 'sms', 'إشعارات', 'إشعار', 'notification', 'تذكير'],
    answer: {
      ar: 'الإشعارات (تذكير مواعيد العيادة، تنبيه رسوم، حالة توصيل، أقساط) تُرسل عبر WhatsApp/SMS من مركز الإطلاق — عند عدم تهيئة المزود تُحفظ بأمانة في وضع sandbox مع رابط wa.me دون ادّعاء إرسال كاذب، ومن يلغي الاشتراك يُحظر تلقائياً.',
      en: 'Notifications (clinic reminders, tuition alerts, delivery status, installments) go out over WhatsApp/SMS from the Launch Center — without provider credentials they are honestly queued as sandbox with a wa.me link, never faked as sent. Opt-outs are honored automatically.',
      fr: 'Les notifications (rappels, alertes scolarité, livraison, échéances) partent via WhatsApp/SMS depuis le Centre de Lancement — en mode sandbox honnête tant que le fournisseur n\'est pas configuré.',
    },
  },
  {
    key: 'download_app',
    keywords: ['تحميل', 'تثبيت', 'install', 'installer', 'تطبيق', 'application', 'هاتف', 'جوال', 'سطح مكتب', 'desktop', 'mobile', 'تطبيق الجوال'],
    answer: {
      ar: 'ثلاث طرق للجهاز: (1) PWA من المتصفح — زر «تثبيت التطبيق» في مركز الإطلاق؛ (2) سطح مكتب Tauri بملف SQLite محلي؛ (3) جوال Flutter يتهيأ حسب برنامجك المشترى. الكل يعمل دون اتصال ويتزامن مع نفس السحابة، وترخيص 7 أيام يحكم وضع التجربة دون اتصال.',
      en: 'Three device options: (1) PWA from the browser — "Install App" in the Launch Center; (2) Tauri desktop with a local SQLite file; (3) Flutter mobile configured by your purchased program. All work offline, sync to the same cloud, under the 7-day offline license.',
      fr: 'Trois options appareil : (1) PWA via le navigateur — bouton « Installer » au Centre de Lancement ; (2) bureau Tauri avec SQLite local ; (3) mobile Flutter configuré selon votre programme.',
    },
  },
];

const FALLBACK = {
  ar: 'لم أجد إجابة مؤكدة في قاعدة معرفة المنصة عن هذا السؤال. جرّب صياغة أخرى (مثال: «دون اتصال»، «شعار»، «رسوم»، «طباعة فاتورة»)، أو أرسل سؤالك لفريق EL GOLEA عبر زر «إرسال للدعم البشري» في الأسفل وسنرد عليك في تذكرة خاصة.',
  en: 'I could not find a confirmed answer in the platform knowledge base. Try rewording (e.g. "offline", "logo", "tuition", "print invoice"), or send your question to the EL GOLEA team with the human support button below — we will reply in a private ticket.',
  fr: 'Je n\'ai pas trouvé de réponse confirmée dans la base de connaissances. Reformulez (ex. « hors ligne », « logo », « scolarité », « imprimer ») ou envoyez votre question à l\'équipe EL GOLEA via le bouton support ci-dessous.',
};

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, '') // Arabic harakat
    .replace(/[إأآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u0640]/g, '');
}

export function searchKnowledgeBase(message, lang = 'ar') {
  const text = normalize(message);
  if (!text.trim()) return null;
  let best = null;
  for (const entry of KB) {
    let hits = 0;
    for (const kw of entry.keywords) {
      if (text.includes(normalize(kw))) hits++;
    }
    if (hits > 0 && (!best || hits > best.hits)) best = { entry, hits };
  }
  if (!best) return null;
  const confidence = Math.min(0.95, 0.55 + 0.15 * best.hits);
  const loc = lang === 'en' || lang === 'fr' ? lang : 'ar';
  return {
    key: best.entry.key,
    confidence: Math.round(confidence * 100) / 100,
    answer: best.entry.answer[loc] || best.entry.answer.ar,
    hits: best.hits,
  };
}

export function resolveAiProvider() {
  const endpoint = String(process.env.AI_SUPPORT_ENDPOINT || '').trim();
  const apiKey = String(process.env.AI_SUPPORT_API_KEY || '').trim();
  return endpoint ? { endpoint, apiKey } : null;
}

/**
 * Answers a support question.
 * Provider first (when configured) with KB context; KB fallback; honest
 * escalation suggestion when nothing matches. Never fabricates a source.
 */
export async function answerSupportQuestion({ message, lang = 'ar', context = {}, fetchImpl = fetch } = {}) {
  const kb = searchKnowledgeBase(message, lang);
  const provider = resolveAiProvider();

  if (provider) {
    try {
      const controller = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined;
      const res = await fetchImpl(provider.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(provider.apiKey ? { Authorization: `Bearer ${provider.apiKey}` } : {}),
        },
        body: JSON.stringify({
          message: String(message || ''),
          lang,
          context,
          knowledgeBase: kb ? { topic: kb.key, answer: kb.answer } : null,
        }),
        signal: controller,
      });
      if (res && res.ok) {
        const data = await res.json();
        const answer = String(data?.answer || '').trim();
        if (answer) {
          return {
            answer,
            source: 'ai_provider',
            mode: 'ai_provider',
            confidence: 0.9,
            topic: kb?.key || null,
            suggestEscalation: false,
          };
        }
      }
    } catch {
      // Provider unreachable/misconfigured — fall through to the knowledge base.
    }
  }

  if (kb) {
    return {
      answer: kb.answer,
      source: 'knowledge_base',
      mode: 'knowledge_base',
      confidence: kb.confidence,
      topic: kb.key,
      suggestEscalation: kb.confidence < 0.6,
    };
  }

  const loc = lang === 'en' || lang === 'fr' ? lang : 'ar';
  return {
    answer: FALLBACK[loc],
    source: 'none',
    mode: provider ? 'ai_provider' : 'knowledge_base',
    confidence: 0,
    topic: null,
    suggestEscalation: true,
  };
}

export function createSupportTicket(store, { tenantId, userEmail, userRole = '', category, message, transcript = [], context = {} }) {
  ensureSupportStore(store);
  const now = new Date().toISOString();
  const ticket = {
    id: `sup-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    tenantId,
    userEmail: String(userEmail || ''),
    userRole: String(userRole || ''),
    category: SUPPORT_CATEGORIES.includes(category) ? category : 'question',
    message: String(message || '').slice(0, 4000),
    transcript: Array.isArray(transcript) ? transcript.slice(-20) : [],
    context: context && typeof context === 'object' ? context : {},
    status: 'open',
    resolutionNote: '',
    createdAt: now,
    updatedAt: now,
  };
  store.supportTickets.unshift(ticket);
  return ticket;
}

export function listSupportTickets(store, tenantId, { allTenants = false } = {}) {
  ensureSupportStore(store);
  const list = allTenants
    ? [...store.supportTickets]
    : store.supportTickets.filter((t) => t.tenantId === tenantId);
  return list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export function updateSupportTicket(store, ticketId, patch = {}) {
  ensureSupportStore(store);
  const ticket = store.supportTickets.find((t) => t.id === ticketId);
  if (!ticket) return null;
  if (SUPPORT_STATUSES.includes(patch.status)) ticket.status = patch.status;
  if (patch.resolutionNote !== undefined) ticket.resolutionNote = String(patch.resolutionNote).slice(0, 1000);
  ticket.updatedAt = new Date().toISOString();
  return ticket;
}
