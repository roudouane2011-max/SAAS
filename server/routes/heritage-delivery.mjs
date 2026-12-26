// Wave 11 — heritage-delivery routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, filterByTenant } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { normalizeAlgerianMobile } from '../domain/clinicProSuite.mjs';
import { ALGERIA_WILAYAS_58, findWilaya, projectOnRoute, ensureDeliveryStore, getDeliveryPricing, computeDeliveryQuote, randomDeliveryId, genDeliveryCode } from '../domain/deliveryWassalni.mjs';

export function registerHeritageDeliveryRoutes(app, ctx) {
  const { getClientIp, authorizeRequest, assertSameTenantOrHq, buildHydratedResponse } = ctx;

// ============================================================================
// PHASE 6 WAVE 6D — WASSALNI 58 HERITAGE DELIVERY & DRIVERS ENGINE
// ============================================================================

app.get('/api/delivery/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureDeliveryStore(store);
  const drivers = filterByTenant(store.deliveryDrivers, tenantId);
  const orders = filterByTenant(store.deliveryOrders, tenantId);
  const promos = filterByTenant(store.deliveryPromos, tenantId);
  const pricing = getDeliveryPricing(store, tenantId);
  const delivered = orders.filter((o) => o.status === 'delivered');
  const totalRevenueDzd = delivered.reduce((a, o) => a + Number(o.totalPriceDzd || 0), 0);
  const totalDriverEarningsDzd = drivers.reduce((a, d) => a + Number(d.totalEarningsDzd || 0), 0);
  res.json({
    ok: true,
    wilayasCount: ALGERIA_WILAYAS_58.length,
    pricing,
    drivers,
    orders,
    promos,
    summary: {
      driversCount: drivers.length,
      availableDriversCount: drivers.filter((d) => d.status === 'available').length,
      activeOrdersCount: orders.filter((o) => ['pending', 'assigned', 'picked_up', 'in_transit'].includes(o.status)).length,
      deliveredOrdersCount: delivered.length,
      totalRevenueDzd,
      totalDriverEarningsDzd,
      activePromosCount: promos.filter((p) => p.active).length,
    },
  });
});

app.post('/api/delivery/quote', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  ensureDeliveryStore(store);
  const quote = computeDeliveryQuote(store, authCtx.tenant.id, req.body || {});
  res.json({ ok: true, quote });
});

app.put('/api/delivery/pricing', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const pricing = getDeliveryPricing(store, authCtx.tenant.id);
  if (req.body?.baseFareDzd !== undefined) pricing.baseFareDzd = Math.max(20, Number(req.body.baseFareDzd));
  if (req.body?.perKmRateDzd !== undefined) pricing.perKmRateDzd = Math.max(5, Number(req.body.perKmRateDzd));
  if (req.body?.minFareDzd !== undefined) pricing.minFareDzd = Math.max(50, Number(req.body.minFareDzd));
  if (req.body?.intercityBaseDzd !== undefined) pricing.intercityBaseDzd = Math.max(0, Number(req.body.intercityBaseDzd));
  if (req.body?.driverSharePct !== undefined) {
    const pct = Number(req.body.driverSharePct);
    if (!Number.isFinite(pct) || pct < 50 || pct > 95) {
      return res.status(400).json({ error: 'نسبة المندوب يجب أن تكون بين 50% و 95%' });
    }
    pricing.driverSharePct = pct;
    pricing.platformFeePct = 100 - pct;
  }
  writeStore(store);
  res.json({ ok: true, pricing });
});

app.post('/api/delivery/drivers', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureDeliveryStore(store);
  const fullName = String(req.body?.fullName || '').trim();
  const phoneNormalized = normalizeAlgerianMobile(req.body?.phone);
  const vehicleType = ['bike', 'moto', 'car', 'van'].includes(req.body?.vehicleType) ? req.body.vehicleType : 'moto';
  const wilaya = findWilaya(req.body?.wilayaCode || '47');
  const commune = String(req.body?.commune || wilaya?.nameAr || 'غرداية').trim();
  if (!fullName) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المندوب الكامل' });
  }
  if (!phoneNormalized) {
    return res.status(400).json({ error: 'رقم هاتف المندوب يجب أن يكون رقماً جزائرياً صحيحاً (05 / 06 / 07)' });
  }
  const driver = {
    id: randomDeliveryId('drv'),
    tenantId,
    driverCode: genDeliveryCode('DRV'),
    fullName,
    phoneNormalized,
    vehicleType,
    wilayaCode: wilaya ? wilaya.code : '47',
    commune,
    status: 'available',
    rating: 5.0,
    completedDeliveries: 0,
    walletBalanceDzd: 0,
    totalEarningsDzd: 0,
    createdAt: new Date().toISOString(),
  };
  store.deliveryDrivers.unshift(driver);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'delivery.driver_registered',
    entity: 'delivery_driver',
    entityId: driver.id,
    summaryAr: `تسجيل مندوب توصيل جديد (${driver.driverCode}) — ${fullName} (${vehicleType} · ولاية ${driver.wilayaCode})`,
    summaryFr: `Nouveau livreur enregistré (${driver.driverCode}) — ${fullName}`,
    summaryEn: `Registered delivery driver (${driver.driverCode}) — ${fullName} (Wilaya ${driver.wilayaCode})`,
    details: { vehicleType, wilayaCode: driver.wilayaCode, phoneNormalized },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, driver, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/delivery/orders', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureDeliveryStore(store);

  const senderName = String(req.body?.senderName || authCtx.tenant.orgNameAr || '').trim();
  const senderPhone = normalizeAlgerianMobile(req.body?.senderPhone);
  const receiverName = String(req.body?.receiverName || '').trim();
  const receiverPhone = normalizeAlgerianMobile(req.body?.receiverPhone);
  const packageDesc = String(req.body?.packageDesc || '').trim();
  if (!senderName || !receiverName || !packageDesc) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المرسل والمستلم ووصف الطرد' });
  }
  if (!senderPhone || !receiverPhone) {
    return res.status(400).json({ error: 'يرجى إدخال رقمي هاتف جزائريين صحيحين (05 / 06 / 07) للمرسل والمستلم' });
  }

  const quote = computeDeliveryQuote(store, tenantId, req.body || {});
  if (quote.promoError) {
    return res.status(400).json({ error: quote.promoError });
  }
  if (quote.promoId) {
    const promo = store.deliveryPromos.find((p) => p.id === quote.promoId);
    if (promo) promo.usedCount = Number(promo.usedCount || 0) + 1;
  }

  const order = {
    id: randomDeliveryId('ord'),
    tenantId,
    orderNo: genDeliveryCode('WSN'),
    orderType: quote.orderType,
    senderName,
    senderPhone,
    pickupWilaya: quote.pickupWilaya.code,
    pickupCommune: String(req.body?.pickupCommune || quote.pickupWilaya.nameAr).trim(),
    receiverName,
    receiverPhone,
    dropoffWilaya: quote.dropoffWilaya.code,
    dropoffCommune: String(req.body?.dropoffCommune || quote.dropoffWilaya.nameAr).trim(),
    packageDesc,
    vehicleType: quote.vehicleType,
    distanceKm: quote.distanceKm,
    baseFareDzd: quote.baseFareDzd,
    perKmRateDzd: quote.perKmRateDzd,
    intercitySurchargeDzd: quote.intercitySurchargeDzd,
    promoCode: quote.promoCode,
    discountDzd: quote.discountDzd,
    totalPriceDzd: quote.totalPriceDzd,
    driverShareDzd: quote.driverShareDzd,
    etaMinutes: quote.etaMinutes,
    assignedDriverId: null,
    status: 'pending',
    paymentMethod: String(req.body?.paymentMethod || 'cash_on_delivery').trim(),
    routeWaypoints: quote.routeWaypoints,
    createdAt: new Date().toISOString(),
  };
  store.deliveryOrders.unshift(order);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'delivery.order_created',
    entity: 'delivery_order',
    entityId: order.id,
    summaryAr: `إنشاء طلب توصيل (${order.orderNo}) من ولاية ${order.pickupWilaya} إلى ${order.dropoffWilaya} — ${order.distanceKm} كم — ${order.totalPriceDzd} دج`,
    summaryFr: `Commande livraison créée (${order.orderNo}) — ${order.distanceKm} km — ${order.totalPriceDzd} DZD`,
    summaryEn: `Created delivery order (${order.orderNo}) — ${order.distanceKm} km — ${order.totalPriceDzd} DZD`,
    details: { orderType: order.orderType, distanceKm: order.distanceKm, totalPriceDzd: order.totalPriceDzd, promoCode: order.promoCode },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, order, quote, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/delivery/orders/:id/assign', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensureDeliveryStore(store);
  const order = store.deliveryOrders.find((o) => o.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, order)) return;
  const driver = store.deliveryDrivers.find((d) => d.id === req.body?.driverId);
  if (!assertSameTenantOrHq(req, res, authCtx, driver)) return;

  order.assignedDriverId = driver.id;
  order.status = 'assigned';
  driver.status = 'on_delivery';
  writeStore(store);
  res.json({ ok: true, order, driver, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/delivery/orders/:id/status', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensureDeliveryStore(store);
  const tenantId = authCtx.tenant.id;
  const order = store.deliveryOrders.find((o) => o.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, order)) return;

  const nextStatus = String(req.body?.status || '').trim();
  if (!['pending', 'assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled'].includes(nextStatus)) {
    return res.status(400).json({ error: 'حالة طلب التوصيل غير صالحة' });
  }

  let routeCheck = null;
  if (Number.isFinite(Number(req.body?.currentLat)) && Number.isFinite(Number(req.body?.currentLng))) {
    const current = { lat: Number(req.body.currentLat), lng: Number(req.body.currentLng) };
    const proj = projectOnRoute(order.routeWaypoints || [], current);
    routeCheck = {
      ...proj,
      rerouteNeeded: proj.offRouteM > 350,
    };
  }

  const prevStatus = order.status;
  order.status = nextStatus;
  if (nextStatus === 'delivered' && prevStatus !== 'delivered') {
    const driver = store.deliveryDrivers.find((d) => d.id === order.assignedDriverId && d.tenantId === tenantId);
    if (driver) {
      driver.completedDeliveries = Number(driver.completedDeliveries || 0) + 1;
      driver.walletBalanceDzd = Math.round((Number(driver.walletBalanceDzd || 0) + Number(order.driverShareDzd || 0)) * 100) / 100;
      driver.totalEarningsDzd = Math.round((Number(driver.totalEarningsDzd || 0) + Number(order.driverShareDzd || 0)) * 100) / 100;
      driver.status = 'available';
    }
    const openSession = (store.bizflowCashSessions || []).find((s) => s.tenantId === tenantId && s.status === 'open');
    if (openSession && order.paymentMethod === 'cash_on_delivery') {
      openSession.cashSalesDzd = Math.round((Number(openSession.cashSalesDzd || 0) + Number(order.totalPriceDzd || 0)) * 100) / 100;
      openSession.expectedCashDzd = Number(openSession.openingFloatDzd || 0) + Number(openSession.cashSalesDzd || 0);
    }
    recordAudit(store, {
      organizationId: tenantId,
      user: authCtx.user,
      action: 'delivery.order_delivered',
      entity: 'delivery_order',
      entityId: order.id,
      summaryAr: `تسليم الطلب (${order.orderNo}) بنجاح — أُضيف ${order.driverShareDzd} دج لمحفظة المندوب`,
      summaryFr: `Commande livrée (${order.orderNo}) — part livreur ${order.driverShareDzd} DZD`,
      summaryEn: `Delivery order completed (${order.orderNo}) — credited ${order.driverShareDzd} DZD to driver wallet`,
      details: { orderNo: order.orderNo, driverShareDzd: order.driverShareDzd, totalPriceDzd: order.totalPriceDzd },
      ip: getClientIp(req),
    });
  } else if (nextStatus === 'cancelled') {
    const driver = store.deliveryDrivers.find((d) => d.id === order.assignedDriverId && d.tenantId === tenantId);
    if (driver && driver.status === 'on_delivery') driver.status = 'available';
  }
  writeStore(store);
  res.json({ ok: true, order, routeCheck, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/delivery/promos', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureDeliveryStore(store);
  const code = String(req.body?.code || '').trim().toUpperCase();
  const discountType = req.body?.discountType === 'flat' ? 'flat' : 'percent';
  const value = Number(req.body?.value);
  if (!code || !Number.isFinite(value) || value <= 0) {
    return res.status(400).json({ error: 'يرجى إدخال كود خصم صالح وقيمة موجبة' });
  }
  // Wassalni rule: percent <= 90
  if (discountType === 'percent' && value > 90) {
    return res.status(400).json({ error: 'نسبة الخصم لا يمكن أن تتجاوز 90%' });
  }
  const dup = store.deliveryPromos.find((p) => p.tenantId === tenantId && p.code === code);
  if (dup) {
    return res.status(409).json({ error: `كود الخصم (${code}) موجود مسبقاً لهذه المؤسسة` });
  }
  const promo = {
    id: randomDeliveryId('prm'),
    tenantId,
    code,
    discountType,
    value,
    maxDiscountDzd: Math.max(0, Number(req.body?.maxDiscountDzd || (discountType === 'percent' ? 300 : value))),
    usageLimit: Math.max(1, Number(req.body?.usageLimit || 100)),
    usedCount: 0,
    active: true,
    createdAt: new Date().toISOString(),
  };
  store.deliveryPromos.unshift(promo);
  writeStore(store);
  res.status(201).json({ ok: true, promo, state: buildHydratedResponse(store, authCtx, req) });
});

}
