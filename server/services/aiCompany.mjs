/**
 * EL GOLEA CLOUD — Phase 8H: Local AI Company (agent control plane)
 * --------------------------------------------------------------------------
 * The owner's "local AI company": a small ops organization of specialist
 * agents that watches over the platform — health, errors, tickets, sync,
 * growth, improvement ideas — and files actionable findings for the EL GOLEA
 * HQ team (Launch Center). Phase 1 skills are DETERMINISTIC (no LLM needed):
 * they run on the server today inside the platform store. When an LLM
 * endpoint is provisioned (8G provider hook, or a small local model on the
 * future Acer server), the same agents/skills gain reasoning — the registry,
 * findings queue and UI do not change.
 *
 * Guardrail respected: no local model runtime is assumed on the 8GB Acer
 * (`localOllamaAllowedNow: false` stands) — agents here are software workers.
 */
import { summarizeFinance, findPromoOpportunities } from './pricing.mjs';

export const AI_FINDING_STATUSES = ['new', 'acknowledged', 'resolved', 'dismissed'];
export const AI_SEVERITIES = ['info', 'warning', 'critical'];

export const AI_AGENT_SEEDS = [
  {
    id: 'health-watcher',
    nameAr: 'مراقب الصحة',
    nameEn: 'Health Watcher',
    roleAr: 'يراقب مؤشرات المنصة: التذاكر الحرجة، فشل المزامنة، الأحداث الأمنية، الإشعارات الفاشلة',
    roleEn: 'Watches platform signals: critical tickets, sync failures, security events, failed notifications',
    skills: ['platform_health'],
  },
  {
    id: 'error-hunter',
    nameAr: 'صائد الأخطاء',
    nameEn: 'Error Hunter',
    roleAr: 'يجمع الأدلة على الأخطاء: تذاكر المشاكل المفتوحة، عمليات مزامنة فاشلة، أحداث أمنية حديثة',
    roleEn: 'Hunts evidence of errors: open problem tickets, failed sync ops, recent security events',
    skills: ['error_discovery'],
  },
  {
    id: 'ticket-triager',
    nameAr: 'فارز التذاكر',
    nameEn: 'Ticket Triager',
    roleAr: 'يطابق التذاكر المفتوحة مع قاعدة المعرفة ويقترح الإجابة/الموضوع لكل تذكرة',
    roleEn: 'Matches open tickets against the knowledge base and proposes an answer/topic per ticket',
    skills: ['ticket_triage'],
  },
  {
    id: 'sync-guardian',
    nameAr: 'حارس المزامنة',
    nameEn: 'Sync Guardian',
    roleAr: 'يراقب صحة مزامنة الأجهزة: عمليات فاشلة، تكرارات محاولات، توزيع المصادر (ويب/سطح مكتب/جوال)',
    roleEn: 'Guards device sync health: failed operations, retry storms, source distribution (web/desktop/mobile)',
    skills: ['sync_guardian'],
  },
  {
    id: 'growth-analyst',
    nameAr: 'محلل النمو',
    nameEn: 'Growth Analyst',
    roleAr: 'يتابع نمو المؤسسات: تجارب جارية، حسابات معلقة، حالات الاشتراكات',
    roleEn: 'Tracks business growth: active trials, suspended accounts, subscription states',
    skills: ['growth_watch'],
  },
  {
    id: 'improvement-scout',
    nameAr: 'كاشف التحسينات',
    nameEn: 'Improvement Scout',
    roleAr: 'يستخرج اقتراحات الزبائن من التذاكر ويرصد الأنماط المتكررة لتطوير المنصة',
    roleEn: 'Mines customer suggestions from tickets and spots recurring patterns for platform improvement',
    skills: ['improvement_mining'],
  },
  {
    id: 'finance-economist',
    nameAr: 'الخبير المالي والاقتصادي',
    nameEn: 'Finance Economist',
    roleAr: 'يحسب إيرادات المنصة (MRR/ARR/ARPU)، يراقب الاشتراكات المنتهية والمتأخرة، ويقيس التصاق الإضافات المدفوعة',
    roleEn: 'Computes platform revenue (MRR/ARR/ARPU), watches expiring and past-due subscriptions, measures paid add-on attach',
    skills: ['finance_watch'],
  },
  {
    id: 'offers-promoter',
    nameAr: 'خبير العروض والترويجات',
    nameEn: 'Offers & Promotions Expert',
    roleAr: 'يرصد فرص تحويل التجارب واسترجاع المتوقفين وترقية الزبائن بالإضافات، ويقترح أكواد خصم بأرقام دقيقة',
    roleEn: 'Spots trial conversions, win-backs and add-on upsells, and proposes discount codes with exact numbers',
    skills: ['promo_watch'],
  },
];

export function ensureAiCompanyStore(store) {
  store.aiAgents = Array.isArray(store.aiAgents) ? store.aiAgents : [];
  store.aiFindings = Array.isArray(store.aiFindings) ? store.aiFindings : [];
  return store;
}

export function ensureAiAgents(store) {
  ensureAiCompanyStore(store);
  const now = new Date().toISOString();
  for (const seed of AI_AGENT_SEEDS) {
    if (!store.aiAgents.some((a) => a.id === seed.id)) {
      store.aiAgents.push({
        ...seed,
        status: 'idle',
        enabled: true,
        lastRunAt: null,
        lastStatus: '',
        findingsTotal: 0,
        lastFindingsCount: 0,
        createdAt: now,
      });
    }
  }
  // Wave 8Y: backfill enablement for agents seeded before per-agent pause existed.
  for (const a of store.aiAgents) {
    if (a.enabled === undefined) a.enabled = true;
    if (a.lastFindingsCount === undefined) a.lastFindingsCount = 0;
  }
  return store.aiAgents;
}

function finding(agent, skillId, severity, titleAr, titleEn, detailAr, detailEn, entityRef = '') {
  return {
    id: `find-${Date.now()}-${Math.floor(100 + Math.random() * 899)}-${Math.floor(10 + Math.random() * 89)}`,
    agentId: agent.id,
    skillId,
    severity,
    titleAr,
    titleEn,
    detailAr,
    detailEn,
    entityRef,
    status: 'new',
    createdAt: new Date().toISOString(),
  };
}

const within24h = (iso) => {
  const t = Date.parse(iso || '');
  return Number.isFinite(t) && Date.now() - t <= 86400000;
};

function recentFailedSync(store) {
  const receipts = Array.isArray(store.syncReceipts) ? store.syncReceipts : [];
  return receipts.filter((r) => r.status === 'failed' && within24h(r.createdAt));
}

function securityEvents24h(store) {
  const logs = Array.isArray(store.auditLogs) ? store.auditLogs : [];
  return logs.filter((l) => String(l.action || '').startsWith('security.') && within24h(l.createdAt));
}

function openTickets(store, category) {
  const tickets = Array.isArray(store.supportTickets) ? store.supportTickets : [];
  return tickets.filter(
    (t) => (t.status === 'open' || t.status === 'in_progress') && (!category || t.category === category)
  );
}

/* ---------------- Skills (deterministic workers) ---------------- */

const SKILLS = {
  platform_health(store, agent) {
    const out = [];
    const problems = openTickets(store, 'problem');
    const failedSync = recentFailedSync(store);
    const security = securityEvents24h(store);
    const failedNotif = (Array.isArray(store.notificationOutbox) ? store.notificationOutbox : []).filter(
      (n) => n.status === 'failed'
    );
    if (problems.length > 0) {
      out.push(
        finding(
          agent, 'platform_health',
          problems.length >= 5 ? 'critical' : 'warning',
          `تذاكر مشاكل نشطة: ${problems.length}`,
          `Active problem tickets: ${problems.length}`,
          `لدى المنصة ${problems.length} تذكرة مشكل مفتوحة/قيد المعالجة (الأحدث: ${problems[0]?.id || '—'}). راجِعها في قسم تذاكر الدعم.`,
          `The platform has ${problems.length} open/in-progress problem ticket(s) (latest: ${problems[0]?.id || '—'}). Review them in Support Tickets.`,
          problems[0]?.id || ''
        )
      );
    }
    if (failedSync.length > 2) {
      out.push(
        finding(
          agent, 'platform_health', 'warning',
          `فشل مزامنة مرتفع: ${failedSync.length} في آخر 24 ساعة`,
          `Elevated sync failures: ${failedSync.length} in 24h`,
          `آخر العمليات الفاشلة: ${failedSync.slice(0, 3).map((r) => r.clientOpId).join(', ')}. تحقق من حارس المزامنة.`,
          `Latest failed ops: ${failedSync.slice(0, 3).map((r) => r.clientOpId).join(', ')}. See Sync Guardian.`,
          failedSync[0]?.clientOpId || ''
        )
      );
    }
    if (security.length > 0) {
      out.push(
        finding(
          agent, 'platform_health',
          security.length >= 5 ? 'critical' : 'warning',
          `أحداث أمنية في آخر 24 ساعة: ${security.length}`,
          `Security events in the last 24h: ${security.length}`,
          `أحدث حدث: ${security[0]?.action} (${security[0]?.createdAt}). راجِع سجل التدقيق.`,
          `Latest event: ${security[0]?.action} (${security[0]?.createdAt}). Review the audit log.`,
          security[0]?.action || ''
        )
      );
    }
    if (failedNotif.length > 0) {
      out.push(
        finding(
          agent, 'platform_health', 'warning',
          `إشعارات فاشلة: ${failedNotif.length}`,
          `Failed notifications: ${failedNotif.length}`,
          `رسائل فشل إرسالها عبر WhatsApp/SMS. تحقق من تهيئة البوابة في مركز الإطلاق.`,
          `Messages failed to send over WhatsApp/SMS. Check gateway configuration in the Launch Center.`,
          ''
        )
      );
    }
    if (out.length === 0) {
      out.push(
        finding(
          agent, 'platform_health', 'info',
          'المنصة بصحة جيدة',
          'Platform healthy',
          'لا توجد إشارات خطرة: لا تذاكر مشاكل مفتوحة، لا فشل مزامنة حديث، لا أحداث أمنية، لا إشعارات فاشلة.',
          'No danger signals: no open problem tickets, no recent sync failures, no security events, no failed notifications.',
          ''
        )
      );
    }
    return out;
  },

  error_discovery(store, agent) {
    const out = [];
    const problems = openTickets(store, 'problem');
    if (problems.length > 0) {
      out.push(
        finding(
          agent, 'error_discovery', 'warning',
          `أدلة أخطاء: ${problems.length} تذكرة مشكل`,
          `Error evidence: ${problems.length} problem ticket(s)`,
          problems.slice(0, 3).map((t) => `• ${t.id}: ${String(t.message).slice(0, 120)}`).join('\n'),
          problems.slice(0, 3).map((t) => `• ${t.id}: ${String(t.message).slice(0, 120)}`).join('\n'),
          problems[0]?.id || ''
        )
      );
    }
    const failedSync = recentFailedSync(store);
    if (failedSync.length > 0) {
      out.push(
        finding(
          agent, 'error_discovery', 'warning',
          `عمليات فاشلة تحتاج تحقيقاً: ${failedSync.length}`,
          `Failed operations to investigate: ${failedSync.length}`,
          failedSync.slice(0, 3).map((r) => `• ${r.clientOpId} (${r.kind}): ${r.error || '—'}`).join('\n'),
          failedSync.slice(0, 3).map((r) => `• ${r.clientOpId} (${r.kind}): ${r.error || '—'}`).join('\n'),
          failedSync[0]?.clientOpId || ''
        )
      );
    }
    const security = securityEvents24h(store);
    if (security.length > 0) {
      out.push(
        finding(
          agent, 'error_discovery', 'critical',
          `محاولات أمنية مرصودة: ${security.length}`,
          `Security attempts observed: ${security.length}`,
          security.slice(0, 3).map((l) => `• ${l.action} — ${l.summaryAr || l.summaryEn || ''}`).join('\n'),
          security.slice(0, 3).map((l) => `• ${l.action} — ${l.summaryEn || l.summaryAr || ''}`).join('\n'),
          security[0]?.action || ''
        )
      );
    }
    return out;
  },

  ticket_triage(store, agent) {
    const open = openTickets(store);
    if (!open.length) return [];
    const lines = open.slice(0, 5).map((t) => `• ${t.id} [${t.category}] ${String(t.message).slice(0, 100)}`);
    return [
      finding(
        agent, 'ticket_triage', 'info',
        `${open.length} تذكرة بانتظار الفرز/الرد`,
        `${open.length} ticket(s) awaiting triage/reply`,
        `أحدث التذاكر:\n${lines.join('\n')}\n\nتلميح: اسأل مساعد الدعم الذكي (8G) بنص التذكرة لاقتراح الإجابة من قاعدة المعرفة قبل الرد البشري.`,
        `Latest tickets:\n${lines.join('\n')}\n\nTip: ask the Support AI (8G) with the ticket text to get a KB answer suggestion before replying.`,
        open[0]?.id || ''
      ),
    ];
  },

  sync_guardian(store, agent) {
    const receipts = Array.isArray(store.syncReceipts) ? store.syncReceipts : [];
    const failed = receipts.filter((r) => r.status === 'failed');
    const bySource = {};
    for (const r of receipts) bySource[r.source || 'api'] = (bySource[r.source || 'api'] || 0) + 1;
    const out = [];
    if (failed.length > 0) {
      out.push(
        finding(
          agent, 'sync_guardian', 'warning',
          `عمليات مزامنة فاشلة: ${failed.length}`,
          `Failed sync operations: ${failed.length}`,
          `أمثلة: ${failed.slice(0, 3).map((r) => `${r.clientOpId}: ${r.error || '—'}`).join(' | ')}. الأجهزة المعنية ستحتاج تصحيحاً وإعادة محاولة.`,
          `Samples: ${failed.slice(0, 3).map((r) => `${r.clientOpId}: ${r.error || '—'}`).join(' | ')}. Affected devices need a fix and retry.`,
          failed[0]?.clientOpId || ''
        )
      );
    }
    const sourcesLine = Object.entries(bySource).map(([k, v]) => `${k}: ${v}`).join(' · ') || '—';
    out.push(
      finding(
        agent, 'sync_guardian', 'info',
        'خريطة مصادر المزامنة',
        'Sync source map',
        `إجمالي الوصولات: ${receipts.length} — التوزيع حسب الجهاز: ${sourcesLine}.`,
        `Total receipts: ${receipts.length} — by device source: ${sourcesLine}.`,
        ''
      )
    );
    return out;
  },

  growth_watch(store, agent) {
    const tenants = (Array.isArray(store.tenants) ? store.tenants : []).filter((t) => t.id !== 'tnt-founder');
    const counts = {};
    for (const t of tenants) counts[t.subscriptionStatus || 'active'] = (counts[t.subscriptionStatus || 'active'] || 0) + 1;
    const out = [];
    const trials = tenants.filter((t) => (t.subscriptionStatus || '') === 'trial');
    if (trials.length > 0) {
      out.push(
        finding(
          agent, 'growth_watch', 'info',
          `${trials.length} مؤسسة في التجربة`,
          `${trials.length} tenant(s) on trial`,
          `تابع تحويلها لاشتراكات مدفوعة: ${trials.slice(0, 5).map((t) => t.orgNameAr || t.id).join('، ')}.`,
          `Follow up on conversion: ${trials.slice(0, 5).map((t) => t.orgNameAr || t.id).join(', ')}.`,
          trials[0]?.id || ''
        )
      );
    }
    const suspended = tenants.filter((t) => ['suspended', 'past_due', 'cancelled'].includes(t.subscriptionStatus || ''));
    if (suspended.length > 0) {
      out.push(
        finding(
          agent, 'growth_watch', 'warning',
          `${suspended.length} مؤسسة باشتراك متوقف/متأخر`,
          `${suspended.length} tenant(s) suspended/past due`,
          `تواصل معها قبل فقدانها: ${suspended.slice(0, 5).map((t) => t.orgNameAr || t.id).join('، ')}.`,
          `Reach out before churn: ${suspended.slice(0, 5).map((t) => t.orgNameAr || t.id).join(', ')}.`,
          suspended[0]?.id || ''
        )
      );
    }
    out.push(
      finding(
        agent, 'growth_watch', 'info',
        `قاعدة العملاء: ${tenants.length} مؤسسة`,
        `Customer base: ${tenants.length} tenant(s)`,
        `التوزيع: ${Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(' · ') || '—'}.`,
        `Distribution: ${Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(' · ') || '—'}.`,
        ''
      )
    );
    return out;
  },

  improvement_mining(store, agent) {
    const suggestions = openTickets(store, 'suggestion');
    if (!suggestions.length) return [];
    const lines = suggestions.slice(0, 5).map((t) => `• ${t.id}: ${String(t.message).slice(0, 120)}`);
    return [
      finding(
        agent, 'improvement_mining',
        suggestions.length >= 3 ? 'warning' : 'info',
        `${suggestions.length} اقتراح تحسين من الزبائن`,
        `${suggestions.length} customer improvement suggestion(s)`,
        `أحدث الاقتراحات:\n${lines.join('\n')}${suggestions.length >= 3 ? '\n\nتكرار الاقتراحات إشارة قوية لأولوية تطوير قادمة.' : ''}`,
        `Latest suggestions:\n${lines.join('\n')}${suggestions.length >= 3 ? '\n\nRepeated suggestions are a strong signal for the next development priority.' : ''}`,
        suggestions[0]?.id || ''
      ),
    ];
  },

  finance_watch(store, agent) {
    const fin = summarizeFinance(store);
    const fmt = (n) => Number(n || 0).toLocaleString('en-US');
    const out = [];
    const attachLine = Object.entries(fin.addonAttach).map(([k, v]) => `${k}: ${v}`).join(' · ') || '—';
    out.push(
      finding(
        agent, 'finance_watch', 'info',
        `لقطة مالية: إيرادات شهرية ${fmt(fin.mrrDzd)} دج`,
        `Finance snapshot: MRR ${fmt(fin.mrrDzd)} DZD`,
        `الملخص:\n• إيرادات شهرية متكررة (MRR): ${fmt(fin.mrrDzd)} دج · سنوي (ARR): ${fmt(fin.arrDzd)} دج\n• متوسط الإيراد لكل زبون دافع (ARPU): ${fmt(fin.arpuDzd)} دج · زبائن دافعون: ${fin.payingCount} · تجارب: ${fin.trialCount} (قيمة محتملة ${fmt(fin.trialPotentialMrrDzd)} دج/شهر)\n• إيرادات الإضافات المدفوعة: ${fmt(fin.addonRevenueMrrDzd)} دج/شهر · خصومات الترويجات: ${fmt(fin.promoDiscountMrrDzd)} دج/شهر\n• التصاق الإضافات: ${attachLine}\n• أكبر زبون يمثل ${fin.topTenantSharePercent}% من الإيرادات.`,
        `Summary:\n• MRR: ${fmt(fin.mrrDzd)} DZD · ARR: ${fmt(fin.arrDzd)} DZD\n• ARPU: ${fmt(fin.arpuDzd)} DZD · paying tenants: ${fin.payingCount} · trials: ${fin.trialCount} (potential ${fmt(fin.trialPotentialMrrDzd)} DZD/mo)\n• Paid add-on revenue: ${fmt(fin.addonRevenueMrrDzd)} DZD/mo · promo discounts: ${fmt(fin.promoDiscountMrrDzd)} DZD/mo\n• Add-on attach: ${attachLine}\n• Top tenant share: ${fin.topTenantSharePercent}% of revenue.`,
        ''
      )
    );
    const pastDue = fin.rows.filter((r) => r.status === 'past_due');
    if (pastDue.length > 0) {
      const atRisk = pastDue.reduce((s2, r) => s2 + r.monthlyDzd, 0);
      out.push(
        finding(
          agent, 'finance_watch', atRisk >= 10000 ? 'critical' : 'warning',
          `اشتراكات متأخرة الدفع: ${fmt(atRisk)} دج/شهر معرّضة للخطر`,
          `Past-due subscriptions: ${fmt(atRisk)} DZD/mo at risk`,
          `المؤسسات المتأخرة:\n${pastDue.slice(0, 5).map((r) => `• ${r.orgNameAr} — ${fmt(r.monthlyDzd)} دج/شهر`).join('\n')}\nإجراء مقترح: تذكير بالدفع + عرض استرجاع (انظر خبير العروض).`,
          `Past-due tenants:\n${pastDue.slice(0, 5).map((r) => `• ${r.orgNameEn} — ${fmt(r.monthlyDzd)} DZD/mo`).join('\n')}\nSuggested action: payment reminder + win-back offer (see Offers agent).`,
          pastDue[0].tenantId
        )
      );
    }
    const expiring = fin.expiringSoon.filter((e) => e.status === 'active' || e.status === 'past_due');
    if (expiring.length > 0) {
      out.push(
        finding(
          agent, 'finance_watch', 'warning',
          `إيرادات تنتهي خلال 30 يوماً: ${fmt(fin.expiringRevenueDzd)} دج/شهر`,
          `Revenue expiring within 30 days: ${fmt(fin.expiringRevenueDzd)} DZD/mo`,
          `${expiring.slice(0, 5).map((e) => `• ${e.orgNameAr} — ينتهي بعد ${e.daysLeft} يوم (${fmt(e.monthlyDzd)} دج/شهر)`).join('\n')}\nبادر بتجديدها قبل الانتهاء.`,
          `${expiring.slice(0, 5).map((e) => `• ${e.orgNameEn} — ends in ${e.daysLeft} day(s) (${fmt(e.monthlyDzd)} DZD/mo)`).join('\n')}\nRenew before expiry.`,
          expiring[0].tenantId
        )
      );
    }
    if (fin.topTenantSharePercent >= 60 && fin.payingCount >= 2) {
      out.push(
        finding(
          agent, 'finance_watch', 'warning',
          `تركّز الإيرادات: زبون واحد = ${fin.topTenantSharePercent}% من MRR`,
          `Revenue concentration: one tenant = ${fin.topTenantSharePercent}% of MRR`,
          'فقدان أكبر زبون سيضرب الإيرادات مباشرة. ركّز على تجديد عقده وتوسيع قاعدة الزبائن.',
          'Losing the top tenant would hit revenue directly. Secure its renewal and grow the base.',
          ''
        )
      );
    }
    return out;
  },

  promo_watch(store, agent) {
    const opp = findPromoOpportunities(store);
    const fmt = (n) => Number(n || 0).toLocaleString('en-US');
    const out = [];
    if (opp.trialConversions.length > 0) {
      const urgent = opp.trialConversions.some((c) => c.daysLeft <= 7);
      out.push(
        finding(
          agent, 'promo_watch', urgent ? 'warning' : 'info',
          `فرصة تحويل تجارب: ${opp.trialConversions.length} تجربة تنتهي قريباً`,
          `Trial conversion opportunity: ${opp.trialConversions.length} expiring trial(s)`,
          `اقتراح: كود ${opp.trialConversions[0].suggestedCode} (−${opp.trialConversions[0].suggestedPercent}%) لتسريع التحويل:\n${opp.trialConversions.slice(0, 5).map((c) => `• ${c.orgNameAr} — باقي ${c.daysLeft} يوم`).join('\n')}\nأنشئ الكود من لوحة العروض أدناه بعد موافقتك.`,
          `Suggestion: code ${opp.trialConversions[0].suggestedCode} (−${opp.trialConversions[0].suggestedPercent}%) to speed conversion:\n${opp.trialConversions.slice(0, 5).map((c) => `• ${c.orgNameEn} — ${c.daysLeft} day(s) left`).join('\n')}\nCreate the code in the Promotions panel below once approved.`,
          opp.trialConversions[0].tenantId
        )
      );
    }
    if (opp.winbacks.length > 0) {
      out.push(
        finding(
          agent, 'promo_watch', 'warning',
          `عرض استرجاع: ${opp.winbacks.length} مؤسسة متوقفة/متأخرة`,
          `Win-back offer: ${opp.winbacks.length} stopped/past-due tenant(s)`,
          `اقتراح: كود ${opp.winbacks[0].suggestedCode} (−${opp.winbacks[0].suggestedPercent}%) مع رسالة تذكير:\n${opp.winbacks.slice(0, 5).map((w) => `• ${w.orgNameAr} (${w.status})`).join('\n')}`,
          `Suggestion: code ${opp.winbacks[0].suggestedCode} (−${opp.winbacks[0].suggestedPercent}%) with a reminder message:\n${opp.winbacks.slice(0, 5).map((w) => `• ${w.orgNameEn} (${w.status})`).join('\n')}`,
          opp.winbacks[0].tenantId
        )
      );
    }
    if (opp.upsells.length > 0) {
      out.push(
        finding(
          agent, 'promo_watch', 'info',
          `فرصة ترقية بالإضافات: ${opp.upsells.length} زبون دافع بلا إضافات`,
          `Add-on upsell: ${opp.upsells.length} paying tenant(s) without add-ons`,
          `إضافات مقترحة حسب نشاط كل زبون (تُحسب كنسبة من سعر خطته):\n${opp.upsells.slice(0, 5).map((u) => `• ${u.orgNameAr} (${u.planCode}) ← ${u.addonNameAr} +${u.addonPercent}% ≈ +${fmt(u.extraMonthlyDzd)} دج/شهر`).join('\n')}\nفعّلها من قسم التسعير بعد موافقة الزبون.`,
          `Suggested add-ons by tenant activity (billed as % of plan price):\n${opp.upsells.slice(0, 5).map((u) => `• ${u.orgNameEn} (${u.planCode}) ← ${u.addonNameEn} +${u.addonPercent}% ≈ +${fmt(u.extraMonthlyDzd)} DZD/mo`).join('\n')}\nActivate them in the Pricing section after customer approval.`,
          opp.upsells[0].tenantId
        )
      );
    }
    if (opp.expiredPromosToRenew.length > 0) {
      out.push(
        finding(
          agent, 'promo_watch', 'info',
          `عروض منتهية ناجحة تستحق التجديد: ${opp.expiredPromosToRenew.length}`,
          `Successful expired promos to renew: ${opp.expiredPromosToRenew.length}`,
          `${opp.expiredPromosToRenew.slice(0, 5).map((pr) => `• ${pr.code} (−${pr.percent}%) — استعمالات سابقة: ${pr.uses}`).join('\n')}\nجدّدها من لوحة العروض إن بقي العرض مناسباً.`,
          `${opp.expiredPromosToRenew.slice(0, 5).map((pr) => `• ${pr.code} (−${pr.percent}%) — past uses: ${pr.uses}`).join('\n')}\nRenew it in the Promotions panel if still relevant.`,
          opp.expiredPromosToRenew[0].code
        )
      );
    }
    if (out.length === 0) {
      out.push(
        finding(
          agent, 'promo_watch', 'info',
          'لا فرص ترويجية عاجلة الآن',
          'No urgent promotions right now',
          'لا تجارب قاربة على الانتهاء، لا اشتراكات متوقفة، وكل الزبائن الدافعين لديهم إضافات مفعّلة أو خطط مناسبة.',
          'No trials near expiry, no stopped subscriptions, and paying tenants already carry add-ons or fit their plans.',
          ''
        )
      );
    }
    return out;
  },
};

/* ---------------- Cycle runner + findings admin ---------------- */

export function runAgentCycle(store, { agentId = null } = {}) {
  ensureAiAgents(store);
  // Wave 8Y: cycle-all respects per-agent enablement (paused agents are
  // skipped and reported); an explicit agentId run is operator intent.
  const all = agentId ? store.aiAgents.filter((a) => a.id === agentId) : [...store.aiAgents];
  if (agentId && all.length === 0) {
    return { error: 'agent_not_found', agentsRun: 0, findingsCreated: 0, findings: [], skippedDisabled: [] };
  }
  const skippedDisabled = [];
  const targets = [];
  for (const a of all) {
    if (!agentId && a.enabled === false) skippedDisabled.push(a.id);
    else targets.push(a);
  }
  const created = [];
  for (const agent of targets) {
    agent.status = 'running';
    let producedCount = 0;
    for (const skillId of agent.skills) {
      const skill = SKILLS[skillId];
      if (!skill) continue;
      const produced = skill(store, agent) || [];
      for (const f of produced) {
        store.aiFindings.unshift(f);
        created.push(f);
        producedCount += 1;
        agent.findingsTotal = Number(agent.findingsTotal || 0) + 1;
      }
    }
    agent.status = 'idle';
    agent.lastRunAt = new Date().toISOString();
    agent.lastStatus = 'ok';
    agent.lastFindingsCount = producedCount;
  }
  return { agentsRun: targets.length, findingsCreated: created.length, findings: created, skippedDisabled };
}

export function setAgentEnabled(store, agentId, enabled) {
  ensureAiAgents(store);
  const agent = store.aiAgents.find((a) => a.id === agentId);
  if (!agent) return null;
  agent.enabled = Boolean(enabled);
  return agent;
}

export function summarizeAgents(store) {
  ensureAiAgents(store);
  const newByAgent = new Map();
  for (const f of store.aiFindings) {
    if (f.status === 'new') newByAgent.set(f.agentId, (newByAgent.get(f.agentId) || 0) + 1);
  }
  return store.aiAgents.map((a) => ({
    ...a,
    enabled: a.enabled !== false,
    findingsNew: newByAgent.get(a.id) || 0,
  }));
}

/* Wave 8Y scheduler config: AI_COMPANY_SCHEDULE_MINUTES>0 enables a periodic
   enabled-agents cycle (0/unset = off; deterministic skills are cheap, but
   auto-running reviewers is an operator choice, never a silent default). */
export function getAgentScheduleConfig() {
  const raw = Number.parseInt(String(process.env.AI_COMPANY_SCHEDULE_MINUTES || '0'), 10);
  const minutes = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 1440) : 0;
  return { enabled: minutes > 0, intervalMinutes: minutes, intervalMs: minutes * 60000 };
}

export function runScheduledCycle(store) {
  const result = runAgentCycle(store, { agentId: null });
  store.aiCompanyMeta = {
    ...(store.aiCompanyMeta && typeof store.aiCompanyMeta === 'object' ? store.aiCompanyMeta : {}),
    lastScheduledRunAt: new Date().toISOString(),
    lastScheduledAgentsRun: result.agentsRun,
    lastScheduledFindingsCreated: result.findingsCreated,
    lastScheduledSkippedDisabled: result.skippedDisabled || [],
  };
  return result;
}

/**
 * Phase 8I: when a cloud AI provider is configured, ask it to triage the
 * newest open tickets (summary + suggested reply) and file the suggestions
 * as findings of the Ticket Triager agent. Deterministic cycle stays pure;
 * this enrichment is additive and failure-silent (no provider → 0).
 */
export async function enrichFindingsWithAi(store, { providerConfig = null, fetchImpl, maxTickets = 5 } = {}) {
  if (!providerConfig || !providerConfig.apiKey) return 0;
  const { callAiProvider } = await import('./aiProvider.mjs');
  ensureAiAgents(store);
  const agent = store.aiAgents.find((a) => a.id === 'ticket-triager') || store.aiAgents[0];
  if (!agent) return 0;
  const open = (Array.isArray(store.supportTickets) ? store.supportTickets : [])
    .filter((t) => t.status === 'open' || t.status === 'in_progress')
    .slice(0, maxTickets);
  let created = 0;
  for (const ticket of open) {
    const called = await callAiProvider(
      providerConfig,
      {
        message: `Summarize this support ticket in one line and suggest a short reply (same language as the ticket): ${String(ticket.message || '').slice(0, 500)}`,
        lang: ticket.context?.lang || 'ar',
        context: { screen: ticket.context?.screen || '', category: ticket.category },
      },
      fetchImpl ? { fetchImpl } : {}
    );
    if (called.ok) {
      store.aiFindings.unshift(
        finding(
          agent, 'ai_triage', 'info',
          `اقتراح ذكاء سحابي لتذكرة ${ticket.id}`,
          `Cloud-AI suggestion for ticket ${ticket.id}`,
          called.answer.slice(0, 1200),
          called.answer.slice(0, 1200),
          ticket.id
        )
      );
      agent.findingsTotal = Number(agent.findingsTotal || 0) + 1;
      created++;
    }
  }
  return created;
}

export function listAiFindings(store, { status = null, limit = 100 } = {}) {
  ensureAiCompanyStore(store);
  let list = [...store.aiFindings].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  if (status && AI_FINDING_STATUSES.includes(status)) list = list.filter((f) => f.status === status);
  return list.slice(0, Math.max(1, Math.min(500, Number(limit) || 100)));
}

export function updateAiFinding(store, findingId, patch = {}) {
  ensureAiCompanyStore(store);
  const item = store.aiFindings.find((f) => f.id === findingId);
  if (!item) return null;
  if (AI_FINDING_STATUSES.includes(patch.status)) item.status = patch.status;
  item.updatedAt = new Date().toISOString();
  return item;
}
