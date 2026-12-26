// Wave 12C — delivery types, split verbatim from the former types.ts monolith (ADR-046).
export interface DeliveryDriverRecord {
  id: string;
  tenantId: string;
  driverCode: string;
  fullName: string;
  phoneNormalized: string;
  vehicleType: 'bike' | 'moto' | 'car' | 'van';
  wilayaCode: string;
  commune: string;
  status: 'available' | 'on_delivery' | 'offline';
  rating: number;
  completedDeliveries: number;
  walletBalanceDzd: number;
  totalEarningsDzd: number;
  createdAt: string;
}

export interface DeliveryOrderRecord {
  id: string;
  tenantId: string;
  orderNo: string;
  orderType: 'local' | 'intercity';
  senderName: string;
  senderPhone: string;
  pickupWilaya: string;
  pickupCommune: string;
  receiverName: string;
  receiverPhone: string;
  dropoffWilaya: string;
  dropoffCommune: string;
  packageDesc: string;
  vehicleType: 'bike' | 'moto' | 'car' | 'van';
  distanceKm: number;
  baseFareDzd: number;
  perKmRateDzd: number;
  intercitySurchargeDzd: number;
  promoCode?: string | null;
  discountDzd: number;
  totalPriceDzd: number;
  driverShareDzd: number;
  etaMinutes: number;
  assignedDriverId?: string | null;
  status: 'pending' | 'assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'cancelled';
  paymentMethod: string;
  routeWaypoints: { lat: number; lng: number }[];
  createdAt: string;
}

export interface DeliveryPromoRecord {
  id: string;
  tenantId: string;
  code: string;
  discountType: 'percent' | 'flat';
  value: number;
  maxDiscountDzd: number;
  usageLimit: number;
  usedCount: number;
  active: boolean;
  createdAt: string;
}
