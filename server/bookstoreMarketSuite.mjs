import crypto from 'node:crypto';
import { formatArabicTafqeet } from './phase6Suite.mjs';

/**
 * EL GOLEA CLOUD — Phase 6: Bookstore & Supermarket Pro Suite
 * Combines LibrairiePro (Bookstore ISBN/Author/Publisher, Counter Services) &
 * ElectroMeublePro (V12 Promotions, DLC Batch Radar, Loyalty, Smart Reorder).
 */

export function ensureMarketProStore(store) {
  store.marketBatches = store.marketBatches || [];
  store.marketPromotions = store.marketPromotions || [];
  store.marketSuppliers = store.marketSuppliers || [];
  store.marketPosSales = store.marketPosSales || [];
}

export function computeDlcStatus(expiryDate, now = new Date()) {
  if (!expiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(expiryDate))) {
    return { dlcStatus: 'NON_PERISHABLE', daysLeft: null };
  }
  const exp = new Date(`${expiryDate}T12:00:00Z`);
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12, 0, 0));
  const daysLeft = Math.ceil((exp.getTime() - today.getTime()) / 86400000);
  if (daysLeft < 0) return { dlcStatus: 'EXPIRED', daysLeft };
  if (daysLeft <= 30) return { dlcStatus: 'EXPIRING_SOON', daysLeft };
  return { dlcStatus: 'SAFE', daysLeft };
}

export function buildMarketOverview(store, tenantId) {
  ensureMarketProStore(store);
  const batches = (store.marketBatches || [])
    .filter((b) => b.tenantId === tenantId)
    .map((b) => ({ ...b, ...computeDlcStatus(b.expiryDate) }));
  const promotions = (store.marketPromotions || []).filter((p) => p.tenantId === tenantId);
  const suppliers = (store.marketSuppliers || []).filter((s) => s.tenantId === tenantId);
  const sales = (store.marketPosSales || []).filter((s) => s.tenantId === tenantId).slice(0, 50);

  const lowStockAlerts = batches.filter((b) => Number(b.stockQty) <= Number(b.minStockAlert));
  const expiringSoon = batches.filter((b) => b.dlcStatus === 'EXPIRING_SOON');
  const expired = batches.filter((b) => b.dlcStatus === 'EXPIRED');

  const byCategory = {};
  for (const b of batches) {
    byCategory[b.category] = (byCategory[b.category] || 0) + 1;
  }
  const stockValuationCostDzd = Math.round(batches.reduce((a, b) => a + Number(b.stockQty || 0) * Number(b.costPriceDzd || 0), 0));
  const stockValuationRetailDzd = Math.round(batches.reduce((a, b) => a + Number(b.stockQty || 0) * Number(b.sellPriceDzd || 0), 0));
  const totalSalesDzd = sales.reduce((a, s) => a + Number(s.totalDzd || 0), 0);

  return {
    batches,
    promotions,
    suppliers,
    sales,
    lowStockAlerts,
    expiringSoon,
    expired,
    summary: {
      totalBatches: batches.length,
      booksCount: byCategory.books || 0,
      stationeryCount: byCategory.stationery || 0,
      groceryCount: (byCategory.grocery || 0) + (byCategory.produce || 0) + (byCategory.dairy || 0),
      weighableCount: batches.filter((b) => ['kg', 'g'].includes(b.unit)).length,
      lowStockCount: lowStockAlerts.length,
      expiringSoonCount: expiringSoon.length,
      expiredCount: expired.length,
      activePromotionsCount: promotions.filter((p) => p.active).length,
      suppliersCount: suppliers.length,
      stockValuationCostDzd,
      stockValuationRetailDzd,
      totalSalesDzd,
    },
  };
}

export function computeMarketLinePrice(batch, { qty, weightGrams, promoCode, promotions }) {
  const isWeighable = batch.unit === 'kg' || batch.unit === 'g';
  let billedQty = Number(qty || 1);
  if (isWeighable) {
    if (Number(weightGrams) > 0) {
      billedQty = batch.unit === 'g' ? Number(weightGrams) : Number(weightGrams) / 1000;
    } else {
      billedQty = Math.max(0.05, Number(qty || 1));
    }
  } else {
    billedQty = Math.max(1, Number(qty || 1));
  }

  const unitSellDzd = Number(batch.sellPriceDzd || 0);
  const subtotalDzd = Math.round(billedQty * unitSellDzd);
  let discountDzd = 0;
  let appliedPromo = null;

  if (promoCode) {
    const code = String(promoCode).trim().toUpperCase();
    const promo = (promotions || []).find(
      (p) => p.tenantId === batch.tenantId && p.promoCode === code && p.active && (!p.sku || p.sku === batch.sku)
    );
    if (promo) {
      appliedPromo = promo.promoCode;
      if (Number(promo.promoPriceDzd) > 0 && Number(promo.promoPriceDzd) < unitSellDzd && !isWeighable) {
        discountDzd = Math.round((unitSellDzd - Number(promo.promoPriceDzd)) * billedQty);
      } else if (Number(promo.discountPct) > 0) {
        discountDzd = Math.round((subtotalDzd * Number(promo.discountPct)) / 100);
      }
    }
  }

  return {
    billedQty: Math.round(billedQty * 1000) / 1000,
    unitSellDzd,
    subtotalDzd,
    discountDzd,
    totalDzd: Math.max(0, subtotalDzd - discountDzd),
    appliedPromo,
    tafqeetAr: formatArabicTafqeet(Math.max(0, subtotalDzd - discountDzd), 'DZD'),
  };
}

export function randomMarketId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

export function genMarketCode(prefix) {
  return `${prefix}-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
}
