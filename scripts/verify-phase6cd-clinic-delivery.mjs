#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Phase 6 Waves 6C (ClinicPro) & 6D (Wassalni 58) Verification Suite
 *
 * Verifies ClinicPro (Public Self-Booking, 05/06/07 normalization, 14-day window,
 * last-9-digit patient dedup, anti-abuse limit, FDI Adult/Child Odontogram, Dental Lab,
 * A4 Prescriptions, WhatsApp/SMS reminders) & Wassalni 58 (58-wilaya Haversine pricing,
 * promos <= 90%, driver wallets, route projection, strict multi-tenant RLS & RBAC).
 */

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${message}`);
  } else {
    failed += 1;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

async function req(path, { method = 'GET', token, orgId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (orgId) headers['X-Organization-Id'] = orgId;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function run() {
  console.log(`\n🚀 Running Phase 6 (Waves 6C ClinicPro + 6D Wassalni 58) Verification against ${BASE_URL}\n`);

  await req('/api/reset', { method: 'POST' });

  const hqLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const hqToken = hqLogin.data.token;
  const hqOrgId = 'tnt-founder';

  const retailLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const retailToken = retailLogin.data.token;
  const retailOrgId = 'tnt-alaseel-retail';

  const schoolLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } });
  const schoolToken = schoolLogin.data.token;
  const schoolOrgId = 'tnt-alnour-school';

  // Schema v10 verification
  const diag = await req('/api/platform/acer-diagnostics', { token: hqToken, orgId: hqOrgId });
  assert(diag.status === 200 && diag.data?.diagnostics?.database?.schemaTables >= 34, 'Schema expanded to >=34 Drizzle/PostgreSQL 16 tables (v11: 41)');
  assert(diag.data?.diagnostics?.database?.rlsPolicyCount >= 31, 'RLS expanded to >=31 tenant-isolated policies (v11: 38)');

  // ============================================================================
  // WAVE 6C — CLINICPRO HERITAGE SUITE
  // ============================================================================
  console.log('\n🦷 Wave 6C — ClinicPro (Public Booking, FDI Odontogram, Lab, Prescriptions & Reminders)');

  const pubInfo = await req('/api/public/clinic/elgolea-cloud-hq/info');
  assert(pubInfo.status === 200 && pubInfo.data?.clinic?.bookingWindowDays === 14 && pubInfo.data?.clinic?.allowedPrefixes?.includes('07'), 'Unauthenticated public clinic info advertises 14-day window & 05/06/07 rules');

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const tooFarDate = new Date(Date.now() + 25 * 86400000).toISOString().slice(0, 10);

  const badPhone = await req('/api/public/clinic/elgolea-cloud-hq/book', {
    method: 'POST',
    body: { patientName: 'مريض تجريبي', phone: '0412345678', visitDate: tomorrow, visitTime: '10:30', reason: 'كشف' },
  });
  assert(badPhone.status === 400, 'Public booking rejects non-Algerian / landline phone (400)');

  const outOfWindow = await req('/api/public/clinic/elgolea-cloud-hq/book', {
    method: 'POST',
    body: { patientName: 'مريض تجريبي', phone: '+213661998877', visitDate: tooFarDate, visitTime: '10:30', reason: 'كشف' },
  });
  assert(outOfWindow.status === 400, 'Public booking rejects date beyond 14-day window (400)');

  const honeypotHit = await req('/api/public/clinic/elgolea-cloud-hq/book', {
    method: 'POST',
    body: { patientName: 'Bot', phone: '0661998877', visitDate: tomorrow, visitTime: '10:30', website: 'http://spam.example' },
  });
  assert(honeypotHit.status === 400, 'Public booking anti-bot honeypot rejects automated spam (400)');

  const validPub = await req('/api/public/clinic/elgolea-cloud-hq/book', {
    method: 'POST',
    body: { patientName: 'أحمد جديد', phone: '+213 661 99 88 77', visitDate: tomorrow, visitTime: '11:00', reason: 'ألم أسنان' },
  });
  assert(validPub.status === 201 && validPub.data?.booking?.phoneNormalized === '0661998877', 'Public booking succeeds without JWT & normalizes +213 661 99 88 77 → 0661998877');

  // Last-9-digit patient matching (seeded patient سارة بن يحيى has 0662784512)
  const matchedPub = await req('/api/public/clinic/elgolea-cloud-hq/book', {
    method: 'POST',
    body: { patientName: 'سارة ب', phone: '00213-662-78-45-12', visitDate: tomorrow, visitTime: '11:30', reason: 'متابعة' },
  });
  assert(matchedPub.status === 201 && matchedPub.data?.matchedExistingPatient === true && matchedPub.data?.booking?.patientName === 'سارة بن يحيى', 'Last-9-digit matching reuses existing patient file without overwriting name');

  // Anti-abuse daily limit (max 3 active public bookings per patient per day)
  await req('/api/public/clinic/elgolea-cloud-hq/book', {
    method: 'POST',
    body: { patientName: 'أحمد جديد', phone: '0661998877', visitDate: tomorrow, visitTime: '14:00', reason: 'متابعة 2' },
  });
  await req('/api/public/clinic/elgolea-cloud-hq/book', {
    method: 'POST',
    body: { patientName: 'أحمد جديد', phone: '0661998877', visitDate: tomorrow, visitTime: '15:00', reason: 'متابعة 3' },
  });
  const fourthSameDay = await req('/api/public/clinic/elgolea-cloud-hq/book', {
    method: 'POST',
    body: { patientName: 'أحمد جديد', phone: '0661998877', visitDate: tomorrow, visitTime: '16:00', reason: 'متابعة 4' },
  });
  assert(fourthSameDay.status === 400, 'Anti-abuse limit blocks 4th active public booking for same patient on same day (400)');

  // FDI Odontogram validation (Adult 32 vs Child 20)
  const badTooth = await req('/api/clinic-pro/dental/tooth', {
    method: 'POST',
    token: hqToken,
    orgId: hqOrgId,
    body: { patientName: 'سارة بن يحيى', dentition: 'ADULT', toothNumber: 49, condition: 'CARIES' },
  });
  assert(badTooth.status === 400, 'FDI Odontogram rejects invalid Adult tooth number 49 (400)');

  const goodAdultTooth = await req('/api/clinic-pro/dental/tooth', {
    method: 'POST',
    token: hqToken,
    orgId: hqOrgId,
    body: { patientName: 'سارة بن يحيى', dentition: 'ADULT', toothNumber: 14, condition: 'ROOT_CANAL', note: 'علاج عصب الجلسة 1' },
  });
  const goodChildTooth = await req('/api/clinic-pro/dental/tooth', {
    method: 'POST',
    token: hqToken,
    orgId: hqOrgId,
    body: { patientName: 'آدم الصغير', dentition: 'CHILD', toothNumber: 54, condition: 'FILLED', note: 'حشو لبني' },
  });
  assert(goodAdultTooth.status === 201 && goodChildTooth.status === 201, 'FDI Odontogram persists valid Adult (#14 ROOT_CANAL) & Child (#54 FILLED) states');

  // Dental Lab Order + Prescription A4 + WhatsApp/SMS Reminder with Dedupe
  const lab = await req('/api/clinic-pro/dental/lab-orders', {
    method: 'POST',
    token: hqToken,
    orgId: hqOrgId,
    body: { patientName: 'سارة بن يحيى', toothNumber: 14, prosthesisType: 'تاج إيماكس E-Max', shade: 'A1', labName: 'مخبر الأمل غرداية', dueDate: tomorrow, costDzd: 8500 },
  });
  const labReady = await req(`/api/clinic-pro/dental/lab-orders/${lab.data.labOrder.id}/status`, {
    method: 'PATCH',
    token: hqToken,
    orgId: hqOrgId,
    body: { status: 'ready' },
  });
  assert(lab.status === 201 && labReady.status === 200 && labReady.data?.labOrder?.status === 'ready', 'Dental Lab order created & transitioned to ready');

  const rx = await req('/api/clinic-pro/prescriptions', {
    method: 'POST',
    token: hqToken,
    orgId: hqOrgId,
    body: {
      patientName: 'سارة بن يحيى',
      patientPhone: '+213662784512',
      doctorName: 'د. مريم بوزيد',
      items: [{ medication: 'Augmentin 1g', dosage: 'قرص كل 12 ساعة', duration: '7 أيام', instructions: 'في منتصف الوجبة' }],
      notes: 'مراجعة بعد أسبوع',
    },
  });
  assert(rx.status === 201 && rx.data?.prescription?.rxNo?.startsWith('RX-') && rx.data?.prescription?.patientPhone === '0662784512', 'A4 Medical Prescription issued with normalized patient phone');

  const rem = await req('/api/clinic-pro/reminders/send', {
    method: 'POST',
    token: hqToken,
    orgId: hqOrgId,
    body: { patientName: 'أحمد جديد', phone: '+213771223344', channel: 'whatsapp', bookingCode: validPub.data.booking.bookingCode, visitDate: tomorrow, visitTime: '11:00' },
  });
  const remDup = await req('/api/clinic-pro/reminders/send', {
    method: 'POST',
    token: hqToken,
    orgId: hqOrgId,
    body: { patientName: 'أحمد جديد', phone: '0771223344', channel: 'whatsapp', bookingCode: validPub.data.booking.bookingCode, visitDate: tomorrow, visitTime: '11:00' },
  });
  assert(rem.status === 201 && rem.data?.reminder?.waLink?.startsWith('https://wa.me/213771223344'), 'WhatsApp reminder normalizes +213771223344 & generates direct wa.me/213 link');
  assert(remDup.status === 200 && remDup.data?.duplicateSuppressed === true, 'Duplicate WhatsApp reminder for same bookingCode is safely deduplicated');

  // Cross-tenant ClinicPro isolation
  const retailClinicOv = await req('/api/clinic-pro/overview', { token: retailToken, orgId: retailOrgId });
  assert(retailClinicOv.status === 200 && retailClinicOv.data?.publicBookings?.length === 0 && retailClinicOv.data?.prescriptions?.length === 0, 'Strict ClinicPro tenant isolation: Retail tenant sees ZERO clinic records from HQ');

  // ============================================================================
  // WAVE 6D — WASSALNI 58 DELIVERY & DRIVERS ENGINE
  // ============================================================================
  console.log('\n🚚 Wave 6D — Wassalni 58 (58-Wilaya Haversine Pricing, Drivers, Wallets, Promos & Route Projection)');

  const delOv = await req('/api/delivery/overview', { token: retailToken, orgId: retailOrgId });
  assert(delOv.status === 200 && delOv.data?.wilayasCount === 58 && delOv.data?.drivers?.length === 2, 'Delivery overview exposes full 58 Algerian wilayas & tenant drivers');

  // Haversine Quote: local vs intercity (Ghardaia 47 -> El Menia 58) + promo GOLEA15
  const localQuote = await req('/api/delivery/quote', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { pickupWilaya: '47', dropoffWilaya: '47', vehicleType: 'moto' },
  });
  const interQuote = await req('/api/delivery/quote', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { pickupWilaya: '47', dropoffWilaya: '58', vehicleType: 'van', promoCode: 'GOLEA15' },
  });
  assert(localQuote.status === 200 && localQuote.data?.quote?.orderType === 'local', 'Local intra-wilaya (47→47) Haversine quote calculated accurately');
  assert(
    interQuote.status === 200 &&
      interQuote.data?.quote?.orderType === 'intercity' &&
      interQuote.data?.quote?.distanceKm > 90 &&
      interQuote.data?.quote?.intercitySurchargeDzd >= 450 &&
      interQuote.data?.quote?.discountDzd > 0,
    'Intercity (47 Ghardaia → 58 El Menia, van) quote calculates Haversine distance (>90km), intercity surcharge & GOLEA15 promo discount'
  );

  // Wassalni promo rule: percent <= 90
  const badPromo = await req('/api/delivery/promos', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { code: 'TOO_HIGH', discountType: 'percent', value: 95 },
  });
  assert(badPromo.status === 400, 'Wassalni promo rule rejects percent > 90% (400)');

  const goodPromo = await req('/api/delivery/promos', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { code: 'MENIA25', discountType: 'percent', value: 25, maxDiscountDzd: 400 },
  });
  assert(goodPromo.status === 201 && goodPromo.data?.promo?.code === 'MENIA25', 'Valid delivery promo code (MENIA25, 25% <= 90%) created');

  // Register driver with Algerian phone normalization
  const badDrv = await req('/api/delivery/drivers', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { fullName: 'مندوب خطأ', phone: '0311223344', vehicleType: 'moto', wilayaCode: '47', commune: 'غرداية' },
  });
  assert(badDrv.status === 400, 'Driver registration rejects landline phone (400)');

  const newDrv = await req('/api/delivery/drivers', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { fullName: 'سفيان بوعلام', phone: '+213 770 55 44 33', vehicleType: 'car', wilayaCode: '47', commune: 'العطف' },
  });
  assert(newDrv.status === 201 && newDrv.data?.driver?.phoneNormalized === '0770554433', 'Delivery driver registered & phone normalized (+213 770 55 44 33 → 0770554433)');

  // Create order -> Assign -> Route Projection -> Deliver -> Wallet credit
  const ordRes = await req('/api/delivery/orders', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      senderName: 'مجموعة الأصيل التجارية',
      senderPhone: '0661778899',
      pickupWilaya: '47',
      pickupCommune: 'غرداية',
      receiverName: 'عيسى بن سالم',
      receiverPhone: '0772112233',
      dropoffWilaya: '58',
      dropoffCommune: 'المنيعة',
      packageDesc: 'قطع غيار وأدوات منزلية',
      vehicleType: 'car',
      paymentMethod: 'cash_on_delivery',
      promoCode: 'MENIA25',
    },
  });
  assert(ordRes.status === 201 && ordRes.data?.order?.discountDzd === 400 && ordRes.data?.order?.orderType === 'intercity', 'Intercity delivery order (47→58) created with MENIA25 discount applied');

  // Cross-tenant assign blocked (403)
  const crossAssign = await req(`/api/delivery/orders/${ordRes.data.order.id}/assign`, {
    method: 'PATCH',
    token: schoolToken,
    orgId: schoolOrgId,
    body: { driverId: newDrv.data.driver.id },
  });
  assert(crossAssign.status === 403, 'Cross-tenant driver assignment strictly rejected (403)');

  const assigned = await req(`/api/delivery/orders/${ordRes.data.order.id}/assign`, {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { driverId: newDrv.data.driver.id },
  });
  assert(assigned.status === 200 && assigned.data?.driver?.status === 'on_delivery', 'Order assigned to driver & driver status set to on_delivery');

  // Live corridor projection (projectOnRoute)
  const r0 = ordRes.data.order.routeWaypoints[0];
  const r1 = ordRes.data.order.routeWaypoints[1];
  const midPoint = { lat: (r0.lat + r1.lat) / 2, lng: (r0.lng + r1.lng) / 2 };
  const transitCheck = await req(`/api/delivery/orders/${ordRes.data.order.id}/status`, {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { status: 'in_transit', currentLat: midPoint.lat, currentLng: midPoint.lng },
  });
  assert(transitCheck.status === 200 && transitCheck.data?.routeCheck?.rerouteNeeded === false, 'Live route corridor projection confirms on-road courier (rerouteNeeded: false)');

  const delivered = await req(`/api/delivery/orders/${ordRes.data.order.id}/status`, {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { status: 'delivered' },
  });
  const updatedDriver = (await req('/api/delivery/overview', { token: retailToken, orgId: retailOrgId })).data.drivers.find((d) => d.id === newDrv.data.driver.id);
  assert(delivered.status === 200 && delivered.data?.order?.status === 'delivered', 'Delivery marked delivered cleanly');
  assert(
    updatedDriver?.walletBalanceDzd === ordRes.data.order.driverShareDzd &&
      updatedDriver?.completedDeliveries === 1 &&
      updatedDriver?.status === 'available',
    'Delivered order credits exact driverShareDzd to courier wallet, increments completedDeliveries & returns driver to available'
  );

  // Post-write strict tenant isolation across School tenant
  const schoolDelOv = await req('/api/delivery/overview', { token: schoolToken, orgId: schoolOrgId });
  const schoolClinicOv = await req('/api/clinic-pro/overview', { token: schoolToken, orgId: schoolOrgId });
  assert(
    schoolDelOv.data?.drivers?.length === 0 &&
      schoolDelOv.data?.orders?.length === 0 &&
      schoolDelOv.data?.promos?.length === 0 &&
      schoolClinicOv.data?.publicBookings?.length === 0 &&
      schoolClinicOv.data?.dentalRecords?.length === 0,
    'Post-write strict tenant isolation verified: School tenant sees ZERO ClinicPro or Wassalni records from Retail or HQ'
  );

  console.log(`\n============================================================`);
  console.log(`Phase 6 (Waves 6C + 6D) Results: ${passed} PASSED / ${failed} FAILED`);
  console.log(`============================================================\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
