import crypto from 'node:crypto';

/**
 * EL GOLEA CLOUD — Phase 5 Operations, Notifications, SaaS Invoicing & Acer Diagnostics Engine
 */

export function syncTenantOperationalNotifications(store, tenantId) {
  store.bizflowNotifications = store.bizflowNotifications || [];
  const nowIso = new Date().toISOString();

  function pushUnique(key, payload) {
    const exists = store.bizflowNotifications.some(
      (n) => n.tenantId === tenantId && n.dedupeKey === key
    );
    if (exists) return;
    store.bizflowNotifications.unshift({
      id: `ntf-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
      tenantId,
      dedupeKey: key,
      severity: payload.severity || 'info',
      category: payload.category || 'ops',
      titleAr: payload.titleAr,
      titleFr: payload.titleFr || payload.titleEn,
      titleEn: payload.titleEn,
      messageAr: payload.messageAr,
      messageEn: payload.messageEn,
      targetTab: payload.targetTab || 'dashboard',
      read: false,
      createdAt: nowIso,
    });
  }

  // 1. Low stock alert
  const lowStock = (store.retailProducts || []).filter(
    (p) => p.tenantId === tenantId && Number(p.stock || 0) <= Number(p.minStockAlert || 5)
  );
  if (lowStock.length > 0) {
    pushUnique(`low-stock-${lowStock.length}`, {
      severity: 'warning',
      category: 'inventory',
      titleAr: `تنبيه مخزون: ${lowStock.length} أصناف شارفت على النفاد`,
      titleEn: `Inventory Alert: ${lowStock.length} low-stock SKUs`,
      messageAr: `أصناف تحتاج إعادة تزويد: ${lowStock.slice(0, 3).map((p) => p.nameAr).join('، ')}`,
      messageEn: `Items needing restock: ${lowStock.slice(0, 3).map((p) => p.nameEn || p.nameAr).join(', ')}`,
      targetTab: 'retail',
    });
  }

  // 2. Ready phone repairs
  const readyRepairs = (store.bizflowPhoneRepairs || []).filter(
    (r) => r.tenantId === tenantId && r.status === 'ready'
  );
  if (readyRepairs.length > 0) {
    pushUnique(`repairs-ready-${readyRepairs.length}`, {
      severity: 'info',
      category: 'repairs',
      titleAr: `ورشة الصيانة: ${readyRepairs.length} أجهزة جاهزة للتسليم`,
      titleEn: `Repair Workshop: ${readyRepairs.length} devices ready for pickup`,
      messageAr: `تواصل مع الزبائن لتسليم الأجهزة وإصدار فواتير الصيانة (${readyRepairs.map((r) => r.ticketNo).slice(0, 3).join('، ')})`,
      messageEn: `Notify customers for pickup & invoice issuance (${readyRepairs.map((r) => r.ticketNo).slice(0, 3).join(', ')})`,
      targetTab: 'retail',
    });
  }

  // 3. Overdue installments
  const overdueInst = (store.bizflowInstallments || []).filter(
    (i) => i.tenantId === tenantId && i.status === 'overdue'
  );
  if (overdueInst.length > 0) {
    pushUnique(`inst-overdue-${overdueInst.length}`, {
      severity: 'critical',
      category: 'installments',
      titleAr: `متابعة تحصيل: ${overdueInst.length} عقود تقسيط متأخرة`,
      titleEn: `Collection Alert: ${overdueInst.length} overdue installment plans`,
      messageAr: 'يمكنك تشغيل سير العمل الآلي لفتح تذاكر كونسيرج VIP للمتابعة الفورية',
      messageEn: 'Run your AI Builder automated workflow to open VIP concierge tickets immediately',
      targetTab: 'ai_builder',
    });
  }

  // 4. Trial expiry alert (<= 7 days)
  const tenant = (store.tenants || []).find((t) => t.id === tenantId);
  if (tenant?.subscriptionStatus === 'trial' && tenant?.trialEndsAt) {
    const daysLeft = Math.ceil((new Date(tenant.trialEndsAt).getTime() - Date.now()) / 86400000);
    if (daysLeft <= 7) {
      pushUnique(`trial-expiring-${daysLeft}`, {
        severity: daysLeft <= 2 ? 'critical' : 'warning',
        category: 'billing',
        titleAr: `اشتراك تجريبي: متبقي ${Math.max(0, daysLeft)} أيام على انتهاء الفترة`,
        titleEn: `Trial Lifecycle: ${Math.max(0, daysLeft)} days remaining`,
        messageAr: 'جدّد اشتراكك الآن عبر Chargily Pay (CIB / الذهبية) لتفادي وضع القراءة فقط',
        messageEn: 'Renew via Chargily Pay (CIB / Edahabia) or Stripe to avoid read-only suspension',
        targetTab: 'cloud',
      });
    }
  }
}

export function pushTenantNotification(store, tenantId, payload) {
  store.bizflowNotifications = store.bizflowNotifications || [];
  const item = {
    id: `ntf-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    tenantId,
    dedupeKey: payload.dedupeKey || `manual-${Date.now()}`,
    severity: payload.severity || 'info',
    category: payload.category || 'ops',
    titleAr: String(payload.titleAr || 'إشعار تشغيلي جديد').trim(),
    titleFr: String(payload.titleFr || payload.titleEn || 'Notification').trim(),
    titleEn: String(payload.titleEn || 'New Operational Alert').trim(),
    messageAr: String(payload.messageAr || '').trim(),
    messageEn: String(payload.messageEn || payload.messageAr || '').trim(),
    targetTab: payload.targetTab || 'dashboard',
    read: false,
    createdAt: new Date().toISOString(),
  };
  store.bizflowNotifications.unshift(item);
  return item;
}

export function buildSaasSubscriptionInvoice(store, tenantId, paymentTx) {
  const tenant = (store.tenants || []).find((t) => t.id === tenantId);
  const settings = (store.tenantSettings || {})[tenantId] || {};
  const tx = paymentTx || {
    id: `sim-${Date.now()}`,
    tenantId,
    orgNameAr: tenant?.orgNameAr || '',
    orgNameEn: tenant?.orgNameEn || '',
    invoiceNo: `INV-SAAS-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    planCode: tenant?.planCode || 'VIP_RETAIL',
    gateway: tenant?.paymentProvider || 'chargily',
    billingCycle: 'monthly',
    amountUsd: 89,
    amountDzd: 12500,
    currency: 'DZD',
    status: tenant?.subscriptionStatus === 'trial' ? 'trial' : 'paid',
    mode: 'sandbox',
    gatewayRef: `ref_${String(tenantId).slice(-8)}`,
    createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };
  const plan =
    (store.plans || []).find((p) => p.code === tx.planCode) ||
    (store.plans || []).find((p) => p.id === tx.planCode) || {
      code: tx.planCode || 'VIP_RETAIL',
      nameAr: 'باقة EL GOLEA CLOUD VIP',
      nameEn: 'EL GOLEA CLOUD VIP Plan',
    };

  const tvaRate = Number(tenant?.tvaRate ?? 19);
  const taxLabel = tenant?.taxLabel || 'TVA';
  const useDzd = (tx.currency || 'DZD') === 'DZD';
  const totalTtc = useDzd ? Number(tx.amountDzd || 12500) : Number(tx.amountUsd || 89);
  const subtotalHt = Math.round((totalTtc / (1 + tvaRate / 100)) * 100) / 100;
  const tvaAmount = Math.round((totalTtc - subtotalHt) * 100) / 100;

  return {
    invoiceNumber: tx.invoiceNo || `INV-SAAS-${new Date().getFullYear()}-001`,
    issuedAt: tx.createdAt || new Date().toISOString().slice(0, 10),
    status: tx.status || 'paid',
    mode: tx.mode || 'sandbox',
    seller: {
      nameAr: 'EL GOLEA CLOUD — منصة السحابة متعددة التطبيقات (BizFlow VIP)',
      nameFr: 'EL GOLEA CLOUD — Plateforme SaaS Multi-Applications',
      nameEn: 'EL GOLEA CLOUD — Multi-App SaaS Platform',
      addressAr: 'القليعة / غرداية، الجزائر',
      addressEn: 'El Goléa / Ghardaïa, Algeria',
      nif: '001916100000099',
      rc: '16/00-0000099B26',
      nis: '191610000099',
      ai: '16010000099',
      email: 'contact@elgoleacloud.dz',
    },
    buyer: {
      tenantId,
      orgNameAr: settings.storeNameAr || tenant?.orgNameAr || tx.orgNameAr || '',
      orgNameFr: tenant?.orgNameFr || tx.orgNameAr || '',
      orgNameEn: settings.storeNameEn || tenant?.orgNameEn || tx.orgNameEn || '',
      nif: tenant?.nif || settings.storeTaxId || '—',
      rc: tenant?.rc || settings.storeRc || '—',
      nis: tenant?.nis || '—',
      ai: tenant?.ai || '—',
      countryCode: tenant?.countryCode || 'DZ',
      address: tenant?.address || settings.storeAddressAr || 'الجزائر',
      email: tx.customerEmail || '',
    },
    plan: {
      code: plan.code,
      nameAr: plan.nameAr,
      nameEn: plan.nameEn,
      billingCycle: tx.billingCycle || 'monthly',
      gateway: tx.gateway || 'chargily',
      gatewayRef: tx.gatewayRef || '—',
    },
    lineItems: [
      {
        descriptionAr: `اشتراك منصة EL GOLEA CLOUD (${plan.nameAr}) — دورة ${tx.billingCycle === 'yearly' ? 'سنوية' : 'شهرية'}`,
        descriptionEn: `EL GOLEA CLOUD Subscription (${plan.nameEn}) — ${tx.billingCycle === 'yearly' ? 'Annual' : 'Monthly'} Cycle`,
        qty: 1,
        unitPriceHt: subtotalHt,
        totalHt: subtotalHt,
      },
    ],
    currency: useDzd ? 'DZD' : 'USD',
    taxLabel,
    tvaRate,
    subtotalHt,
    tvaAmount,
    totalTtc,
    legalMentionAr:
      tenant?.countryCode === 'DZ'
        ? 'فاتورة اشتراك SaaS رسمية محررة وفق التشريع الجزائري — تُسدد عبر Chargily Pay (CIB / الذهبية) أو Stripe'
        : `Official SaaS Subscription Invoice (${taxLabel} ${tvaRate}%) — Paid via ${tx.gateway}`,
  };
}

export function computeOnboardingChecklistScore(store, tenantId) {
  const tenant = (store.tenants || []).find((t) => t.id === tenantId);
  const settings = (store.tenantSettings || {})[tenantId] || {};
  const branches = (store.branches || []).filter((b) => b.organizationId === tenantId);
  const members = (store.organizationMemberships || []).filter((m) => m.organizationId === tenantId && m.status !== 'removed');
  const apps = (store.tenantAppSubscriptions || []).filter((a) => a.organizationId === tenantId && a.status !== 'cancelled');
  const sales = (store.retailSales || []).filter((s) => s.tenantId === tenantId);
  const reports = (store.bizflowCustomReports || []).filter((r) => r.tenantId === tenantId);

  const items = [
    {
      id: 'legal',
      done: Boolean(tenant?.nif && tenant?.rc),
      labelAr: 'استكمال المعرفات القانونية (NIF / RC / TVA)',
      labelEn: 'Complete Legal Identifiers (NIF / RC / TVA)',
      tab: 'organization',
    },
    {
      id: 'branch',
      done: branches.length >= 1,
      labelAr: 'تفعيل الفرع الرئيسي وهيكل الفروع',
      labelEn: 'Configure Main Branch & Locations',
      tab: 'organization',
    },
    {
      id: 'apps',
      done: apps.length >= 1,
      labelAr: 'تفعيل تطبيقات المؤسسة من متجر EL GOLEA CLOUD',
      labelEn: 'Provision Organization Apps from Marketplace',
      tab: 'marketplace',
    },
    {
      id: 'team',
      done: members.length >= 1,
      labelAr: 'إضافة فريق العمل وضبط صلاحيات RBAC',
      labelEn: 'Invite Team Members & Configure RBAC',
      tab: 'organization',
    },
    {
      id: 'sales',
      done: sales.length >= 1,
      labelAr: 'تسجيل أول فاتورة تجارية / عملية بيع POS',
      labelEn: 'Record First POS Sale / Commercial Invoice',
      tab: 'retail',
    },
    {
      id: 'ai_custom',
      done: reports.length >= 1,
      labelAr: 'تفعيل تقرير مخصص أو سير عمل آلي في AI Builder',
      labelEn: 'Create a Custom Report or Workflow in AI Builder',
      tab: 'ai_builder',
    },
  ];
  const completed = items.filter((i) => i.done).length;
  return {
    scorePct: Math.round((completed / items.length) * 100),
    completed,
    total: items.length,
    items,
    storeNameConfigured: Boolean(settings.storeNameAr || tenant?.orgNameAr),
  };
}

export function buildAcerDiagnostics(store, tenantId) {
  const mem = process.memoryUsage();
  const rssMb = Math.round((mem.rss / 1024 / 1024) * 10) / 10;
  const heapUsedMb = Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10;
  const uptimeSec = Math.round(process.uptime());
  const tenant = (store.tenants || []).find((t) => t.id === tenantId);
  const onboarding = computeOnboardingChecklistScore(store, tenantId);

  const tablesCount = 27;
  const rlsPolicyCount = 24;

  return {
    hostProfile: {
      targetMachine: 'Acer Server (8GB RAM / 128GB SSD — El Goléa / Ghardaïa)',
      nodeVersion: process.version,
      rssMb,
      heapUsedMb,
      ramHeadroomSafe: rssMb < 1024,
      uptimeSec,
      legacySchoolServerIsolated: true,
      localOllamaAllowedNow: false,
      caddySslPattern: '*.elgoleacloud.dz',
      tailscaleReady: true,
    },
    database: {
      orm: 'Drizzle ORM + node-postgres (PostgreSQL 16)',
      schemaTables: tablesCount,
      rlsPolicyCount,
      rlsReady: true,
      backupScript: 'scripts/backup-offsite.sh',
      monitorScript: 'scripts/acer-health-monitor.sh',
    },
    organization: {
      id: tenantId,
      nameAr: tenant?.orgNameAr || '',
      nameEn: tenant?.orgNameEn || '',
      planCode: tenant?.planCode || '',
      subscriptionStatus: tenant?.subscriptionStatus || 'active',
      isolationTier: tenant?.isolationTier || 'shared_rls',
      countryCode: tenant?.countryCode || 'DZ',
    },
    onboarding,
    generatedAt: new Date().toISOString(),
  };
}

export function buildTenantBackupSnapshot(store, authCtx) {
  const isHq = authCtx.tenant.id === 'tnt-founder' && authCtx.user.role === 'founder';
  const orgId = authCtx.tenant.id;

  const scopeList = (arr, key = 'tenantId') =>
    (arr || []).filter((item) => {
      if (isHq) return true;
      return (item[key] || item.organizationId) === orgId;
    });

  const payload = {
    platform: 'EL GOLEA CLOUD — BizFlow VIP',
    schemaVersion: store.schemaVersion || 8,
    exportedAt: new Date().toISOString(),
    scope: isHq ? 'platform_full_hq' : 'tenant_isolated',
    tenantId: orgId,
    exportedBy: { id: authCtx.user.id, email: authCtx.user.email, role: authCtx.user.role },
    data: {
      organization: (store.tenants || []).filter((t) => (isHq ? true : t.id === orgId)),
      settings: isHq ? store.tenantSettings || {} : { [orgId]: (store.tenantSettings || {})[orgId] || {} },
      branches: (store.branches || []).filter((b) => (isHq ? true : b.organizationId === orgId)),
      memberships: (store.organizationMemberships || []).filter((m) => (isHq ? true : m.organizationId === orgId)),
      tenantAppSubscriptions: (store.tenantAppSubscriptions || []).filter((a) => (isHq ? true : a.organizationId === orgId)),
      retailProducts: scopeList(store.retailProducts),
      retailSales: scopeList(store.retailSales),
      bizflowQuotes: scopeList(store.bizflowQuotes),
      bizflowPurchases: scopeList(store.bizflowPurchases),
      bizflowInstallments: scopeList(store.bizflowInstallments),
      bizflowPhoneRepairs: scopeList(store.bizflowPhoneRepairs),
      bizflowStockMovements: scopeList(store.bizflowStockMovements),
      bizflowCustomReports: scopeList(store.bizflowCustomReports),
      bizflowWorkflows: scopeList(store.bizflowWorkflows),
      bizflowNotifications: scopeList(store.bizflowNotifications),
      aiSandboxProposals: scopeList(store.aiSandboxProposals),
      clients: scopeList(store.clients),
      accountingEntries: scopeList(store.accountingEntries),
      schoolStudents: scopeList(store.schoolStudents),
      clinicAppointments: scopeList(store.clinicAppointments),
      auditLogs: (store.auditLogs || []).filter((a) => (isHq ? true : a.organizationId === orgId)),
    },
  };

  const serialized = JSON.stringify(payload);
  const checksumSha256 = crypto.createHash('sha256').update(serialized).digest('hex');
  const sizeKb = Math.round((Buffer.byteLength(serialized, 'utf8') / 1024) * 10) / 10;

  return {
    snapshotId: `snap-${orgId}-${Date.now()}`,
    filename: `elgolea-backup-${orgId}-${new Date().toISOString().slice(0, 10)}.json`,
    scope: payload.scope,
    tenantId: orgId,
    checksumSha256,
    sizeKb,
    createdAt: payload.exportedAt,
    payload,
  };
}
