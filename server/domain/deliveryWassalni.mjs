import crypto from 'node:crypto';

/**
 * EL GOLEA CLOUD — Phase 6 Wave 6D: Wassalni 58 Heritage Delivery & Drivers Engine
 * Faithful to EL GOLEA DEV's wassalni (route_math.dart, 58-wilaya pricing, promos <= 90%, driver wallet).
 */

export const ALGERIA_WILAYAS_58 = [
  { code: '01', nameAr: 'أدرار', nameFr: 'Adrar', regionAr: 'الجنوب', lat: 27.8743, lng: -0.2939 },
  { code: '02', nameAr: 'الشلف', nameFr: 'Chlef', regionAr: 'الغرب', lat: 36.1653, lng: 1.3345 },
  { code: '03', nameAr: 'الأغواط', nameFr: 'Laghouat', regionAr: 'الهضاب', lat: 33.8, lng: 2.8651 },
  { code: '04', nameAr: 'أم البواقي', nameFr: 'Oum El Bouaghi', regionAr: 'الشرق', lat: 35.8754, lng: 7.1135 },
  { code: '05', nameAr: 'باتنة', nameFr: 'Batna', regionAr: 'الشرق', lat: 35.5559, lng: 6.1741 },
  { code: '06', nameAr: 'بجاية', nameFr: 'Béjaïa', regionAr: 'الشمال', lat: 36.7509, lng: 5.0567 },
  { code: '07', nameAr: 'بسكرة', nameFr: 'Biskra', regionAr: 'الهضاب', lat: 34.85, lng: 5.728 },
  { code: '08', nameAr: 'بشار', nameFr: 'Béchar', regionAr: 'الجنوب', lat: 31.6167, lng: -2.2167 },
  { code: '09', nameAr: 'البليدة', nameFr: 'Blida', regionAr: 'الشمال', lat: 36.47, lng: 2.83 },
  { code: '10', nameAr: 'البويرة', nameFr: 'Bouira', regionAr: 'الشمال', lat: 36.3749, lng: 3.902 },
  { code: '11', nameAr: 'تمنراست', nameFr: 'Tamanrasset', regionAr: 'الجنوب', lat: 22.785, lng: 5.5228 },
  { code: '12', nameAr: 'تبسة', nameFr: 'Tébessa', regionAr: 'الشرق', lat: 35.4042, lng: 8.1242 },
  { code: '13', nameAr: 'تلمسان', nameFr: 'Tlemcen', regionAr: 'الغرب', lat: 34.8783, lng: -1.315 },
  { code: '14', nameAr: 'تيارت', nameFr: 'Tiaret', regionAr: 'الهضاب', lat: 35.371, lng: 1.317 },
  { code: '15', nameAr: 'تيزي وزو', nameFr: 'Tizi Ouzou', regionAr: 'الشمال', lat: 36.7118, lng: 4.0459 },
  { code: '16', nameAr: 'الجزائر العاصمة', nameFr: 'Alger', regionAr: 'الشمال', lat: 36.7538, lng: 3.0588 },
  { code: '17', nameAr: 'الجلفة', nameFr: 'Djelfa', regionAr: 'الهضاب', lat: 34.6728, lng: 3.263 },
  { code: '18', nameAr: 'جيجل', nameFr: 'Jijel', regionAr: 'الشمال', lat: 36.8206, lng: 5.7667 },
  { code: '19', nameAr: 'سطيف', nameFr: 'Sétif', regionAr: 'الشرق', lat: 36.1911, lng: 5.4137 },
  { code: '20', nameAr: 'سعيدة', nameFr: 'Saïda', regionAr: 'الهضاب', lat: 34.8303, lng: 0.1517 },
  { code: '21', nameAr: 'سكيكدة', nameFr: 'Skikda', regionAr: 'الشرق', lat: 36.8792, lng: 6.9075 },
  { code: '22', nameAr: 'سيدي بلعباس', nameFr: 'Sidi Bel Abbès', regionAr: 'الغرب', lat: 35.1899, lng: -0.6308 },
  { code: '23', nameAr: 'عنابة', nameFr: 'Annaba', regionAr: 'الشرق', lat: 36.9, lng: 7.7667 },
  { code: '24', nameAr: 'قالمة', nameFr: 'Guelma', regionAr: 'الشرق', lat: 36.4621, lng: 7.4261 },
  { code: '25', nameAr: 'قسنطينة', nameFr: 'Constantine', regionAr: 'الشرق', lat: 36.365, lng: 6.6147 },
  { code: '26', nameAr: 'المدية', nameFr: 'Médéa', regionAr: 'الشمال', lat: 36.2675, lng: 2.7539 },
  { code: '27', nameAr: 'مستغانم', nameFr: 'Mostaganem', regionAr: 'الغرب', lat: 35.9312, lng: 0.0892 },
  { code: '28', nameAr: 'المسيلة', nameFr: "M'Sila", regionAr: 'الهضاب', lat: 35.7058, lng: 4.5419 },
  { code: '29', nameAr: 'معسكر', nameFr: 'Mascara', regionAr: 'الغرب', lat: 35.3966, lng: 0.1403 },
  { code: '30', nameAr: 'ورقلة', nameFr: 'Ouargla', regionAr: 'الجنوب', lat: 31.9493, lng: 5.325 },
  { code: '31', nameAr: 'وهران', nameFr: 'Oran', regionAr: 'الغرب', lat: 35.6987, lng: -0.6349 },
  { code: '32', nameAr: 'البيض', nameFr: 'El Bayadh', regionAr: 'الهضاب', lat: 33.6832, lng: 1.0224 },
  { code: '33', nameAr: 'إليزي', nameFr: 'Illizi', regionAr: 'الجنوب', lat: 26.4833, lng: 8.4667 },
  { code: '34', nameAr: 'برج بوعريريج', nameFr: 'Bordj Bou Arréridj', regionAr: 'الشرق', lat: 36.0732, lng: 4.7611 },
  { code: '35', nameAr: 'بومرداس', nameFr: 'Boumerdès', regionAr: 'الشمال', lat: 36.7664, lng: 3.4772 },
  { code: '36', nameAr: 'الطارف', nameFr: 'El Tarf', regionAr: 'الشرق', lat: 36.7672, lng: 8.3138 },
  { code: '37', nameAr: 'تندوف', nameFr: 'Tindouf', regionAr: 'الجنوب', lat: 27.6711, lng: -8.1474 },
  { code: '38', nameAr: 'تيسمسيلت', nameFr: 'Tissemsilt', regionAr: 'الهضاب', lat: 35.6072, lng: 1.8108 },
  { code: '39', nameAr: 'الوادي', nameFr: 'El Oued', regionAr: 'الجنوب', lat: 33.3561, lng: 6.8632 },
  { code: '40', nameAr: 'خنشلة', nameFr: 'Khenchela', regionAr: 'الشرق', lat: 35.4358, lng: 7.1433 },
  { code: '41', nameAr: 'سوق أهراس', nameFr: 'Souk Ahras', regionAr: 'الشرق', lat: 36.2864, lng: 7.9501 },
  { code: '42', nameAr: 'تيبازة', nameFr: 'Tipaza', regionAr: 'الشمال', lat: 36.5897, lng: 2.4475 },
  { code: '43', nameAr: 'ميلة', nameFr: 'Mila', regionAr: 'الشرق', lat: 36.4503, lng: 6.2644 },
  { code: '44', nameAr: 'عين الدفلى', nameFr: 'Aïn Defla', regionAr: 'الغرب', lat: 36.2642, lng: 1.9679 },
  { code: '45', nameAr: 'النعامة', nameFr: 'Naâma', regionAr: 'الهضاب', lat: 33.2667, lng: -0.3167 },
  { code: '46', nameAr: 'عين تموشنت', nameFr: 'Aïn Témouchent', regionAr: 'الغرب', lat: 35.2975, lng: -1.1404 },
  { code: '47', nameAr: 'غرداية', nameFr: 'Ghardaïa', regionAr: 'الجنوب', lat: 32.4909, lng: 3.6737 },
  { code: '48', nameAr: 'غليزان', nameFr: 'Relizane', regionAr: 'الغرب', lat: 35.7373, lng: 0.5556 },
  { code: '49', nameAr: 'تيميمون', nameFr: 'Timimoun', regionAr: 'الجنوب', lat: 29.2639, lng: 0.2306 },
  { code: '50', nameAr: 'برج باجي مختار', nameFr: 'Bordj Badji Mokhtar', regionAr: 'الجنوب', lat: 21.3278, lng: 0.9542 },
  { code: '51', nameAr: 'أولاد جلال', nameFr: 'Ouled Djellal', regionAr: 'الهضاب', lat: 34.4333, lng: 5.0667 },
  { code: '52', nameAr: 'بني عباس', nameFr: 'Béni Abbès', regionAr: 'الجنوب', lat: 30.1333, lng: -2.1667 },
  { code: '53', nameAr: 'عين صالح', nameFr: 'In Salah', regionAr: 'الجنوب', lat: 27.2, lng: 2.4833 },
  { code: '54', nameAr: 'عين قزام', nameFr: 'In Guezzam', regionAr: 'الجنوب', lat: 19.5686, lng: 5.7694 },
  { code: '55', nameAr: 'تقرت', nameFr: 'Touggourt', regionAr: 'الجنوب', lat: 33.1053, lng: 6.0678 },
  { code: '56', nameAr: 'جانت', nameFr: 'Djanet', regionAr: 'الجنوب', lat: 24.5539, lng: 9.4853 },
  { code: '57', nameAr: 'المغير', nameFr: "El M'Ghair", regionAr: 'الجنوب', lat: 33.9514, lng: 5.9222 },
  { code: '58', nameAr: 'المنيعة', nameFr: 'El Menia', regionAr: 'الجنوب', lat: 30.5833, lng: 2.8833 },
];

export function findWilaya(code) {
  const padded = String(code || '').trim().padStart(2, '0');
  return ALGERIA_WILAYAS_58.find((w) => w.code === padded) || null;
}

/**
 * Haversine distance in kilometers (exact port of wassalni/route_math.dart).
 */
export function haversineKm(a, b) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(s)) * 10) / 10;
}

/**
 * Polyline point snapping & off-route deviation in meters (exact port of wassalni/route_math.dart projectOnRoute).
 */
export function projectOnRoute(route, p) {
  if (!Array.isArray(route) || route.length === 0) return { point: p, distAlongM: 0, offRouteM: 0 };
  if (route.length === 1) return { point: route[0], distAlongM: 0, offRouteM: Math.round(haversineKm(route[0], p) * 1000) };
  const cosLat = Math.cos((p.lat * Math.PI) / 180);
  const x = (q) => (q.lng - p.lng) * 111320.0 * cosLat;
  const y = (q) => (q.lat - p.lat) * 110540.0;
  let bestPoint = route[0];
  let bestAlong = 0;
  let bestOff = Infinity;
  let along = 0;
  for (let i = 0; i + 1 < route.length; i++) {
    const a = route[i];
    const b = route[i + 1];
    const ax = x(a);
    const ay = y(a);
    const dx = x(b) - ax;
    const dy = y(b) - ay;
    const len2 = dx * dx + dy * dy;
    let t = 0;
    if (len2 > 0) {
      t = -(ax * dx + ay * dy) / len2;
      if (t < 0) t = 0;
      if (t > 1) t = 1;
    }
    const px = ax + dx * t;
    const py = ay + dy * t;
    const off = Math.sqrt(px * px + py * py);
    const segLen = haversineKm(a, b) * 1000;
    if (off < bestOff) {
      bestOff = off;
      bestAlong = along + segLen * t;
      bestPoint = {
        lat: a.lat + (b.lat - a.lat) * t,
        lng: a.lng + (b.lng - a.lng) * t,
      };
    }
    along += segLen;
  }
  return {
    point: { lat: Math.round(bestPoint.lat * 10000) / 10000, lng: Math.round(bestPoint.lng * 10000) / 10000 },
    distAlongM: Math.round(bestAlong),
    offRouteM: Math.round(bestOff),
  };
}

export const VEHICLE_MULTIPLIERS = { bike: 0.85, moto: 1.0, car: 1.35, van: 1.75 };

export const DEFAULT_DELIVERY_PRICING = {
  baseFareDzd: 100,
  perKmRateDzd: 32,
  minFareDzd: 200,
  intercityBaseDzd: 450,
  driverSharePct: 80,
  platformFeePct: 20,
};

export function ensureDeliveryStore(store) {
  store.deliveryDrivers = store.deliveryDrivers || [];
  store.deliveryOrders = store.deliveryOrders || [];
  store.deliveryPromos = store.deliveryPromos || [];
  store.deliveryPricingByTenant = store.deliveryPricingByTenant || {};
}

export function getDeliveryPricing(store, tenantId) {
  ensureDeliveryStore(store);
  if (!store.deliveryPricingByTenant[tenantId]) {
    store.deliveryPricingByTenant[tenantId] = { ...DEFAULT_DELIVERY_PRICING };
  }
  return store.deliveryPricingByTenant[tenantId];
}

export function computeDeliveryQuote(store, tenantId, params) {
  const pricing = getDeliveryPricing(store, tenantId);
  const fromW = findWilaya(params.pickupWilaya || '47') || findWilaya('47');
  const toW = findWilaya(params.dropoffWilaya || '47') || fromW;

  const pickupCoords =
    Number.isFinite(Number(params.pickupLat)) && Number.isFinite(Number(params.pickupLng))
      ? { lat: Number(params.pickupLat), lng: Number(params.pickupLng) }
      : { lat: fromW.lat, lng: fromW.lng };
  const dropoffCoords =
    Number.isFinite(Number(params.dropoffLat)) && Number.isFinite(Number(params.dropoffLng))
      ? { lat: Number(params.dropoffLat), lng: Number(params.dropoffLng) }
      : { lat: toW.lat, lng: toW.lng };

  const isIntercity = fromW.code !== toW.code;
  let distanceKm = Number(params.manualDistanceKm);
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
    const rawDist = haversineKm(pickupCoords, dropoffCoords);
    // Road factor ~1.25x over straight-line Haversine; intra-wilaya minimum 3.5 km if same coords
    distanceKm = isIntercity ? Math.max(15, Math.round(rawDist * 1.22 * 10) / 10) : Math.max(3.5, Math.round(rawDist * 1.25 * 10) / 10);
  } else {
    distanceKm = Math.round(distanceKm * 10) / 10;
  }

  const vehicleType = ['bike', 'moto', 'car', 'van'].includes(params.vehicleType) ? params.vehicleType : 'moto';
  const multiplier = VEHICLE_MULTIPLIERS[vehicleType] || 1.0;
  const baseFareDzd = pricing.baseFareDzd;
  const perKmRateDzd = Math.round(pricing.perKmRateDzd * multiplier * 100) / 100;
  const distanceFareDzd = Math.round(distanceKm * perKmRateDzd);
  const intercitySurchargeDzd = isIntercity ? pricing.intercityBaseDzd : 0;
  const southRegionFee = fromW.regionAr === 'الجنوب' && isIntercity ? 150 : 0;

  const subtotalDzd = Math.max(pricing.minFareDzd, baseFareDzd + distanceFareDzd + intercitySurchargeDzd + southRegionFee);

  // Apply promo code if provided
  let promoCode = null;
  let discountDzd = 0;
  let promoError = null;
  if (params.promoCode) {
    const code = String(params.promoCode).trim().toUpperCase();
    const promo = (store.deliveryPromos || []).find((p) => p.tenantId === tenantId && p.code === code && p.active);
    if (!promo) {
      promoError = `كود الخصم (${code}) غير صالح أو غير مفعّل`;
    } else if (promo.usageLimit > 0 && Number(promo.usedCount || 0) >= promo.usageLimit) {
      promoError = `كود الخصم (${code}) استُنفد بالكامل`;
    } else {
      promoCode = promo.code;
      if (promo.discountType === 'percent') {
        const rawDisc = Math.round((subtotalDzd * promo.value) / 100);
        discountDzd = promo.maxDiscountDzd > 0 ? Math.min(rawDisc, promo.maxDiscountDzd) : rawDisc;
      } else {
        discountDzd = Math.min(subtotalDzd, promo.value);
      }
    }
  }

  const totalPriceDzd = Math.max(pricing.minFareDzd - 50, subtotalDzd - discountDzd);
  const etaMinutes = isIntercity
    ? Math.max(45, Math.round((distanceKm / 65) * 60) + 20)
    : Math.max(15, Math.round((distanceKm / 35) * 60) + 10);
  const driverShareDzd = Math.round((totalPriceDzd * pricing.driverSharePct) / 100);

  return {
    orderType: isIntercity ? 'intercity' : 'local',
    pickupWilaya: fromW,
    dropoffWilaya: toW,
    pickupCoords,
    dropoffCoords,
    vehicleType,
    vehicleMultiplier: multiplier,
    distanceKm,
    baseFareDzd,
    perKmRateDzd,
    distanceFareDzd,
    intercitySurchargeDzd: intercitySurchargeDzd + southRegionFee,
    subtotalDzd,
    promoCode,
    promoId: promoCode ? (store.deliveryPromos || []).find((p) => p.tenantId === tenantId && p.code === promoCode)?.id || null : null,
    discountDzd,
    promoError,
    totalPriceDzd,
    driverShareDzd,
    platformFeeDzd: totalPriceDzd - driverShareDzd,
    etaMinutes,
    routeWaypoints: [pickupCoords, dropoffCoords],
  };
}

export function randomDeliveryId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

export function genDeliveryCode(prefix) {
  return `${prefix}-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
}
