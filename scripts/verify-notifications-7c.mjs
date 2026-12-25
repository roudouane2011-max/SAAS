#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 7 Wave 7C — Real WhatsApp/SMS Notification Gateway + Chargily-First Strategy
 */

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';

let passed = 0;
let failed = 0;

function assert(cond, label) {
  if (cond) {
    passed++;
    console.log(`  PASS [${passed}] ${label}`);
  } else {
    failed++;
    console.error(`  FAIL [${failed}] ${label}`);
  }
}

async function req(path, { method = 'GET', body, token, orgId } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (orgId) headers['x-organization-id'] = orgId;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function main() {
  console.log(`\n=== EL GOLEA CLOUD QA — Phase 7 Wave 7C Notifications Gateway (${BASE_URL}) ===\n`);

  console.log('1. Health, Logins & Reset (seeded outbox)');
  const health = await req('/api/health');
  assert(health.status === 200 && health.data?.phase?.includes('Phase 7'), 'Health confirms Phase 7 platform');

  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const reset = await req('/api/reset', { method: 'POST', token: f0.data.token });
  assert(reset.status === 200, 'Reset restores clean seed');

  const fL = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const sL = await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } });
  const vL = await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } });
  const ft = fL.data.token, rt = rL.data.token, st = sL.data.token, vt = vL.data.token;
  const hqId = fL.data.tenant.id, rId = rL.data.tenant.id, sId = sL.data.tenant.id;
  assert(Boolean(ft && rt && st && vt), 'HQ, Retail, School & Viewer sessions authenticated');

  console.log('\n2. Channels Status — Sandbox Honesty (no secrets, no false "configured")');
  const unauth = await req('/api/notifications/channels/status');
  assert(unauth.status === 401, 'Unauthenticated channels/status rejected (401)');

  const status = await req('/api/notifications/channels/status', { token: rt, orgId: rId });
  assert(status.status === 200 && status.data?.ok === true, 'GET channels/status 200 for tenant owner');
  const ch = status.data?.channels || {};
  assert(ch.whatsapp?.configured === false && ch.whatsapp?.mode === 'sandbox', 'WhatsApp reports sandbox when unconfigured (honest)');
  assert(ch.sms?.configured === false && ch.sms?.mode === 'sandbox', 'SMS reports sandbox when unconfigured (honest)');
  assert(Array.isArray(status.data?.templates) && status.data.templates.length >= 4, `Templates exposed (${status.data?.templates?.length})`);
  const keys = (status.data?.templates || []).map((t) => t.key);
  assert(keys.includes('clinic_appointment_reminder') && keys.includes('tuition_payment_reminder') && keys.includes('delivery_status_update') && keys.includes('installment_due_reminder'), 'All 4 business templates present');
  const rawStatus = JSON.stringify(status.data || {});
  assert(!/EAA[a-zA-Z0-9]{20,}|Bearer [A-Za-z0-9_-]{10,}|sk_live|whsec_/.test(rawStatus), 'No provider secret material leaked in status payload');

  const rOutSeed = (status.data?.outbox || []).filter((r) => r.tenantId === rId);
  assert(rOutSeed.length >= 1 && rOutSeed[0]?.status === 'sandbox_queued', `Retail seeded outbox present (${rOutSeed.length} record, sandbox_queued)`);
  assert(!(status.data?.outbox || []).some((r) => r.tenantId === sId), 'Retail outbox contains NO school-tenant records (isolation)');

  console.log('\n3. Template Preview — Rendering, Locales & wa.me Link');
  const prevAr = await req('/api/notifications/preview', {
    method: 'POST', token: rt, orgId: rId,
    body: { templateKey: 'clinic_appointment_reminder', locale: 'ar', phone: '+213 664 55 66 77', variables: { patientName: 'أمين بن يوسف', dateTime: '2026-12-28 10:00', clinicName: 'عيادة الشفاء' } },
  });
  assert(prevAr.status === 200 && prevAr.data?.preview?.body?.includes('أمين بن يوسف'), 'AR preview renders patient name variable');
  assert((prevAr.data?.waMeLink || '').startsWith('https://wa.me/213664556677'), `wa.me link built with intl phone (${prevAr.data?.waMeLink?.slice(0, 32)}...)`);
  assert(!/\{[a-zA-Z_]+\}/.test(prevAr.data?.preview?.body || ''), 'No unresolved {placeholders} in rendered body');

  const prevEn = await req('/api/notifications/preview', {
    method: 'POST', token: rt, orgId: rId,
    body: { templateKey: 'tuition_payment_reminder', locale: 'en', variables: { studentName: 'Youssef', amountDzd: '4000', term: 'Semester 2' } },
  });
  assert(prevEn.status === 200 && /remaining tuition/i.test(prevEn.data?.preview?.body || ''), 'EN preview renders English tuition template');

  const prevBad = await req('/api/notifications/preview', {
    method: 'POST', token: rt, orgId: rId,
    body: { templateKey: 'no_such_template', locale: 'ar', variables: {} },
  });
  assert(prevBad.status === 400, 'Unknown template rejected (400)');

  console.log('\n4. Send — Sandbox Queue Honesty, Idempotency & Validation');
  const sendBody = {
    channel: 'whatsapp', phone: '0664556677', templateKey: 'tuition_payment_reminder', locale: 'ar',
    variables: { studentName: 'يوسف بن عمر', amountDzd: '4000', term: 'الفصل الثاني 2026' },
    idempotencyKey: 'qa7c-send-1',
  };
  const sent1 = await req('/api/notifications/send', { method: 'POST', token: st, orgId: sId, body: sendBody });
  assert(sent1.status === 201 && sent1.data?.record?.status === 'sandbox_queued', 'Sandbox send queued honestly (201, sandbox_queued — NOT sent)');
  assert(sent1.data?.record?.tenantId === sId && sent1.data?.record?.phone === '0664556677', 'Record scoped to sender tenant with normalized phone');
  assert(Boolean(sent1.data?.record?.waMeLink?.startsWith('https://wa.me/213')), 'Record carries wa.me fallback link');
  const firstId = sent1.data?.record?.id;

  const sentDup = await req('/api/notifications/send', { method: 'POST', token: st, orgId: sId, body: sendBody });
  assert(sentDup.status === 200 && sentDup.data?.deduped === true && sentDup.data?.record?.id === firstId, 'Idempotency key returns same record (deduped, no double-send)');

  const badPhone = await req('/api/notifications/send', {
    method: 'POST', token: st, orgId: sId,
    body: { ...sendBody, phone: '12345', idempotencyKey: 'qa7c-bad-phone' },
  });
  assert(badPhone.status === 400, 'Invalid Algerian phone rejected (400)');

  const badChannel = await req('/api/notifications/send', {
    method: 'POST', token: st, orgId: sId,
    body: { ...sendBody, channel: 'pigeon', idempotencyKey: 'qa7c-bad-channel' },
  });
  assert(badChannel.status === 400, 'Invalid channel rejected (400)');

  const smsSend = await req('/api/notifications/send', {
    method: 'POST', token: rt, orgId: rId,
    body: { channel: 'sms', phone: '0771223344', templateKey: 'delivery_status_update', locale: 'fr', variables: { orderNo: 'WAS-9', statusLabel: 'en route', driverName: '' }, idempotencyKey: 'qa7c-sms-1' },
  });
  assert(smsSend.status === 201 && smsSend.data?.record?.channel === 'sms' && smsSend.data?.record?.status === 'sandbox_queued', 'SMS sandbox send queued with FR locale');

  console.log('\n5. Opt-Out Suppression — Blocked Sends');
  const optOut = await req('/api/notifications/opt-out', {
    method: 'POST', token: st, orgId: sId, body: { phone: '0550987654', channel: 'whatsapp' },
  });
  assert(optOut.status === 201, 'Opt-out recorded for school tenant (201)');

  const blocked = await req('/api/notifications/send', {
    method: 'POST', token: st, orgId: sId,
    body: { channel: 'whatsapp', phone: '+213550987654', templateKey: 'clinic_appointment_reminder', locale: 'ar', variables: { patientName: 'زائر', dateTime: '2027-01-01', clinicName: 'عيادة' }, idempotencyKey: 'qa7c-blocked-1' },
  });
  assert(blocked.status === 201 && blocked.data?.record?.status === 'blocked_optout', 'Send to opted-out recipient blocked (blocked_optout)');

  const badOptOut = await req('/api/notifications/opt-out', {
    method: 'POST', token: st, orgId: sId, body: { phone: '999', channel: 'whatsapp' },
  });
  assert(badOptOut.status === 400, 'Opt-out with invalid phone rejected (400)');

  console.log('\n6. RBAC & Tenant Isolation on Writes');
  const viewerSend = await req('/api/notifications/send', {
    method: 'POST', token: vt, orgId: rId,
    body: { channel: 'sms', phone: '0664556677', templateKey: 'installment_due_reminder', locale: 'ar', variables: { clientName: 'x', amountDzd: '100', dueDate: '2027-01-01' }, idempotencyKey: 'qa7c-viewer' },
  });
  assert(viewerSend.status === 403, 'Viewer blocked from sending notifications (403 RBAC)');

  const schoolStatus = await req('/api/notifications/channels/status', { token: st, orgId: sId });
  const schoolPhones = (schoolStatus.data?.outbox || []).map((r) => r.phone);
  assert(schoolPhones.includes('0664556677') && schoolPhones.includes('0550987654'), 'School outbox contains its own sends (incl. blocked)');
  assert(!(schoolStatus.data?.outbox || []).some((r) => r.idempotencyKey === 'qa7c-sms-1'), 'School outbox does NOT contain retail SMS record (isolation)');

  console.log('\n7. Chargily-First Strategy — Readiness Reflection (owner decision)');
  const center = await req('/api/platform/launch-center', { token: ft, orgId: hqId });
  assert(center.status === 200 && center.data?.readiness?.gateway?.strategy === 'chargily_first', 'Readiness gateway reports chargily_first strategy');
  const stripeItem = (center.data?.readiness?.items || []).find((i) => i.id === 'stripe_gateway');
  assert(stripeItem?.status === 'ready' && /Chargily/.test(stripeItem?.detailEn || ''), 'Stripe deferred-by-strategy counts ready (not a gap)');
  const chargilyItem = (center.data?.readiness?.items || []).find((i) => i.id === 'chargily_gateway');
  assert(Boolean(chargilyItem), 'Chargily item still present in checklist');
  assert(center.data?.readiness?.counts?.blocked === 0, 'No blocked items under chargily-first policy (sandbox env)');

  console.log('\n8. Audit Trail');
  const stateHq = await req('/api/state', { token: ft, orgId: hqId });
  assert((stateHq.data?.auditLogs || []).some((a) => a.action === 'notification.sandbox_queued'), 'Audit records sandbox-queue sends');
  assert((stateHq.data?.auditLogs || []).some((a) => a.action === 'notification.blocked_optout'), 'Audit records opt-out blocked sends');
  assert((stateHq.data?.auditLogs || []).some((a) => a.action === 'notification.opt_out_added'), 'Audit records opt-out registrations');

  console.log(`\n=== Phase 7 Wave 7C Notifications QA: ${passed} passed / ${failed} failed ===\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Fatal QA error:', err);
  process.exit(1);
});
