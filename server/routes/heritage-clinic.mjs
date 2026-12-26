// Wave 11 — heritage-clinic routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, filterByTenant, getTenantSettings } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { BOOKING_WINDOW_DAYS, MAX_ACTIVE_BOOKINGS_PER_DAY, FDI_ADULT_TEETH, FDI_CHILD_TEETH, VALID_TOOTH_CONDITIONS, normalizeAlgerianMobile, algerianWaMeLink, isValidFdiTooth, dateWithinBookingWindow, ensureClinicProStore, getOrCreateClinicSlug, randomClinicId, genClinicCode } from '../domain/clinicProSuite.mjs';
import { pushTenantNotification } from '../services/opsLaunch.mjs';

export function registerHeritageClinicRoutes(app, ctx) {
  const { getClientIp, authorizeRequest, assertSameTenantOrHq, buildHydratedResponse } = ctx;

// ============================================================================
// PHASE 6 WAVE 6C — CLINICPRO HERITAGE SUITE (PUBLIC BOOKING, FDI ODONTOGRAM, LAB, RX, COMMS)
// ============================================================================

app.get('/api/public/clinic/:slug/info', (req, res) => {
  const store = readStore();
  const slug = String(req.params.slug || '').trim();
  const tenant = (store.tenants || []).find((t) => t.slug === slug || t.id === slug);
  if (!tenant) {
    return res.status(404).json({ error: 'العيادة غير موجودة' });
  }
  const settings = getTenantSettings(store, tenant.id);
  const today = new Date().toISOString().slice(0, 10);
  const maxDate = new Date(Date.now() + BOOKING_WINDOW_DAYS * 86400000).toISOString().slice(0, 10);
  res.json({
    ok: true,
    clinic: {
      tenantId: tenant.id,
      slug: getOrCreateClinicSlug(tenant),
      orgNameAr: tenant.orgNameAr,
      orgNameFr: tenant.orgNameFr || tenant.orgNameAr,
      orgNameEn: tenant.orgNameEn || tenant.orgNameAr,
      addressAr: settings?.storeAddressAr || 'غرداية، الجزائر',
      defaultFeeDzd: 2500,
      bookingWindowDays: BOOKING_WINDOW_DAYS,
      minDate: today,
      maxDate,
      maxActivePerDay: MAX_ACTIVE_BOOKINGS_PER_DAY,
      allowedPrefixes: ['05', '06', '07'],
      slots: ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '13:30', '14:00', '14:30', '15:00', '16:00'],
    },
  });
});

app.post('/api/public/clinic/:slug/book', (req, res) => {
  const store = readStore();
  ensureClinicProStore(store);
  const slug = String(req.params.slug || '').trim();
  const tenant = (store.tenants || []).find((t) => t.slug === slug || t.id === slug);
  if (!tenant) {
    return res.status(404).json({ error: 'العيادة غير موجودة' });
  }
  const tenantId = tenant.id;

  // Honeypot anti-bot guard (ClinicPro PublicBookingController)
  if (String(req.body?.website || '').trim()) {
    return res.status(400).json({ error: 'تم رفض الطلب لأسباب أمنية (anti-bot)' });
  }

  const fullName = String(req.body?.patientName || '').trim().replace(/\s+/g, ' ');
  if (!fullName || fullName.length > 128) {
    return res.status(400).json({ error: 'يرجى إدخال الاسم الكامل للمريض' });
  }

  // Algerian mobile 05/06/07 normalization (ClinicPro PublicBookingService.normalizePhone)
  const phoneNormalized = normalizeAlgerianMobile(req.body?.phone);
  if (!phoneNormalized) {
    return res.status(400).json({ error: 'رقم الهاتف يجب أن يكون رقماً جزائرياً صحيحاً يبدأ بـ 05 أو 06 أو 07' });
  }

  // 14-day booking window check
  const visitDate = String(req.body?.visitDate || '').trim();
  if (!dateWithinBookingWindow(visitDate)) {
    const today = new Date().toISOString().slice(0, 10);
    const maxDate = new Date(Date.now() + BOOKING_WINDOW_DAYS * 86400000).toISOString().slice(0, 10);
    return res.status(400).json({
      error: `تاريخ الموعد يجب أن يكون بين ${today} و ${maxDate} (نافذة 14 يوماً)`,
      min: today,
      max: maxDate,
    });
  }

  const visitTime = String(req.body?.visitTime || '').trim();
  if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(visitTime)) {
    return res.status(400).json({ error: 'يرجى اختيار وقت صالح بنظام 24 ساعة (مثلاً 10:30)' });
  }

  // Last-9-digit patient matching (does NOT overwrite existing patient name)
  const last9 = phoneNormalized.slice(-9);
  const existingAppointments = filterByTenant(store.clinicAppointments, tenantId);
  const existingBookings = filterByTenant(store.clinicPublicBookings, tenantId);
  const matchedApt = existingAppointments.find((a) => String(a.patientPhone || '').replace(/\D/g, '').endsWith(last9));
  const matchedBooking = existingBookings.find((b) => String(b.phoneNormalized || '').endsWith(last9));
  const matchedExistingPatient = Boolean(matchedApt || matchedBooking);

  // Anti-abuse: max 3 active public bookings per patient per day
  const activeSameDay = existingBookings.filter(
    (b) =>
      b.visitDate === visitDate &&
      String(b.phoneNormalized || '').endsWith(last9) &&
      ['BOOKED', 'WAITING', 'IN_CONSULT'].includes(b.status)
  );
  if (activeSameDay.length >= MAX_ACTIVE_BOOKINGS_PER_DAY) {
    return res.status(400).json({ error: `الحد الأقصى ${MAX_ACTIVE_BOOKINGS_PER_DAY} حجوزات نشطة في اليوم الواحد` });
  }

  const bookingCode = genClinicCode('BKG');
  const reason = String(req.body?.reason || 'كشف طبي عام').trim().slice(0, 255);
  const booking = {
    id: randomClinicId('cpb'),
    tenantId,
    bookingCode,
    patientName: matchedExistingPatient ? (matchedApt?.patientName || matchedBooking?.patientName || fullName) : fullName,
    submittedName: fullName,
    phoneNormalized,
    birthDate: String(req.body?.birthDate || '').trim() || null,
    visitDate,
    visitTime,
    reason,
    matchedExistingPatient,
    bookingSource: 'PUBLIC_ONLINE',
    status: 'BOOKED',
    createdAt: new Date().toISOString(),
  };
  store.clinicPublicBookings.unshift(booking);

  // Also synchronize into clinicAppointments calendar
  store.clinicAppointments.unshift({
    id: randomClinicId('apt'),
    tenantId,
    patientName: booking.patientName,
    patientPhone: phoneNormalized,
    doctorAr: 'طبيب المناوبة / الحجز العام',
    doctorEn: 'On-Duty Doctor (Public)',
    specialtyAr: reason,
    specialtyEn: reason,
    visitDate,
    time: visitTime,
    feeUsd: 18.5,
    status: 'confirmed',
    bookingSource: 'PUBLIC_ONLINE',
    bookingCode,
  });

  pushTenantNotification(store, tenantId, {
    severity: 'info',
    category: 'clinics',
    titleAr: `حجز عام جديد أونلاين (${bookingCode}) — ${booking.patientName}`,
    titleEn: `New online public booking (${bookingCode}) — ${booking.patientName}`,
    messageAr: `موعد يوم ${visitDate} على الساعة ${visitTime} (${phoneNormalized})`,
    messageEn: `Appointment on ${visitDate} at ${visitTime} (${phoneNormalized})`,
    targetTab: 'clinics',
  });

  recordAudit(store, {
    organizationId: tenantId,
    user: { fullName: 'حجز عام أونلاين (Public Portal)', email: 'public-booking' },
    action: 'clinic_pro.public_booking_created',
    entity: 'clinic_public_booking',
    entityId: booking.id,
    summaryAr: `حجز ذاتي عام أونلاين (${bookingCode}) للمريض ${booking.patientName} (${phoneNormalized}) يوم ${visitDate} ${visitTime}`,
    summaryFr: `Réservation publique en ligne (${bookingCode}) pour ${booking.patientName}`,
    summaryEn: `Public online booking (${bookingCode}) created for ${booking.patientName} (${phoneNormalized})`,
    details: { bookingCode, phoneNormalized, visitDate, visitTime, matchedExistingPatient },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, booking, matchedExistingPatient });
});

app.get('/api/clinic-pro/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureClinicProStore(store);
  const tenant = authCtx.tenant;
  const publicBookings = filterByTenant(store.clinicPublicBookings, tenantId);
  const dentalRecords = filterByTenant(store.clinicDentalRecords, tenantId);
  const dentalLabOrders = filterByTenant(store.clinicDentalLabOrders, tenantId);
  const prescriptions = filterByTenant(store.clinicPrescriptions, tenantId);
  const remindersLog = filterByTenant(store.clinicRemindersLog, tenantId);
  res.json({
    ok: true,
    publicSlug: getOrCreateClinicSlug(tenant),
    publicBookingPath: `/api/public/clinic/${encodeURIComponent(getOrCreateClinicSlug(tenant))}/book`,
    bookingWindowDays: BOOKING_WINDOW_DAYS,
    publicBookings,
    dentalRecords,
    dentalLabOrders,
    prescriptions,
    remindersLog,
    fdiAdultTeeth: FDI_ADULT_TEETH,
    fdiChildTeeth: FDI_CHILD_TEETH,
    toothConditions: VALID_TOOTH_CONDITIONS,
    summary: {
      publicBookingsCount: publicBookings.length,
      dentalTeethLogged: dentalRecords.length,
      activeLabOrdersCount: dentalLabOrders.filter((l) => l.status !== 'delivered').length,
      prescriptionsCount: prescriptions.length,
      remindersSentCount: remindersLog.length,
    },
  });
});

app.patch('/api/clinic-pro/bookings/:id/status', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensureClinicProStore(store);
  const booking = store.clinicPublicBookings.find((b) => b.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, booking)) return;
  const nextStatus = String(req.body?.status || '').trim().toUpperCase();
  if (!['BOOKED', 'WAITING', 'IN_CONSULT', 'COMPLETED', 'CANCELLED'].includes(nextStatus)) {
    return res.status(400).json({ error: 'حالة الحجز غير صالحة' });
  }
  booking.status = nextStatus;
  writeStore(store);
  res.json({ ok: true, booking, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/clinic-pro/dental/tooth', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureClinicProStore(store);
  const patientName = String(req.body?.patientName || '').trim();
  const dentition = req.body?.dentition === 'CHILD' ? 'CHILD' : 'ADULT';
  const toothNumber = Number(req.body?.toothNumber);
  const condition = String(req.body?.condition || 'HEALTHY').trim().toUpperCase();
  if (!patientName) {
    return res.status(400).json({ error: 'يرجى تحديد اسم المريض' });
  }
  if (!isValidFdiTooth(dentition, toothNumber)) {
    return res.status(400).json({
      error: `رقم السن FDI (${toothNumber}) غير صالح لنظام ${dentition === 'CHILD' ? 'أسنان الأطفال (51-85)' : 'أسنان البالغين (11-48)'}`,
    });
  }
  if (!VALID_TOOTH_CONDITIONS.includes(condition)) {
    return res.status(400).json({ error: `حالة السن غير صالحة (${VALID_TOOTH_CONDITIONS.join(', ')})` });
  }

  let rec = store.clinicDentalRecords.find(
    (r) => r.tenantId === tenantId && r.patientName === patientName && r.dentition === dentition && r.toothNumber === toothNumber
  );
  if (rec) {
    rec.condition = condition;
    rec.note = String(req.body?.note || '').trim() || null;
    rec.updatedBy = authCtx.user.email;
    rec.updatedAt = new Date().toISOString();
  } else {
    rec = {
      id: randomClinicId('cdr'),
      tenantId,
      patientName,
      dentition,
      toothNumber,
      condition,
      note: String(req.body?.note || '').trim() || null,
      updatedBy: authCtx.user.email,
      updatedAt: new Date().toISOString(),
    };
    store.clinicDentalRecords.unshift(rec);
  }
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'clinic_pro.dental_tooth_updated',
    entity: 'clinic_dental_record',
    entityId: rec.id,
    summaryAr: `تحديث مخطط الأسنان FDI للمريض ${patientName} — السن رقم ${toothNumber}: ${condition}`,
    summaryFr: `Odontogramme FDI mis à jour (${patientName}, dent ${toothNumber}: ${condition})`,
    summaryEn: `Updated FDI odontogram for ${patientName} — tooth ${toothNumber}: ${condition}`,
    details: { dentition, toothNumber, condition },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, record: rec, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/clinic-pro/dental/lab-orders', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureClinicProStore(store);
  const patientName = String(req.body?.patientName || '').trim();
  const toothNumber = Number(req.body?.toothNumber);
  const prosthesisType = String(req.body?.prosthesisType || '').trim();
  const labName = String(req.body?.labName || '').trim();
  if (!patientName || !prosthesisType || !labName) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المريض ونوع التعويض واسم المخبر' });
  }
  const labOrder = {
    id: randomClinicId('cdl'),
    tenantId,
    orderCode: genClinicCode('DLAB'),
    patientName,
    toothNumber: Number.isFinite(toothNumber) ? toothNumber : 11,
    prosthesisType,
    shade: String(req.body?.shade || 'A2').trim().toUpperCase(),
    labName,
    dueDate: String(req.body?.dueDate || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)).trim(),
    status: 'ordered',
    costDzd: Math.max(0, Number(req.body?.costDzd || 5000)),
    createdAt: new Date().toISOString(),
  };
  store.clinicDentalLabOrders.unshift(labOrder);
  writeStore(store);
  res.status(201).json({ ok: true, labOrder, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/clinic-pro/dental/lab-orders/:id/status', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensureClinicProStore(store);
  const order = store.clinicDentalLabOrders.find((o) => o.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, order)) return;
  const nextStatus = String(req.body?.status || '').trim();
  if (!['ordered', 'in_lab', 'ready', 'delivered'].includes(nextStatus)) {
    return res.status(400).json({ error: 'حالة طلب المخبر غير صالحة' });
  }
  order.status = nextStatus;
  writeStore(store);
  res.json({ ok: true, labOrder: order, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/clinic-pro/prescriptions', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureClinicProStore(store);
  const patientName = String(req.body?.patientName || '').trim();
  const doctorName = String(req.body?.doctorName || authCtx.user.fullName || 'د. مريم بوزيد').trim();
  const items = Array.isArray(req.body?.items) ? req.body.items.filter((i) => String(i?.medication || '').trim()) : [];
  if (!patientName || items.length === 0) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المريض ودواء واحد على الأقل في الوصفة الطبية' });
  }
  const rawPhone = req.body?.patientPhone ? String(req.body.patientPhone).trim() : '';
  const patientPhone = rawPhone ? normalizeAlgerianMobile(rawPhone) || rawPhone : null;
  const prescription = {
    id: randomClinicId('crx'),
    tenantId,
    rxNo: genClinicCode('RX'),
    patientName,
    patientPhone,
    doctorName,
    items: items.map((i) => ({
      medication: String(i.medication).trim(),
      dosage: String(i.dosage || 'حسب إرشادات الطبيب').trim(),
      duration: String(i.duration || '5 أيام').trim(),
      instructions: String(i.instructions || 'بعد الأكل').trim(),
    })),
    notes: String(req.body?.notes || '').trim() || null,
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.clinicPrescriptions.unshift(prescription);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'clinic_pro.prescription_issued',
    entity: 'clinic_prescription',
    entityId: prescription.id,
    summaryAr: `إصدار وصفة طبية (${prescription.rxNo}) للمريض ${patientName} (${prescription.items.length} أدوية)`,
    summaryFr: `Ordonnance médicale émise (${prescription.rxNo}) pour ${patientName}`,
    summaryEn: `Issued medical prescription (${prescription.rxNo}) for ${patientName}`,
    details: { rxNo: prescription.rxNo, itemCount: prescription.items.length },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, prescription, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/clinic-pro/reminders/send', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureClinicProStore(store);
  const patientName = String(req.body?.patientName || '').trim();
  const phoneNormalized = normalizeAlgerianMobile(req.body?.phone);
  const channel = req.body?.channel === 'sms' ? 'sms' : 'whatsapp';
  const bookingCode = String(req.body?.bookingCode || '').trim() || null;
  if (!patientName) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المريض' });
  }
  if (!phoneNormalized) {
    return res.status(400).json({ error: 'رقم الهاتف يجب أن يكون رقماً جزائرياً صحيحاً (05 / 06 / 07)' });
  }
  const dedupeKey = `${bookingCode || phoneNormalized}:${channel}`;
  const existing = store.clinicRemindersLog.find((r) => r.tenantId === tenantId && r.dedupeKey === dedupeKey && r.status === 'sent');
  if (existing && !req.body?.force) {
    return res.status(200).json({ ok: true, duplicateSuppressed: true, reminder: existing, state: buildHydratedResponse(store, authCtx, req) });
  }
  const visitDate = String(req.body?.visitDate || 'غداً').trim();
  const visitTime = String(req.body?.visitTime || '10:00').trim();
  const messageText =
    String(req.body?.customMessage || '').trim() ||
    `مرحباً ${patientName}، تذكير بموعدك الطبي (${bookingCode || 'عيادتكم VIP'}) يوم ${visitDate} على الساعة ${visitTime}. نرجو تأكيد الحضور.`;
  const waLink = channel === 'whatsapp' ? algerianWaMeLink(phoneNormalized, messageText) : null;

  const reminder = {
    id: randomClinicId('crem'),
    tenantId,
    bookingCode,
    patientName,
    phoneNormalized,
    channel,
    messageText,
    waLink,
    status: 'sent',
    dedupeKey,
    sentAt: new Date().toISOString(),
  };
  store.clinicRemindersLog.unshift(reminder);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'clinic_pro.reminder_sent',
    entity: 'clinic_reminder',
    entityId: reminder.id,
    summaryAr: `إرسال تذكير ${channel === 'whatsapp' ? 'واتساب' : 'SMS'} للمريض ${patientName} (${phoneNormalized})`,
    summaryFr: `Rappel ${channel} envoyé à ${patientName} (${phoneNormalized})`,
    summaryEn: `Sent ${channel} appointment reminder to ${patientName} (${phoneNormalized})`,
    details: { channel, phoneNormalized, bookingCode },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, reminder, state: buildHydratedResponse(store, authCtx, req) });
});

}
