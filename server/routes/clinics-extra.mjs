// Wave 11 — clinics-extra routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, computeSummaryMetrics, filterByTenant } from '../core/db.mjs';

export function registerClinicsExtraRoutes(app, ctx) {
  const { pushActivity, authorizeRequest, assertSameTenantOrHq, assertAppProvisioned } = ctx;

// ========================
// 4. CLINICS & 5. EXTRA SECTORS (Tenant-Scoped + Strict Isolation)
// ========================
app.post('/api/clinics/appointments', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-booking-saas')) return;
  const { tenant } = authCtx;
  const { patientName, doctorAr = 'د. مريم بوزيد', doctorEn = 'Dr. Meriem Bouzid', specialtyAr = 'كشف VIP عام', specialtyEn = 'VIP Consultation', time = '14:00', feeUsd = 40, feeDzd } = req.body;
  if (!patientName || !String(patientName).trim()) return res.status(400).json({ error: 'اسم المريض مطلوب' });

  const appointment = {
    id: `apt-${Date.now()}`,
    tenantId: tenant.id,
    patientName: String(patientName).trim(),
    doctorAr: String(doctorAr).trim(),
    doctorEn: String(doctorEn || doctorAr).trim(),
    specialtyAr: String(specialtyAr).trim(),
    specialtyEn: String(specialtyEn || specialtyAr).trim(),
    time: String(time || '14:00'),
    currency: Number(feeDzd) > 0 ? 'DZD' : 'USD',
    feeUsd: Number(feeDzd) > 0 ? 0 : Math.max(10, Number(feeUsd) || 40),
    ...(Number(feeDzd) > 0 ? { feeDzd: Math.max(0, Number(feeDzd)) } : {}),
    status: 'confirmed',
  };
  store.clinicAppointments.unshift(appointment);
  pushActivity(store, tenant.id, 'clinic', `حجز موعد عيادة VIP للمريض "${appointment.patientName}"`, `New VIP clinic booking for "${appointment.patientName}"`);
  writeStore(store);
  res.status(201).json({ appointment, clinicAppointments: filterByTenant(store.clinicAppointments, tenant.id), activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.patch('/api/clinics/appointments/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const apt = store.clinicAppointments.find((a) => a.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, apt)) return;
  if (req.body.status && ['confirmed', 'waiting', 'completed', 'cancelled'].includes(req.body.status)) apt.status = req.body.status;
  if (req.body.feeDzd !== undefined) { apt.feeDzd = Math.max(0, Number(req.body.feeDzd)); apt.currency = 'DZD'; }
  writeStore(store);
  res.json({ appointment: apt, clinicAppointments: filterByTenant(store.clinicAppointments, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.delete('/api/clinics/appointments/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.clinicAppointments.find((a) => a.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.clinicAppointments = store.clinicAppointments.filter((a) => a.id !== req.params.id);
  writeStore(store);
  res.json({ clinicAppointments: filterByTenant(store.clinicAppointments, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.post('/api/sectors', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { nameAr, nameEn, descAr, descEn, iconKey = 'sparkles', monthlyRevUsd = 350, monthlyRevDzd, activeAccounts = 5 } = req.body;
  if (!nameAr && !nameEn) return res.status(400).json({ error: 'اسم القطاع مطلوب' });

  const sector = {
    id: `sec-${Date.now()}`,
    tenantId: tenant.id,
    nameAr: String(nameAr || nameEn).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    descAr: String(descAr || 'منظومة أعمال مخصصة بواجهة VIP').trim(),
    descEn: String(descEn || 'Custom VIP business vertical module').trim(),
    iconKey: String(iconKey || 'sparkles'),
    currency: Number(monthlyRevDzd) > 0 ? 'DZD' : 'USD',
    monthlyRevUsd: Number(monthlyRevDzd) > 0 ? 0 : Math.max(20, Number(monthlyRevUsd) || 350),
    ...(Number(monthlyRevDzd) > 0 ? { monthlyRevDzd: Math.max(0, Number(monthlyRevDzd)) } : {}),
    activeAccounts: Math.max(1, Number(activeAccounts) || 5),
    growthPct: Math.floor(14 + Math.random() * 22),
    status: 'active',
  };
  store.customSectors.unshift(sector);
  pushActivity(store, tenant.id, 'vip', `إطلاق قطاع جديد: "${sector.nameAr}"`, `Added new vertical: "${sector.nameEn}"`);
  writeStore(store);
  res.status(201).json({ sector, customSectors: filterByTenant(store.customSectors, tenant.id), activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.patch('/api/sectors/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const sec = store.customSectors.find((s) => s.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, sec)) return;
  if (req.body.status) sec.status = req.body.status;
  if (req.body.addAccount) {
    sec.activeAccounts += 1;
    sec.monthlyRevUsd += 65;
  }
  writeStore(store);
  res.json({ sector: sec, customSectors: filterByTenant(store.customSectors, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.delete('/api/sectors/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.customSectors.find((s) => s.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.customSectors = store.customSectors.filter((s) => s.id !== req.params.id);
  writeStore(store);
  res.json({ customSectors: filterByTenant(store.customSectors, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

}
