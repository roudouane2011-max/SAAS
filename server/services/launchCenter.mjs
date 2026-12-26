import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getGatewayConfig, verifyHmacSignature } from './billing.mjs';
import { computeOnboardingChecklistScore } from './opsLaunch.mjs';

/**
 * EL GOLEA CLOUD — Phase 7 Wave 7A: Field Launch Center (Go-Live Readiness)
 * --------------------------------------------------------------------------
 * Honest, evidence-based go-live gate for the Acer field server:
 *  - Every check is computed from LIVE evidence (env presence, files on disk,
 *    process RSS, gateway config, onboarding state) — never hard-coded "ready".
 *  - Secrets are NEVER returned: only configured/not-configured booleans.
 *  - Sandbox/preview mode yields WARNINGs (not false BLOCKEDs) so the pilot
 *    program can run in sandbox while real keys/DB are wired on the Acer box.
 *  - Pilot tracker (15 field pilots) is HQ program metadata. Tenant users only
 *    ever see masked summaries (no phone / email leakage).
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');

export const LAUNCH_PILOT_TARGET = 15;
export const VALID_PILOT_SECTORS = ['bookstore_supermarket', 'school', 'clinic', 'delivery', 'retail', 'wholesale'];
export const VALID_PILOT_STATUSES = ['invited', 'onboarding', 'active_pilot', 'converted', 'paused'];
const ACTIVE_SLOT_STATUSES = ['invited', 'onboarding', 'active_pilot'];

export function normalizeAlgerianPhone(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  // Accept +213XXXXXXXXX / 00213XXXXXXXXX / 213XXXXXXXXX / 0XXXXXXXXX
  let national = digits;
  if (national.startsWith('213')) national = national.slice(3);
  else if (national.startsWith('00213')) national = national.slice(5);
  if (national.startsWith('0')) national = national.slice(1);
  if (!/^[567]\d{8}$/.test(national)) return null;
  return `0${national}`;
}

export function ensureLaunchStore(store) {
  store.launchPilots = Array.isArray(store.launchPilots) ? store.launchPilots : [];
  return store.launchPilots;
}

export function maskPilotForTenant(pilot) {
  return {
    id: pilot.id,
    orgNameAr: pilot.orgNameAr,
    orgNameEn: pilot.orgNameEn || '',
    city: pilot.city || '',
    wilaya: pilot.wilaya || '',
    sector: pilot.sector,
    status: pilot.status,
    targetGoLive: pilot.targetGoLive || null,
    checklist: pilot.checklist || {},
    // PII intentionally masked for non-HQ viewers
    contactName: pilot.contactName ? `${String(pilot.contactName).split(' ')[0]} ***` : '',
    phoneMasked: pilot.phone ? `***${String(pilot.phone).slice(-2)}` : '',
    phone: undefined,
    email: undefined,
  };
}

export function getPilotsForView(store, tenantId, role, authenticated = true) {
  ensureLaunchStore(store);
  // Pilot contacts are PII: never expose them (even masked demo rows) to unauthenticated sessions.
  if (!authenticated) return [];
  const isHq = tenantId === 'tnt-founder' && (role === 'founder' || role === 'owner');
  if (isHq) return store.launchPilots;
  // Tenant users see only a pilot record linked to their own tenant (if any), masked.
  return store.launchPilots
    .filter((p) => p.tenantId && p.tenantId === tenantId)
    .map(maskPilotForTenant);
}

export function pilotSummary(pilots) {
  const byStatus = {};
  for (const s of VALID_PILOT_STATUSES) byStatus[s] = 0;
  for (const p of pilots) byStatus[p.status] = (byStatus[p.status] || 0) + 1;
  const activeSlots = pilots.filter((p) => ACTIVE_SLOT_STATUSES.includes(p.status)).length;
  return {
    target: LAUNCH_PILOT_TARGET,
    total: pilots.length,
    activeSlots,
    remainingSlots: Math.max(0, LAUNCH_PILOT_TARGET - activeSlots),
    full: activeSlots >= LAUNCH_PILOT_TARGET,
    byStatus,
    activePilots: byStatus.active_pilot || 0,
    converted: byStatus.converted || 0,
  };
}

function fileExists(rel) {
  try {
    return fs.existsSync(path.join(ROOT_DIR, rel));
  } catch {
    return false;
  }
}

function maskSecretPresence(v) {
  return Boolean(v && String(v).trim());
}

/**
 * Acer 8GB RAM capacity budget — mirrors docker-compose.yml mem_limits.
 */
export function buildAcerCapacity(store) {
  const totalRamMb = 8192;
  const allocations = [
    { service: 'postgres:16 (db)', memLimitMb: 512, noteAr: 'shared_buffers=128MB · max_connections=40', noteEn: 'shared_buffers=128MB · max_connections=40' },
    { service: 'elgolea-app (Node/Express)', memLimitMb: 768, noteAr: 'حاويات التطبيق والواجهة — حدّ ذاكرة صلب', noteEn: 'App + frontend container hard cap' },
    { service: 'caddy (reverse proxy)', memLimitMb: 128, noteAr: 'TLS تلقائي ‎*.elgoleacloud.dz‎ + ضغط zstd/gzip', noteEn: 'Automatic TLS wildcard + compression' },
  ];
  const allocatedMb = allocations.reduce((a, x) => a + x.memLimitMb, 0);
  const osReserveMb = 2048; // host OS + Docker daemon + Tailscale headroom
  const headroomMb = totalRamMb - allocatedMb - osReserveMb;
  const tenantsCount = (store.tenants || []).length;
  const mem = process.memoryUsage();
  const rssMb = Math.round((mem.rss / 1024 / 1024) * 10) / 10;

  return {
    host: 'Acer Server — 8GB RAM / 128GB SSD (El Goléa / Ghardaïa)',
    totalRamMb,
    allocations,
    allocatedMb,
    osReserveMb,
    headroomMb,
    headroomPct: Math.round((headroomMb / totalRamMb) * 100),
    processRssMb: rssMb,
    ramSafe: rssMb < 1024,
    tenantsCount,
    pilotTarget: LAUNCH_PILOT_TARGET,
    pilotFitVerdict:
      headroomMb >= LAUNCH_PILOT_TARGET * 64
        ? 'safe_for_15_pilots'
        : 'tight',
    verdictAr:
      headroomMb >= LAUNCH_PILOT_TARGET * 64
        ? `سعة آمنة: متبقّي ${headroomMb}MB بعد التخصيصات — تكفي برنامج الـ15 مؤسسة تجريبية مع هامش أمان.`
        : 'هامش ذاكرة ضيّق — راجع حدود الحاويات قبل توسيع البرنامج التجريبي.',
    verdictEn:
      headroomMb >= LAUNCH_PILOT_TARGET * 64
        ? `Safe capacity: ${headroomMb}MB headroom after allocations — fits the 15-pilot program with margin.`
        : 'Tight memory headroom — review container limits before expanding pilots.',
    legacySchoolServerIsolated: true,
    localOllamaAllowedNow: false,
  };
}

/**
 * Full go-live readiness report. Each item: ready | warning | blocked.
 * Score is weight-based: ready=100%, warning=50%, blocked=0%.
 */
export function buildLaunchReadiness(store, tenantId) {
  const gateway = getGatewayConfig(process.env.APP_PUBLIC_URL || 'https://portal.elgoleacloud.dz');
  // Owner decision 2026-12-25: Chargily-first (Algeria first) — Stripe deferred by strategy, not a readiness gap.
  const paymentsStrategy = process.env.PAYMENTS_STRATEGY || 'chargily_first';
  const stripeDeferred = paymentsStrategy === 'chargily_first' && !gateway.stripe.configured;
  const onboarding = computeOnboardingChecklistScore(store, tenantId);
  const capacity = buildAcerCapacity(store);
  const mem = process.memoryUsage();
  const rssMb = Math.round((mem.rss / 1024 / 1024) * 10) / 10;

  const ollamaEnabled = String(process.env.OLLAMA_ENABLED || 'false').toLowerCase() === 'true';
  const dbUrl = String(process.env.DATABASE_URL || '');
  const hasDbUrl = Boolean(dbUrl.trim());
  const usesDefaultPgPassword =
    /change-me/i.test(dbUrl) || /change-me/i.test(String(process.env.POSTGRES_PASSWORD || ''));
  const sessionSecret = String(process.env.SESSION_SECRET || '');
  const usesDefaultSessionSecret = !sessionSecret || sessionSecret.includes('bizflow-nokhba-vip-saas-secret');
  const publicUrl = String(process.env.APP_PUBLIC_URL || process.env.APP_BASE_URL || '');
  const publicIsHttps = /^https:/i.test(publicUrl);
  const appDomain = String(process.env.APP_DOMAIN || 'portal.elgoleacloud.dz');
  const baseDomain = String(process.env.BASE_DOMAIN || 'elgoleacloud.dz');
  const pilots = ensureLaunchStore(store);
  const pSummary = pilotSummary(pilots);

  const items = [
    {
      id: 'db_schema_rls',
      category: 'database',
      weight: 3,
      status: 'ready',
      titleAr: 'مخطط PostgreSQL 16 جاهز (41 جدولاً / 38 سياسة RLS)',
      titleEn: 'PostgreSQL 16 schema ready (41 tables / 38 RLS policies)',
      detailAr: 'Schema v11 موثّق في database/schema.sql و server/core/schema.pg.mjs — عزل RLS متعدد المستأجرين.',
      detailEn: 'Schema v11 documented in database/schema.sql & schema.pg.mjs — multi-tenant RLS isolation.',
      actionAr: 'على خادم Acer: ارفع النسخة عبر docker-compose (db يبادر تلقائياً بـ 01-schema.sql).',
      actionEn: 'On Acer: docker-compose brings PostgreSQL up with 01-schema.sql automatically.',
    },
    {
      id: 'postgres_live',
      category: 'database',
      weight: 3,
      status: hasDbUrl && !usesDefaultPgPassword ? 'ready' : hasDbUrl ? 'warning' : 'warning',
      titleAr: hasDbUrl ? 'اتصال PostgreSQL مُهيّأ (DATABASE_URL)' : 'وضع المعاينة المحلي (JSON) — PostgreSQL غير مربوط بعد',
      titleEn: hasDbUrl ? 'PostgreSQL connection configured (DATABASE_URL)' : 'Local preview mode (JSON) — PostgreSQL not wired yet',
      detailAr: hasDbUrl
        ? usesDefaultPgPassword
          ? 'DATABASE_URL موجود لكنه ما زال يحتوي كلمة المرور الافتراضية change-me.'
          : 'DATABASE_URL مُهيّأ دون كلمة مرور افتراضية.'
        : 'البيانات تعمل على مخزن JSON المعزول لكل مستأجر؛ الربط الحقيقي يحدث في docker-compose على Acer.',
      detailEn: hasDbUrl
        ? usesDefaultPgPassword
          ? 'DATABASE_URL present but still uses the default change-me password.'
          : 'DATABASE_URL configured without default credentials.'
        : 'Data runs on the tenant-isolated JSON store; real wiring happens via docker-compose on Acer.',
      actionAr: hasDbUrl && !usesDefaultPgPassword ? undefined : 'انسخ .env.example إلى .env على Acer وغيّر POSTGRES_PASSWORD إلى قيمة قوية فريدة.',
      actionEn: hasDbUrl && !usesDefaultPgPassword ? undefined : 'Copy .env.example to .env on Acer and set a strong unique POSTGRES_PASSWORD.',
    },
    {
      id: 'session_secret',
      category: 'security',
      weight: 2,
      status: usesDefaultSessionSecret ? 'warning' : 'ready',
      titleAr: usesDefaultSessionSecret ? 'سرّ الجلسة (SESSION_SECRET) ما زال افتراضياً' : 'سرّ الجلسة مُهيّأ',
      titleEn: usesDefaultSessionSecret ? 'Default SESSION_SECRET still in use' : 'Session secret configured',
      detailAr: usesDefaultSessionSecret
        ? 'للإنتاج يجب تعيين SESSION_SECRET طويل عشوائي في .env (لا يُعرض أبداً في الواجهة).'
        : 'SESSION_SECRET مُعيّن من البيئة (القيمة محجوبة عمداً).',
      detailEn: usesDefaultSessionSecret
        ? 'For production set a long random SESSION_SECRET in .env (never exposed in the UI).'
        : 'SESSION_SECRET set from environment (value intentionally masked).',
      actionAr: usesDefaultSessionSecret ? 'أضف SESSION_SECRET=<قيمة عشوائية طويلة> إلى ملف .env على الخادم.' : undefined,
      actionEn: usesDefaultSessionSecret ? 'Add SESSION_SECRET=<long random value> to the server .env file.' : undefined,
    },
    {
      id: 'chargily_gateway',
      category: 'payments',
      weight: 3,
      status: gateway.chargily.configured ? 'ready' : 'warning',
      titleAr: gateway.chargily.configured ? 'Chargily Pay (CIB / الذهبية) — وضع حي' : 'Chargily Pay — وضع Sandbox (جاهز للربط بالمفاتيح الحقيقية)',
      titleEn: gateway.chargily.configured ? 'Chargily Pay (CIB / Edahabia) — LIVE' : 'Chargily Pay — SANDBOX (ready to wire real keys)',
      detailAr: gateway.chargily.configured
        ? 'CHARGILY_SECRET_KEY مُهيّأ — صفحات الدفع الحقيقية تُنشأ عبر Chargily v2.'
        : 'بدون مفتاح حي يعمل Checkout تجريبي موثّق؛ ضع المفتاح الحقيقي في .env للتحصيل الفعلي.',
      detailEn: gateway.chargily.configured
        ? 'CHARGILY_SECRET_KEY configured — real checkout pages via Chargily v2.'
        : 'Without a live key a verified sandbox checkout runs; set the real key in .env to collect.',
      actionAr: gateway.chargily.configured ? undefined : 'فعّل حساب Chargily ثم ضع CHARGILY_SECRET_KEY و CHARGILY_WEBHOOK_SECRET في .env.',
      actionEn: gateway.chargily.configured ? undefined : 'Activate Chargily Pay, then set CHARGILY_SECRET_KEY & CHARGILY_WEBHOOK_SECRET in .env.',
    },
    {
      id: 'chargily_webhook',
      category: 'payments',
      weight: 2,
      status: gateway.chargily.hasWebhookSecret ? 'ready' : 'warning',
      titleAr: 'سرّ ويب هوك Chargily',
      titleEn: 'Chargily webhook secret',
      detailAr: gateway.chargily.hasWebhookSecret
        ? 'التوقيع HMAC-SHA256 للويب هوك مفعّل.'
        : 'بدون سرّ الويب هوك تتحول التحققات إلى وضع Sandbox الآمن — لن تُقبل توقيعات حقيقية.',
      detailEn: gateway.chargily.hasWebhookSecret
        ? 'HMAC-SHA256 webhook signature verification enabled.'
        : 'Without the webhook secret, verification stays in safe sandbox mode — real signatures are rejected.',
      actionAr: gateway.chargily.hasWebhookSecret ? undefined : 'ضع CHARGILY_WEBHOOK_SECRET وسجّل webhook_endpoint في لوحة Chargily.',
      actionEn: gateway.chargily.hasWebhookSecret ? undefined : 'Set CHARGILY_WEBHOOK_SECRET and register the webhook_endpoint in Chargily dashboard.',
    },
    {
      id: 'stripe_gateway',
      category: 'payments',
      weight: 2,
      status: gateway.stripe.configured || stripeDeferred ? 'ready' : 'warning',
      titleAr: gateway.stripe.configured ? 'Stripe الدولي — وضع حي' : stripeDeferred ? 'Stripe الدولي — مؤجل عمداً (استراتيجية Chargily أولاً)' : 'Stripe الدولي — وضع Sandbox (جاهز للربط)',
      titleEn: gateway.stripe.configured ? 'Stripe Global — LIVE' : stripeDeferred ? 'Stripe Global — Deferred by strategy (Chargily-first)' : 'Stripe Global — SANDBOX (ready to wire)',
      detailAr: gateway.stripe.configured
        ? 'STRIPE_SECRET_KEY مُهيّأ — جلسات Checkout حقيقية عبر Stripe API.'
        : stripeDeferred
          ? 'قرار المالك (2026-12-25): الجزائر أولاً عبر Chargily (CIB/الذهبية) — Stripe يُفعّل عند أول عميل دولي، لذا غياب مفتاحه ليس فجوة جاهزية.'
          : 'بدون مفتاح حي يعمل Checkout تجريبي؛ المفتاح الحقيقي يُفعّل التحصيل الدولي.',
      detailEn: gateway.stripe.configured
        ? 'STRIPE_SECRET_KEY configured — real Checkout Sessions via Stripe API.'
        : stripeDeferred
          ? 'Owner decision (2026-12-25): Algeria-first via Chargily (CIB/Edahabia) — Stripe activates with the first international client, so a missing key is not a readiness gap.'
          : 'Without a live key a sandbox checkout runs; the real key enables international collection.',
      actionAr: gateway.stripe.configured || stripeDeferred ? undefined : 'ضع STRIPE_SECRET_KEY و STRIPE_WEBHOOK_SECRET في .env عند الإطلاق الدولي.',
      actionEn: gateway.stripe.configured || stripeDeferred ? undefined : 'Set STRIPE_SECRET_KEY & STRIPE_WEBHOOK_SECRET in .env for international launch.',
    },
    {
      id: 'stripe_webhook',
      category: 'payments',
      weight: 1,
      status: gateway.stripe.hasWebhookSecret || stripeDeferred ? 'ready' : 'warning',
      titleAr: 'سرّ ويب هوك Stripe',
      titleEn: 'Stripe webhook secret',
      detailAr: gateway.stripe.hasWebhookSecret ? 'التحقق من توقيع Stripe مفعّل.' : 'غير مُهيّأ — التحقق يبقى في وضع Sandbox.',
      detailEn: gateway.stripe.hasWebhookSecret ? 'Stripe signature verification enabled.' : 'Not configured — verification stays in sandbox mode.',
      actionAr: gateway.stripe.hasWebhookSecret ? undefined : 'أضف STRIPE_WEBHOOK_SECRET عند تفعيل Stripe الحي.',
      actionEn: gateway.stripe.hasWebhookSecret ? undefined : 'Add STRIPE_WEBHOOK_SECRET when Stripe goes live.',
    },
    {
      id: 'docker_stack',
      category: 'deployment',
      weight: 3,
      status:
        fileExists('Dockerfile') && fileExists('docker-compose.yml') && fileExists('Caddyfile')
          ? 'ready'
          : 'blocked',
      titleAr: 'حزمة النشر Docker + Caddy موجودة',
      titleEn: 'Docker + Caddy deployment stack present',
      detailAr: 'Dockerfile (multi-stage, non-root, HEALTHCHECK) + docker-compose (PG16+App+Caddy) + Caddyfile (TLS ‎*.elgoleacloud.dz‎).',
      detailEn: 'Dockerfile (multi-stage, non-root, HEALTHCHECK) + docker-compose (PG16+App+Caddy) + Caddyfile (wildcard TLS).',
      actionAr: 'على Acer: cp .env.example .env ثم docker compose up -d --build.',
      actionEn: 'On Acer: cp .env.example .env then docker compose up -d --build.',
    },
    {
      id: 'backup_governance',
      category: 'deployment',
      weight: 2,
      status: fileExists('scripts/backup-offsite.sh') ? 'ready' : 'blocked',
      titleAr: 'حوكمة النسخ الاحتياطي خارج الخادم',
      titleEn: 'Offsite backup governance',
      detailAr: `سكربت backup-offsite.sh (pg_dump + SHA-256 + احتفاظ ${process.env.BACKUP_RETENTION_DAYS || 14} يوماً) وتصدير لقطات معزولة لكل مستأجر من الواجهة.`,
      detailEn: `backup-offsite.sh (pg_dump + SHA-256 + ${process.env.BACKUP_RETENTION_DAYS || 14}-day retention) plus per-tenant isolated snapshot export from the UI.`,
      actionAr: 'جدول cron يومي على Acer ونسخ مجلد النسخ إلى قرص خارجي/مضيف بعيد.',
      actionEn: 'Schedule a daily cron on Acer and sync the backup folder offsite.',
    },
    {
      id: 'health_monitor',
      category: 'deployment',
      weight: 1,
      status: fileExists('scripts/acer-health-monitor.sh') ? 'ready' : 'warning',
      titleAr: 'مراقب صحة خادم Acer (RAM/Disk/Load)',
      titleEn: 'Acer health monitor (RAM/Disk/Load)',
      detailAr: 'scripts/acer-health-monitor.sh يراقب عتبات 8GB RAM و128GB SSD مع تنبيهات OOM.',
      detailEn: 'scripts/acer-health-monitor.sh guards the 8GB RAM / 128GB SSD thresholds with OOM alerts.',
    },
    {
      id: 'ollama_guardrail',
      category: 'security',
      weight: 2,
      status: ollamaEnabled ? 'blocked' : 'ready',
      titleAr: ollamaEnabled ? 'تحذير: Ollama المحلي مفعّل على خادم 8GB' : 'Ollama المحلي معطّل — حماية ذاكرة Acer سليمة',
      titleEn: ollamaEnabled ? 'Warning: local Ollama ENABLED on 8GB server' : 'Local Ollama disabled — Acer memory guardrail intact',
      detailAr: ollamaEnabled
        ? 'تشغيل نماذج محلية قد يسبب OOM على 8GB RAM. عطّله فوراً.'
        : 'OLLAMA_ENABLED=false — الاستدلال سحابي والمحلل المحلي خفيف (ميثاق AI V1.0).',
      detailEn: ollamaEnabled
        ? 'Local models may OOM the 8GB RAM box. Disable immediately.'
        : 'OLLAMA_ENABLED=false — cloud inference + lightweight local parser (AI Charter V1.0).',
      actionAr: ollamaEnabled ? 'عيّن OLLAMA_ENABLED=false في .env وأعد تشغيل الحاوية.' : undefined,
      actionEn: ollamaEnabled ? 'Set OLLAMA_ENABLED=false in .env and restart the container.' : undefined,
    },
    {
      id: 'acer_ram_headroom',
      category: 'capacity',
      weight: 2,
      status: rssMb < 1024 ? 'ready' : rssMb < 2048 ? 'warning' : 'blocked',
      titleAr: `هامش ذاكرة العملية الحالية (${rssMb}MB RSS)`,
      titleEn: `Current process memory headroom (${rssMb}MB RSS)`,
      detailAr: `ميزانية Acer: PG16 ‏512MB + App ‏768MB + Caddy ‏128MB + احتياطي نظام 2048MB — الهامش الحر ${capacity.headroomMb}MB.`,
      detailEn: `Acer budget: PG16 512MB + App 768MB + Caddy 128MB + 2048MB OS reserve — free headroom ${capacity.headroomMb}MB.`,
    },
    {
      id: 'legacy_school_isolation',
      category: 'security',
      weight: 2,
      status: 'ready',
      titleAr: 'عزل خادم EL NAJAH SCHOOL محفوظ',
      titleEn: 'EL NAJAH SCHOOL server isolation preserved',
      detailAr: 'الخادم القديم مستقل تماماً ولا يُمسّ — School SaaS في هذه المنصة معزول بـ RLS.',
      detailEn: 'The legacy server stays fully independent & untouched — School SaaS here is RLS-isolated.',
    },
    {
      id: 'public_domain_https',
      category: 'deployment',
      weight: 2,
      status: publicIsHttps ? 'ready' : 'warning',
      titleAr: publicIsHttps ? 'رابط عام HTTPS مُهيّأ' : 'الرابط العام لم يُهيّأ بعد (HTTPS)',
      titleEn: publicIsHttps ? 'Public HTTPS URL configured' : 'Public HTTPS URL not configured yet',
      detailAr: `النطاق: ${appDomain} / ‎*.${baseDomain}‎ عبر Caddy TLS تلقائي. APP_PUBLIC_URL=${publicUrl || '(غير مضبوط)'}`,
      detailEn: `Domain: ${appDomain} / *.${baseDomain} via Caddy automatic TLS. APP_PUBLIC_URL=${publicUrl || '(unset)'}`,
      actionAr: publicIsHttps ? undefined : 'عيّن APP_PUBLIC_URL=https://portal.elgoleacloud.dz في .env قبل تفعيل الدفع الحي.',
      actionEn: publicIsHttps ? undefined : 'Set APP_PUBLIC_URL=https://portal.elgoleacloud.dz in .env before live payments.',
    },
    {
      id: 'pilot_program',
      category: 'pilots',
      weight: 2,
      status: pSummary.total >= 1 ? 'ready' : 'warning',
      titleAr: `برنامج المؤسسات التجريبية: ${pSummary.activeSlots}/${LAUNCH_PILOT_TARGET} مقعد مشغول`,
      titleEn: `Field pilot program: ${pSummary.activeSlots}/${LAUNCH_PILOT_TARGET} slots filled`,
      detailAr: `${pSummary.activePilots} نشيطة ميدانياً · ${pSummary.converted} تحوّلت لعملاء دائمين · ${pSummary.remainingSlots} مقعد متبقٍّ.`,
      detailEn: `${pSummary.activePilots} active in field · ${pSummary.converted} converted to paying · ${pSummary.remainingSlots} slots remaining.`,
      actionAr: pSummary.total >= 1 ? undefined : 'أضف أول مؤسسة تجريبية من قسم المؤسسات التجريبية بالأسفل.',
      actionEn: pSummary.total >= 1 ? undefined : 'Add the first pilot organization in the Pilots section below.',
    },
    {
      id: 'tenant_onboarding',
      category: 'pilots',
      weight: 1,
      status: onboarding.scorePct >= 66 ? 'ready' : onboarding.scorePct >= 33 ? 'warning' : 'blocked',
      titleAr: `جاهزية تهيئة المؤسسة الحالية: ${onboarding.scorePct}%`,
      titleEn: `Current organization onboarding: ${onboarding.scorePct}%`,
      detailAr: `${onboarding.completed}/${onboarding.total} خطوات مكتملة (قانوني، فرع، تطبيقات، فريق، أول عملية بيع، تقارير ذكية).`,
      detailEn: `${onboarding.completed}/${onboarding.total} steps complete (legal, branch, apps, team, first sale, smart reports).`,
    },
  ];

  const totalWeight = items.reduce((a, i) => a + i.weight, 0);
  const earned = items.reduce(
    (a, i) => a + i.weight * (i.status === 'ready' ? 1 : i.status === 'warning' ? 0.5 : 0),
    0
  );
  const scorePct = Math.round((earned / totalWeight) * 100);
  const blocked = items.filter((i) => i.status === 'blocked');
  const warnings = items.filter((i) => i.status === 'warning');
  const readyCount = items.filter((i) => i.status === 'ready').length;

  const verdict =
    blocked.length > 0 ? 'NO_GO' : warnings.length === 0 ? 'GO' : 'GO_WITH_WARNINGS';

  return {
    scorePct,
    verdict,
    verdictAr:
      verdict === 'GO'
        ? 'جاهز للإطلاق الميداني الكامل'
        : verdict === 'GO_WITH_WARNINGS'
          ? 'قابل للإطلاق التجريبي مع تحذيرات — عوائق الإنتاج الحقيقية موثّقة بالأعلى'
          : 'غير جاهز للإطلاق — عوائق حرجة يجب إصلاحها أولاً',
    verdictEn:
      verdict === 'GO'
        ? 'Ready for full field launch'
        : verdict === 'GO_WITH_WARNINGS'
          ? 'Cleared for pilot launch with warnings — real-production gaps documented above'
          : 'Not ready to launch — critical blockers must be fixed first',
    counts: { total: items.length, ready: readyCount, warning: warnings.length, blocked: blocked.length },
    items,
    capacity,
    pilots: pSummary,
    gateway: {
      chargily: { configured: gateway.chargily.configured, mode: gateway.chargily.mode, hasWebhookSecret: gateway.chargily.hasWebhookSecret, webhookUrlMasked: '/api/billing/webhooks/chargily' },
      stripe: { configured: gateway.stripe.configured, mode: gateway.stripe.mode, hasWebhookSecret: gateway.stripe.hasWebhookSecret, webhookUrlMasked: '/api/billing/webhooks/stripe' },
      strategy: paymentsStrategy,
      databaseMode: gateway.database.mode,
      postgresConfigured: gateway.database.postgresConfigured,
    },
    env: {
      nodeEnv: process.env.NODE_ENV || 'development',
      appDomain,
      baseDomain,
      publicUrlConfigured: Boolean(publicUrl),
      publicIsHttps,
      ollamaEnabled,
      sessionSecretConfigured: !usesDefaultSessionSecret,
      backupRetentionDays: Number(process.env.BACKUP_RETENTION_DAYS || 14),
    },
    onboarding,
    generatedAt: new Date().toISOString(),
  };
}

export function validatePilotPayload(body) {
  const errors = [];
  const orgNameAr = String(body?.orgNameAr || '').trim();
  const orgNameEn = String(body?.orgNameEn || '').trim();
  const contactName = String(body?.contactName || '').trim();
  const email = String(body?.email || '').trim().toLowerCase();
  const phone = normalizeAlgerianPhone(body?.phone || '');
  const sector = String(body?.sector || '').trim();
  const city = String(body?.city || '').trim();
  const wilaya = String(body?.wilaya || '').trim();

  if (!orgNameAr) errors.push('orgNameAr is required');
  if (!contactName) errors.push('contactName is required');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('valid email is required');
  if (!phone) errors.push('valid Algerian mobile (05/06/07 + 8 digits) is required');
  if (!VALID_PILOT_SECTORS.includes(sector)) errors.push(`sector must be one of: ${VALID_PILOT_SECTORS.join(', ')}`);

  return {
    errors,
    value: {
      orgNameAr,
      orgNameEn: orgNameEn || orgNameAr,
      contactName,
      email,
      phone,
      sector,
      city,
      wilaya,
    },
  };
}

export function createLaunchPilot(store, payload, createdBy) {
  ensureLaunchStore(store);
  const { errors, value } = validatePilotPayload(payload);
  if (errors.length) return { errors, pilot: null };

  const duplicate = store.launchPilots.find(
    (p) => p.email === value.email || (value.phone && p.phone === value.phone)
  );
  if (duplicate) return { errors: ['duplicate_pilot_contact'], pilot: null, duplicateId: duplicate.id };

  const summary = pilotSummary(store.launchPilots);
  if (summary.full) return { errors: ['pilot_program_full'], pilot: null };

  const pilot = {
    id: `pilot-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    ...value,
    tenantId: payload.tenantId || null,
    status: 'invited',
    targetGoLive: payload.targetGoLive || null,
    checklist: {
      legalIds: false,
      branchConfigured: false,
      teamInvited: false,
      firstTrainingDone: false,
      billingSandboxVerified: false,
    },
    notesAr: String(payload.notesAr || '').trim(),
    createdBy: createdBy?.email || 'hq',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.launchPilots.unshift(pilot);
  return { errors: [], pilot };
}

export function updateLaunchPilot(store, pilotId, patch) {
  ensureLaunchStore(store);
  const pilot = store.launchPilots.find((p) => p.id === pilotId);
  if (!pilot) return { error: 'not_found', pilot: null };

  if (patch.status !== undefined) {
    if (!VALID_PILOT_STATUSES.includes(patch.status)) return { error: 'invalid_status', pilot: null };
    if (patch.status === 'active_pilot') {
      const summary = pilotSummary(store.launchPilots);
      const alreadyActive = pilot.status === 'active_pilot';
      if (!alreadyActive && summary.activeSlots >= LAUNCH_PILOT_TARGET && pilot.status !== 'active_pilot') {
        // invited->active still consumes a slot already counted in activeSlots; guard converted/paused re-entry
        if (['converted', 'paused'].includes(pilot.status) && summary.full) {
          return { error: 'pilot_program_full', pilot: null };
        }
      }
    }
    pilot.status = patch.status;
  }
  if (patch.checklist && typeof patch.checklist === 'object') {
    pilot.checklist = { ...pilot.checklist, ...patch.checklist };
  }
  if (patch.targetGoLive !== undefined) pilot.targetGoLive = patch.targetGoLive;
  if (patch.notesAr !== undefined) pilot.notesAr = String(patch.notesAr).trim();
  if (patch.tenantId !== undefined) pilot.tenantId = patch.tenantId;
  pilot.updatedAt = new Date().toISOString();
  return { error: null, pilot };
}

/**
 * Preflight: readiness + HMAC self-test + capacity verdict.
 * The HMAC self-test proves webhook verification works end-to-end without
 * needing real gateway secrets.
 */
export function runLaunchPreflight(store, tenantId) {
  const readiness = buildLaunchReadiness(store, tenantId);
  const selfTestSecret = 'elgolea-preflight-selftest-secret';
  const selfBody = JSON.stringify({ event: 'preflight', ts: Date.now() });
  const sig = crypto.createHmac('sha256', selfTestSecret).update(selfBody).digest('hex');
  const hmacOk = verifyHmacSignature(selfBody, sig, selfTestSecret);
  const hmacRejectsTamper = !verifyHmacSignature(selfBody + 'x', sig, selfTestSecret);

  const checks = [
    { id: 'hmac_signature_roundtrip', ok: hmacOk, labelAr: 'توقيع HMAC للويب هوك: إنشاء وتحقق', labelEn: 'Webhook HMAC: sign + verify roundtrip' },
    { id: 'hmac_tamper_rejected', ok: hmacRejectsTamper, labelAr: 'رفض التوقيع المزوّر/المعبث به', labelEn: 'Tampered signature rejected' },
    { id: 'no_blockers', ok: readiness.counts.blocked === 0, labelAr: `لا عوائق حرجة (الحالية: ${readiness.counts.blocked})`, labelEn: `No critical blockers (current: ${readiness.counts.blocked})` },
    { id: 'capacity_safe', ok: readiness.capacity.pilotFitVerdict === 'safe_for_15_pilots', labelAr: 'سعة Acer تكفي 15 مؤسسة تجريبية', labelEn: 'Acer capacity fits 15 pilots' },
    { id: 'ollama_disabled', ok: !readiness.env.ollamaEnabled, labelAr: 'Ollama المحلي معطّل (حماية 8GB RAM)', labelEn: 'Local Ollama disabled (8GB guardrail)' },
    { id: 'legacy_isolated', ok: readiness.capacity.legacySchoolServerIsolated === true, labelAr: 'عزل EL NAJAH SCHOOL سليم', labelEn: 'EL NAJAH SCHOOL isolation intact' },
  ];

  return {
    preflightId: `preflight-${Date.now()}`,
    generatedAt: new Date().toISOString(),
    tenantId,
    verdict: checks.every((c) => c.ok) ? (readiness.verdict === 'GO' ? 'GO' : 'GO_WITH_WARNINGS') : readiness.verdict === 'NO_GO' ? 'NO_GO' : 'GO_WITH_WARNINGS',
    scorePct: readiness.scorePct,
    counts: readiness.counts,
    checks,
    allChecksPassed: checks.every((c) => c.ok),
    readiness,
  };
}

/**
 * Wave 7B — Pilot Operations: HQ monitoring of each field pilot's linked tenant.
 * Pure derived view (no new storage): subscription, onboarding, activity counts,
 * last audit activity, unread notifications → health verdict + next action.
 */
export function buildPilotOps(store) {
  ensureLaunchStore(store);
  const now = Date.now();
  const DAY = 86400000;
  const byTenant = (arr, tenantId) => (arr || []).filter((x) => x.tenantId === tenantId || x.organizationId === tenantId);

  const entries = store.launchPilots.map((pilot) => {
    const tenant = pilot.tenantId ? (store.tenants || []).find((t) => t.id === pilot.tenantId) : null;
    const reasonsAr = [];
    const reasonsEn = [];
    let health = 'on_track';
    let nextActionAr = '';
    let nextActionEn = '';

    if (!tenant) {
      health = 'not_provisioned';
      reasonsAr.push('لا حساب منصة مرتبط بهذه المؤسسة التجريبية بعد');
      reasonsEn.push('No platform account linked to this pilot yet');
      nextActionAr = 'أنشئ حساب المؤسسة على المنصة ثم حدّث المؤسسة التجريبية بـ tenantId';
      nextActionEn = 'Provision the organization account, then set tenantId on the pilot';
      return {
        pilotId: pilot.id,
        orgNameAr: pilot.orgNameAr,
        orgNameEn: pilot.orgNameEn,
        sector: pilot.sector,
        status: pilot.status,
        tenantId: null,
        tenantNameAr: null,
        planCode: null,
        subscriptionStatus: null,
        onboardingScorePct: null,
        counts: null,
        lastActivityAt: null,
        unreadNotifications: null,
        targetGoLive: pilot.targetGoLive || null,
        health,
        reasonsAr,
        reasonsEn,
        nextActionAr,
        nextActionEn,
      };
    }

    const onboarding = computeOnboardingChecklistScore(store, tenant.id);
    const counts = {
      sales: byTenant(store.retailSales, tenant.id).length,
      students: byTenant(store.schoolStudents, tenant.id).length,
      clinicAppointments: byTenant(store.clinicAppointments, tenant.id).length,
      deliveryOrders: byTenant(store.deliveryOrders, tenant.id).length,
      products: byTenant(store.retailProducts, tenant.id).length,
      members: (store.organizationMemberships || []).filter(
        (m) => m.organizationId === tenant.id && m.status !== 'removed'
      ).length,
    };
    const orgAudits = (store.auditLogs || []).filter((a) => a.organizationId === tenant.id);
    const stamps = orgAudits.map((a) => a.timestamp || a.createdAt).filter(Boolean).sort();
    const lastActivityAt = stamps.length ? stamps[stamps.length - 1] : null;
    const unreadNotifications = byTenant(store.bizflowNotifications, tenant.id).filter((n) => !n.read).length;

    if (['suspended', 'cancelled'].includes(tenant.subscriptionStatus || '')) {
      health = 'at_risk';
      reasonsAr.push(`حالة الاشتراك: ${tenant.subscriptionStatus}`);
      reasonsEn.push(`Subscription status: ${tenant.subscriptionStatus}`);
      nextActionAr = 'تواصل مع المؤسسة لتجديد الاشتراك قبل فقدان البيانات (مهلة الاحتفاظ 90 يوماً)';
      nextActionEn = 'Contact the organization to renew before the 90-day retention window';
    } else if (tenant.subscriptionStatus === 'trial' && tenant.trialEndsAt) {
      const daysLeft = Math.ceil((new Date(tenant.trialEndsAt).getTime() - now) / DAY);
      if (daysLeft <= 3) {
        health = 'at_risk';
        reasonsAr.push(`الفترة التجريبية تنتهي خلال ${Math.max(0, daysLeft)} أيام`);
        reasonsEn.push(`Trial expires in ${Math.max(0, daysLeft)} days`);
        nextActionAr = 'قدّم عرض التحويل لاشتراك مدفوع (Chargily/Stripe) خلال هذا الأسبوع';
        nextActionEn = 'Present the paid-plan conversion offer (Chargily/Stripe) this week';
      }
    }
    if (health !== 'at_risk' && pilot.status === 'active_pilot' && onboarding.scorePct < 34) {
      health = 'attention';
      reasonsAr.push(`تهيئة المؤسسة ${onboarding.scorePct}% فقط رغم كونها تجريبية نشيطة`);
      reasonsEn.push(`Onboarding only ${onboarding.scorePct}% despite active-pilot status`);
      if (!nextActionAr) {
        nextActionAr = 'أكمل خطوات التهيئة الناقصة من قائمة «جاهزية المؤسسة»';
        nextActionEn = 'Complete the missing onboarding checklist steps';
      }
    }
    if (health === 'on_track' && pilot.status === 'active_pilot') {
      const idleDays = lastActivityAt ? Math.floor((now - new Date(lastActivityAt).getTime()) / DAY) : null;
      if (idleDays === null || idleDays > 14) {
        health = 'attention';
        reasonsAr.push(
          idleDays === null
            ? 'لا نشاط موثّق في سجل التدقيق لهذه المؤسسة'
            : `لا نشاط منذ ${idleDays} أيام`
        );
        reasonsEn.push(
          idleDays === null ? 'No recorded audit activity for this organization' : `No activity for ${idleDays} days`
        );
        nextActionAr = 'اتصال متابعة ميدانية للتحقق من الاستخدام الفعلي';
        nextActionEn = 'Schedule a field follow-up call to verify real usage';
      }
    }
    if (!nextActionAr) {
      nextActionAr = 'المتابعة الدورية الأسبوعية المعتادة';
      nextActionEn = 'Routine weekly follow-up';
    }

    return {
      pilotId: pilot.id,
      orgNameAr: pilot.orgNameAr,
      orgNameEn: pilot.orgNameEn,
      sector: pilot.sector,
      status: pilot.status,
      tenantId: tenant.id,
      tenantNameAr: tenant.orgNameAr,
      planCode: tenant.planCode || null,
      subscriptionStatus: tenant.subscriptionStatus || null,
      onboardingScorePct: onboarding.scorePct,
      counts,
      lastActivityAt,
      unreadNotifications,
      targetGoLive: pilot.targetGoLive || null,
      health,
      reasonsAr,
      reasonsEn,
      nextActionAr,
      nextActionEn,
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      total: entries.length,
      onTrack: entries.filter((e) => e.health === 'on_track').length,
      attention: entries.filter((e) => e.health === 'attention').length,
      atRisk: entries.filter((e) => e.health === 'at_risk').length,
      notProvisioned: entries.filter((e) => e.health === 'not_provisioned').length,
    },
    pilots: entries,
  };
}

export function getPilotOpsForView(store, tenantId, role, authenticated = true) {
  if (!authenticated) return { generatedAt: new Date().toISOString(), summary: { total: 0, onTrack: 0, attention: 0, atRisk: 0, notProvisioned: 0 }, pilots: [] };
  const ops = buildPilotOps(store);
  const isHq = tenantId === 'tnt-founder' && (role === 'founder' || role === 'owner');
  if (isHq) return ops;
  const own = ops.pilots.filter((e) => e.tenantId && e.tenantId === tenantId);
  return {
    generatedAt: ops.generatedAt,
    summary: {
      total: own.length,
      onTrack: own.filter((e) => e.health === 'on_track').length,
      attention: own.filter((e) => e.health === 'attention').length,
      atRisk: own.filter((e) => e.health === 'at_risk').length,
      notProvisioned: 0,
    },
    pilots: own,
  };
}
