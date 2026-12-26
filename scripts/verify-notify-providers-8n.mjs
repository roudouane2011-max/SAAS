#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8N — Real notification providers (Email / SMS / WhatsApp), HQ-ui-configured,
 * write-only secrets, honest sandbox fallback. Uses local HTTP + SMTP stubs.
 */
import http from 'node:http';
import net from 'node:net';
import { existsSync, readFileSync } from 'node:fs';
import {
  NotifyValidationError,
  getEffectiveChannelConfig,
  maskSecret,
  saveNotifyChannelConfig,
  sendEmailMessage,
  sendSmsMessage,
} from '../server/services/notifyProvider.mjs';
import { readApi, readTypes, readWithDir } from './_src-aggregate.mjs';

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

async function req(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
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

/* ---------------- Stubs ---------------- */

const httpCaptured = [];
const httpStub = http.createServer((rq, rs) => {
  let body = '';
  rq.on('data', (c) => (body += c));
  rq.on('end', () => {
    httpCaptured.push({ method: rq.method, url: rq.url, headers: rq.headers, body });
    rs.setHeader('Content-Type', 'application/json');
    if (rq.url.includes('/Messages.json')) rs.end(JSON.stringify({ sid: 'SM-stub-1' }));
    else if (body.includes('messaging_product')) rs.end(JSON.stringify({ messages: [{ id: 'wamid.stub1' }] }));
    else if (body.includes('"subject"')) rs.end(JSON.stringify({ id: 'email-stub-1' }));
    else rs.end(JSON.stringify({ id: 'sms-stub-1' }));
  });
});

let smtpCapture = '';
let smtpPort = 0;
const smtpStub = net.createServer((socket) => {
  let buffer = '';
  let inData = false;
  let authStage = 0; // 1 = waiting username, 2 = waiting password
  socket.write('220 stub ESMTP ready\r\n');
  socket.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).replace(/\r$/, '');
      buffer = buffer.slice(idx + 1);
      if (inData) {
        smtpCapture += line + '\n';
        if (line === '.') {
          inData = false;
          socket.write('250 OK queued\r\n');
        }
        continue;
      }
      smtpCapture += line + '\n';
      const upper = line.toUpperCase();
      if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
        socket.write('250-stub greets\r\n250-AUTH LOGIN\r\n250 8BITMIME\r\n');
      } else if (upper.startsWith('AUTH LOGIN')) {
        const parts = line.split(/\s+/);
        if (parts.length >= 3) {
          authStage = 2;
          socket.write('334 UGFzc3dvcmQ6\r\n');
        } else {
          authStage = 1;
          socket.write('334 VXNlcm5hbWU6\r\n');
        }
      } else if (authStage === 1) {
        authStage = 2;
        socket.write('334 UGFzc3dvcmQ6\r\n');
      } else if (authStage === 2) {
        authStage = 0;
        socket.write('235 Authentication successful\r\n');
      } else if (upper.startsWith('MAIL FROM') || upper.startsWith('RCPT TO') || upper.startsWith('RSET') || upper.startsWith('NOOP')) {
        socket.write('250 OK\r\n');
      } else if (upper === 'DATA') {
        inData = true;
        socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
      } else if (upper === 'QUIT') {
        socket.write('221 Bye\r\n');
        socket.end();
      } else {
        socket.write('250 OK\r\n');
      }
    }
  });
  socket.on('error', () => {});
});

function lastHttp(predicate) {
  for (let i = httpCaptured.length - 1; i >= 0; i--) {
    if (predicate(httpCaptured[i])) return httpCaptured[i];
  }
  return null;
}

async function main() {
  console.log('\n=== EL GOLEA CLOUD — Phase 8N Real Notification Providers QA ===\n');
  await new Promise((r) => httpStub.listen(0, '127.0.0.1', r));
  await new Promise((r) => smtpStub.listen(0, '127.0.0.1', r));
  const httpPort = httpStub.address().port;
  smtpPort = smtpStub.address().port;
  const stubHttp = `http://127.0.0.1:${httpPort}`;
  console.log(`  (stubs: http :${httpPort}, smtp :${smtpPort})`);

  console.log('\n1. Unit — Masking, Env Fallback, Validation, Secret-Keep Semantics');
  assert(maskSecret('abcdef') === '••••cdef' && maskSecret('') === null, 'maskSecret shows only ••••last4');
  process.env.SMS_GATEWAY_URL = 'http://stub.local/sms';
  process.env.SMS_GATEWAY_TOKEN = 'envtok99';
  const envEff = getEffectiveChannelConfig(null, 'sms');
  assert(envEff && envEff.source === 'env' && envEff.provider === 'generic-http', 'Env fallback resolves SMS gateway when UI unset');
  delete process.env.SMS_GATEWAY_URL;
  delete process.env.SMS_GATEWAY_TOKEN;
  assert(getEffectiveChannelConfig(null, 'sms') === null, 'No config anywhere → null (honest sandbox path)');
  const unitStore = {};
  saveNotifyChannelConfig(unitStore, 'sms', { provider: 'generic-http', apiUrl: 'http://ui.local/sms', apiToken: 'uitok-1' }, 'qa@unit');
  const uiEff = getEffectiveChannelConfig(unitStore, 'sms');
  assert(uiEff && uiEff.source === 'ui' && uiEff.apiToken === 'uitok-1', 'UI config wins over env (precedence)');
  saveNotifyChannelConfig(unitStore, 'sms', { provider: 'generic-http', apiUrl: 'http://ui.local/sms2', apiToken: '' }, 'qa@unit');
  assert(getEffectiveChannelConfig(unitStore, 'sms')?.apiToken === 'uitok-1', 'Empty secret on save KEEPS the stored secret');
  let threw = null;
  try {
    saveNotifyChannelConfig({}, 'sms', { provider: 'twilio', accountSid: 'ACx', fromNumber: '+2131' });
  } catch (e) {
    threw = e;
  }
  assert(threw instanceof NotifyValidationError && threw.status === 400 && /authToken/.test(threw.message), 'Twilio first save without authToken → 400');
  threw = null;
  try {
    saveNotifyChannelConfig({}, 'email', { provider: 'pigeon' });
  } catch (e) {
    threw = e;
  }
  assert(threw instanceof NotifyValidationError && threw.status === 400, 'Unknown provider → 400');
  const noCfg = await sendEmailMessage(null, { to: 'a@b.dz', subject: 's', text: 't' });
  assert(noCfg.ok === false && noCfg.error === 'channel_not_configured', 'Sender without config never throws (normalized error)');
  const unitSms = await sendSmsMessage({ provider: 'generic-http', apiUrl: `${stubHttp}/sms`, apiToken: 't' }, { to: '0550123456', body: 'unit sms' });
  assert(unitSms.ok === true && unitSms.ref === 'sms-stub-1', 'Generic SMS sender hits stub gateway and returns provider ref');

  console.log('\n2. API Guards (401 / 403)');
  await req('/api/reset', { method: 'POST' });
  const ft = (await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } })).data.token;
  const rt = (await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } })).data.token;
  assert(Boolean(ft && rt), 'Seed logins (HQ founder + retail tenant)');

  const unauth = await req('/api/notify-provider/config');
  assert(unauth.status === 401, `Unauthenticated config read → 401 (got ${unauth.status})`);
  const tenantGet = await req('/api/notify-provider/config', { token: rt });
  assert(tenantGet.status === 403, `Tenant config read → 403 (got ${tenantGet.status})`);
  const tenantPut = await req('/api/notify-provider/sms', { method: 'PUT', token: rt, body: { provider: 'generic-http', apiUrl: `${stubHttp}/sms` } });
  assert(tenantPut.status === 403, `Tenant config write → 403 (got ${tenantPut.status})`);

  const initial = await req('/api/notify-provider/config', { token: ft });
  const ch0 = initial.data?.config?.channels || {};
  assert(initial.status === 200 && ch0.email?.configured === false && ch0.email?.mode === 'sandbox', 'Initial email channel: honest sandbox, not configured');
  assert(ch0.sms?.configured === false && ch0.whatsapp?.configured === false, 'Initial sms/whatsapp channels: not configured');

  console.log('\n3. SMS — Generic HTTP via HQ UI Config');
  const badChannel = await req('/api/notify-provider/pigeon', { method: 'PUT', token: ft, body: { provider: 'generic-http', apiUrl: `${stubHttp}/sms` } });
  assert(badChannel.status === 400, `Unknown channel → 400 (got ${badChannel.status})`);
  const badUrl = await req('/api/notify-provider/sms', { method: 'PUT', token: ft, body: { provider: 'generic-http', apiUrl: 'ftp://x/sms' } });
  assert(badUrl.status === 400, `Non-http gateway URL → 400 (got ${badUrl.status})`);
  const smsSave = await req('/api/notify-provider/sms', { method: 'PUT', token: ft, body: { provider: 'generic-http', apiUrl: `${stubHttp}/sms`, apiToken: 'toksecret1234' } });
  const smsPub = smsSave.data?.config?.channels?.sms || {};
  assert(smsSave.status === 200 && smsPub.configured === true && smsPub.source === 'ui', 'SMS generic-http saved from HQ UI → live/ui');
  assert(smsPub.apiTokenMasked === '••••1234' && !JSON.stringify(smsSave.data).includes('toksecret1234'), 'SMS token never returned (masked ••••1234 only)');

  httpCaptured.length = 0;
  const smsSend = await req('/api/notifications/send', {
    method: 'POST', token: rt,
    body: { channel: 'sms', phone: '0550123456', templateKey: 'clinic_appointment_reminder', variables: { patientName: 'أمين', dateTime: '2026-12-30 10:00', clinicName: 'عيادة النور' } },
  });
  const smsCap = lastHttp((c) => c.url === '/sms');
  assert(smsSend.status === 201 && smsSend.data?.record?.status === 'sent' && smsSend.data?.record?.providerSource === 'ui',
    `SMS dispatch actually sent via UI provider (got ${smsSend.data?.record?.status}/${smsSend.data?.record?.providerSource})`);
  assert(smsCap && smsCap.headers.authorization === 'Bearer toksecret1234' && smsCap.body.includes('"to":"0550123456"') && smsCap.body.includes('أمين'),
    'Stub gateway received Bearer token + national number + rendered Arabic body');

  console.log('\n4. WhatsApp — Meta via HQ UI Config');
  const waSave = await req('/api/notify-provider/whatsapp', { method: 'PUT', token: ft, body: { provider: 'meta', baseUrl: stubHttp, apiVersion: 'v21.0', phoneNumberId: '998877', token: 'wasecret9999' } });
  assert(waSave.status === 200 && waSave.data?.config?.channels?.whatsapp?.configured === true && !JSON.stringify(waSave.data).includes('wasecret9999'),
    'WhatsApp meta saved; token masked, never returned');
  const waSend = await req('/api/notifications/send', {
    method: 'POST', token: rt,
    body: { channel: 'whatsapp', phone: '0550123456', templateKey: 'delivery_status_update', variables: { orderNo: 'CMD-7', statusLabel: 'في الطريق', driverName: 'سفيان' } },
  });
  const waCap = lastHttp((c) => c.url.includes('/998877/messages'));
  assert(waSend.data?.record?.status === 'sent' && waSend.data?.record?.providerRef === 'wamid.stub1', 'WhatsApp dispatch sent with provider message id');
  assert(waCap && waCap.headers.authorization === 'Bearer wasecret9999' && waCap.body.includes('"messaging_product":"whatsapp"') && waCap.body.includes('"to":"213550123456"'),
    'Meta-shaped payload reached stub (international number 213…)');

  console.log('\n5. Email — HTTP API, Then SMTP');
  const mailSave = await req('/api/notify-provider/email', { method: 'PUT', token: ft, body: { provider: 'http-api', apiUrl: `${stubHttp}/email`, apiKey: 'mailkey7777', from: 'noreply@elgolea.dz' } });
  assert(mailSave.status === 200 && mailSave.data?.config?.channels?.email?.apiKeyMasked === '••••7777' && !JSON.stringify(mailSave.data).includes('mailkey7777'),
    'Email http-api saved; API key masked');
  const mailSend = await req('/api/notifications/send', {
    method: 'POST', token: rt,
    body: { channel: 'email', email: 'parent@example.dz', templateKey: 'tuition_payment_reminder', variables: { studentName: 'يوسف', amountDzd: '15000', term: 'الفصل الأول' } },
  });
  const mailCap = lastHttp((c) => c.url === '/email');
  assert(mailSend.status === 201 && mailSend.data?.record?.status === 'sent' && mailSend.data?.record?.email === 'parent@example.dz',
    'Email dispatch sent via UI provider and stored recipient');
  assert(mailCap && mailCap.headers.authorization === 'Bearer mailkey7777' && mailCap.body.includes('"to":"parent@example.dz"') && mailCap.body.includes('يوسف'),
    'Email stub received Bearer key + recipient + rendered body');
  const badEmail = await req('/api/notifications/send', { method: 'POST', token: rt, body: { channel: 'email', email: 'not-an-email', templateKey: 'tuition_payment_reminder', variables: {} } });
  assert(badEmail.status === 400, `Invalid email recipient → 400 (got ${badEmail.status})`);
  const mailTest = await req('/api/notify-provider/email/test', { method: 'POST', token: ft, body: { target: 'hq@elgolea.dz' } });
  assert(mailTest.data?.ok === true && mailTest.data?.ref === 'email-stub-1', 'HQ test-send (http-api) succeeds end-to-end');

  const smtpSave = await req('/api/notify-provider/email', {
    method: 'PUT', token: ft,
    body: { provider: 'smtp', host: '127.0.0.1', port: smtpPort, secure: false, user: 'mailer', pass: 'pw-secret-42', from: 'noreply@elgolea.dz' },
  });
  const smtpPub = smtpSave.data?.config?.channels?.email || {};
  assert(smtpSave.status === 200 && smtpPub.provider === 'smtp' && smtpPub.passMasked === '••••t-42' && !JSON.stringify(smtpSave.data).includes('pw-secret-42'),
    'SMTP saved; password masked (••••t-42), never returned');
  smtpCapture = '';
  const smtpTest = await req('/api/notify-provider/email/test', { method: 'POST', token: ft, body: { target: 'hq@elgolea.dz' } });
  assert(smtpTest.data?.ok === true, `SMTP test-send succeeds against local SMTP stub (got ${smtpTest.data?.error || 'ok'})`);
  assert(smtpCapture.includes('MAIL FROM:<noreply@elgolea.dz>') && smtpCapture.includes('RCPT TO:<hq@elgolea.dz>'),
    'SMTP stub captured MAIL FROM + RCPT TO envelope');

  console.log('\n6. Twilio SMS + Secret-Keep + Clear-to-Sandbox');
  const twBad = await req('/api/notify-provider/sms', { method: 'PUT', token: ft, body: { provider: 'twilio', baseUrl: stubHttp, accountSid: 'ACstub123', fromNumber: '+213550000000', authToken: '' } });
  assert(twBad.status === 400, `Twilio first save without authToken → 400 (got ${twBad.status})`);
  const twSave = await req('/api/notify-provider/sms', { method: 'PUT', token: ft, body: { provider: 'twilio', baseUrl: stubHttp, accountSid: 'ACstub123', authToken: 'twsecret5555', fromNumber: '+213550000000' } });
  assert(twSave.status === 200 && twSave.data?.config?.channels?.sms?.configured === true && !JSON.stringify(twSave.data).includes('twsecret5555'),
    'Twilio saved; auth token masked');
  const twSend = await req('/api/notifications/send', {
    method: 'POST', token: rt,
    body: { channel: 'sms', phone: '0661234567', templateKey: 'installment_due_reminder', variables: { clientName: 'خديجة', amountDzd: '8000', dueDate: '2027-01-05' } },
  });
  const twCap = lastHttp((c) => c.url.includes('/ACstub123/Messages.json'));
  const expectAuth = `Basic ${Buffer.from('ACstub123:twsecret5555').toString('base64')}`;
  assert(twSend.data?.record?.status === 'sent' && twSend.data?.record?.providerRef === 'SM-stub-1' && twCap && twCap.headers.authorization === expectAuth && twCap.body.includes('Body='),
    'Twilio-shaped form POST (Basic sid:token) reached stub; SID recorded');

  const keepSave = await req('/api/notify-provider/whatsapp', { method: 'PUT', token: ft, body: { provider: 'meta', baseUrl: stubHttp, apiVersion: 'v21.0', phoneNumberId: '998877', token: '', clearSecrets: true } });
  assert(keepSave.data?.config?.channels?.whatsapp?.hasToken === false && keepSave.data?.config?.channels?.whatsapp?.configured === false,
    'clearSecrets wipes the Meta token → channel incomplete');
  const waSandbox = await req('/api/notifications/send', { method: 'POST', token: rt, body: { channel: 'whatsapp', phone: '0550123456', templateKey: 'delivery_status_update', variables: { orderNo: 'CMD-8', statusLabel: 'تم التسليم', driverName: '' } } });
  assert(waSandbox.data?.record?.status === 'sandbox_queued', 'Unconfigured channel falls back to HONEST sandbox_queued (never fake-sent)');

  const delSms = await req('/api/notify-provider/sms', { method: 'DELETE', token: ft });
  assert(delSms.status === 200 && delSms.data?.config?.channels?.sms?.configured === false, 'DELETE clears SMS channel back to sandbox');
  const smsSandbox = await req('/api/notifications/send', { method: 'POST', token: rt, body: { channel: 'sms', phone: '0550123456', templateKey: 'clinic_appointment_reminder', variables: { patientName: 'أمين', dateTime: 'x', clinicName: 'y' } } });
  assert(smsSandbox.data?.record?.status === 'sandbox_queued', 'Cleared SMS channel honestly queues in sandbox');

  console.log('\n7. Channels Status Reflects UI Sources');
  const statusRes = await req('/api/notifications/channels/status', { token: rt });
  const sc = statusRes.data?.channels || {};
  assert(sc.email?.configured === true && sc.email?.source === 'ui' && sc.email?.providerKey === 'smtp', 'Status endpoint: email live via UI/SMTP');
  assert(sc.sms?.configured === false && sc.whatsapp?.configured === false, 'Status endpoint: cleared channels report sandbox honestly');

  console.log('\n8. Audit Trail + Secret Hygiene');
  const state = await req('/api/state', { token: ft });
  const stateJson = JSON.stringify(state.data || {});
  assert(stateJson.includes('notify.provider_saved'), 'Provider saves audited (details carry no secrets)');
  assert(stateJson.includes('notify.test_sent'), 'Test sends audited');
  assert(stateJson.includes('notify.provider_cleared'), 'Channel clears audited');
  assert(stateJson.includes('notification.sent'), 'Real sends audited via existing notification flow');
  assert(!stateJson.includes('toksecret1234') && !stateJson.includes('wasecret9999') && !stateJson.includes('pw-secret-42') && !stateJson.includes('twsecret5555') && !stateJson.includes('mailkey7777'),
    'NO raw secret appears anywhere in HQ state response');

  console.log('\n9. Frontend Wiring (static)');
  const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
  const view = readWithDir('src/components/platform/LaunchCenterView.tsx', 'src/components/platform/launch');
  assert(view.includes('NotifyChannelCard') && view.includes('قنوات الإشعارات الحقيقية'), 'LaunchCenter: 8N channel cards panel (AR title)');
  assert(view.includes('getNotifyProviderConfig') && view.includes('handleSaveNotifyChannel') && view.includes('handleTestNotifyChannel'), 'LaunchCenter: load/save/test handlers wired');
  assert(readApi().includes('saveNotifyChannelConfig') && readApi().includes('/api/notify-provider/'), 'API client: notify-provider endpoints');
  assert(readTypes().includes('NotifyProviderPublicConfig'), 'Types: NotifyProviderPublicConfig (secret-safe shape)');
  assert(read('server/services/notifications.mjs').includes("NOTIFICATION_CHANNELS = ['whatsapp', 'sms', 'email']"), 'Gateway: email channel joined whatsapp/sms');

  httpStub.close();
  smtpStub.close();
  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
