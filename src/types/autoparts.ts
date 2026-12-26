// Wave 12C — autoparts types, split verbatim from the former types.ts monolith (ADR-046).
export type AutoVehicleType = 'car' | 'truck' | 'bus' | 'motorcycle' | 'heavy_machinery' | 'agricultural';

export interface AutoFitment {
  vehicleType: string;
  make: string;
  model: string;
  yearFrom: number;
  yearTo: number;
  engine: string;
}

export interface AutoPart {
  id: string;
  tenantId: string;
  sku: string;
  oemRef: string;
  nameAr: string;
  nameEn: string;
  brand: string;
  category: string;
  condition: string;
  purchasePriceDzd: number;
  salePriceDzd: number;
  stockQty: number;
  minStock: number;
  locationBin: string;
  supplierName: string;
  warrantyMonths: number;
  coreChargeDzd: number;
  supersededById: string | null;
  supersededBy?: string | null;
  resolvedCurrentSku?: string;
  fitments: AutoFitment[];
  createdAt: string;
  updatedAt: string;
}

export interface AutoVehicle {
  id: string;
  tenantId: string;
  vehicleType: AutoVehicleType | string;
  plate: string;
  vin: string;
  make: string;
  model: string;
  year: number;
  engine: string;
  color: string;
  ownerName: string;
  ownerPhone: string;
  createdAt: string;
}

export interface AutoSaleLine {
  partId: string;
  sku: string;
  oemRef: string;
  nameAr: string;
  qty: number;
  unitPriceDzd: number;
  purchasePriceDzd: number;
  lineTotalDzd: number;
  coreChargeDzd: number;
  warrantyUntil: string | null;
}

export interface AutoPartSale {
  id: string;
  tenantId: string;
  invoiceNo: string;
  vehicleId: string | null;
  vehicleLabel: string | null;
  clientName: string;
  lines: AutoSaleLine[];
  subtotalDzd: number;
  coreTotalDzd: number;
  totalDzd: number;
  profitDzd: number;
  paymentMethod: string;
  createdBy: string;
  createdAt: string;
}

export interface AutoPartsOverview {
  parts: AutoPart[];
  vehicles: AutoVehicle[];
  sales: AutoPartSale[];
  alerts: AutoPart[];
  stats: {
    partsCount: number;
    vehiclesCount: number;
    stockValueDzd: number;
    salesCount: number;
    salesTotalDzd: number;
    profitDzd: number;
    coreOutstandingDzd: number;
  };
}
