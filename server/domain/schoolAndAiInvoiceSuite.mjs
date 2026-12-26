import crypto from 'node:crypto';
import { formatArabicTafqeet } from './phase6Suite.mjs';

/**
 * EL GOLEA CLOUD — Phase 6 Wave 6E:
 *  1. School SaaS Pro + Safe CSV / Excel Staging Import (with Formula Injection Guard)
 *  2. AI Supplier Invoice Scanner (ElectroMeublePro/AiInvoiceService heritage:
 *     SHA-256 dedup, intelligent Algerian line parser, self-learning SupplierProductAlias, 1-click restock)
 *  3. Strict isolation of legacy EL NAJAH SCHOOL server & Acer 8GB RAM guardrails preserved.
 */

export function ensureSchoolAndAiStore(store) {
  store.schoolImportBatches = store.schoolImportBatches || [];
  store.schoolTuitionFees = store.schoolTuitionFees || [];
  store.aiSupplierInvoices = store.aiSupplierInvoices || [];
  store.supplierProductAliases = store.supplierProductAliases || [];
}

export function sanitizeCsvCell(value) {
  let str = String(value ?? '').trim();
  if (/^[=+\-@]/.test(str)) {
    return { safe: str.replace(/^[=+\-@]+/, ''), formulaInjectionBlocked: true };
  }
  return { safe: str, formulaInjectionBlocked: false };
}

export function escapeCsvExportCell(value) {
  let s = String(value ?? '');
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  if (/[",\n\r;]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function parseDelimitedRows(rawText) {
  const lines = String(rawText || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return { headers: [], rows: [] };

  // Auto-detect Algerian Excel delimiter: semicolon ';', comma ',', or tab '\t'
  const first = lines[0];
  let delim = ',';
  if (first.includes(';') && first.split(';').length >= first.split(',').length) delim = ';';
  else if (first.includes('\t') && first.split('\t').length >= first.split(',').length) delim = '\t';

  const splitLine = (line) => {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === delim && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
  const rows = lines.slice(1).map((line, idx) => {
    const cols = splitLine(line);
    const obj = { __rowNum: idx + 2 };
    headers.forEach((h, i) => {
      obj[h] = cols[i] !== undefined ? cols[i] : '';
    });
    return obj;
  });
  return { headers, rows };
}

export function validateAndStageCsvImport({ dataset, fileName, rawCsvText }) {
  const { rows } = parseDelimitedRows(rawCsvText);
  let formulaInjectionBlocked = 0;
  const validItems = [];
  const errors = [];

  const sanitizeRow = (r) => {
    const clean = {};
    for (const [k, v] of Object.entries(r)) {
      if (k === '__rowNum') {
        clean[k] = v;
        continue;
      }
      const { safe, formulaInjectionBlocked: blocked } = sanitizeCsvCell(v);
      if (blocked) formulaInjectionBlocked += 1;
      clean[k] = safe;
    }
    return clean;
  };

  for (const rawRow of rows) {
    const r = sanitizeRow(rawRow);
    const rowNum = r.__rowNum;
    if (dataset === 'students') {
      const name = r.name || r.student_name || r['الاسم'] || r['اسم_التلميذ'] || '';
      const className = r.class_name || r.class || r['القسم'] || r['الفوج'] || 'القسم العام';
      const guardianName = r.guardian_name || r.guardian || r['الولي'] || r['اسم_الولي'] || '';
      const guardianPhone = r.guardian_phone || r.phone || r['الهاتف'] || '';
      const feeDzd = Number(r.fee_dzd || r.fee || r['الرسوم'] || 0);
      if (!name) {
        errors.push({ row: rowNum, reason: 'اسم التلميذ مطلوب' });
        continue;
      }
      if (guardianPhone && !/^0[567]\d{8}$/.test(guardianPhone.replace(/[\s\-()]/g, ''))) {
        errors.push({ row: rowNum, reason: `رقم هاتف الولي غير صالح (${guardianPhone}) — يجب أن يبدأ بـ 05/06/07` });
        continue;
      }
      if (!Number.isFinite(feeDzd) || feeDzd < 0) {
        errors.push({ row: rowNum, reason: 'قيمة الرسوم الدراسية غير صالحة' });
        continue;
      }
      validItems.push({
        row: rowNum,
        name,
        className,
        guardianName: guardianName || 'ولي الأمر',
        guardianPhone: guardianPhone ? guardianPhone.replace(/[\s\-()]/g, '') : '',
        feeDzd,
      });
    } else if (dataset === 'products') {
      const nameAr = r.name_ar || r.name || r['المنتج'] || r['الاسم'] || '';
      const sku = (r.sku || r['الرمز'] || '').toUpperCase();
      const category = r.category || r['الفئة'] || 'grocery';
      const unit = r.unit || r['الوحدة'] || 'unit';
      const stockQty = Number(r.stock_qty || r.stock || r['الكمية'] || 0);
      const sellPriceDzd = Number(r.sell_price_dzd || r.sell_price || r['سعر_البيع'] || 0);
      const costPriceDzd = Number(r.cost_price_dzd || r.cost_price || r['سعر_التكلفة'] || sellPriceDzd);
      if (!nameAr || !sku) {
        errors.push({ row: rowNum, reason: 'اسم المنتج والرمز SKU مطلوبان' });
        continue;
      }
      if (!Number.isFinite(stockQty) || stockQty < 0 || !Number.isFinite(sellPriceDzd) || sellPriceDzd <= 0) {
        errors.push({ row: rowNum, reason: 'الكمية أو سعر البيع بالدينار غير صالح' });
        continue;
      }
      validItems.push({
        row: rowNum,
        nameAr,
        sku,
        category: ['books', 'stationery', 'grocery', 'produce', 'dairy'].includes(category) ? category : 'grocery',
        unit: ['unit', 'kg', 'g', 'pack'].includes(unit) ? unit : 'unit',
        stockQty,
        sellPriceDzd,
        costPriceDzd: Math.max(0, costPriceDzd),
      });
    } else {
      const supplierName = r.supplier_name || r.supplier || r['المورد'] || '';
      const invoiceNo = r.invoice_no || r['رقم_الفاتورة'] || '';
      const sku = (r.sku || '').toUpperCase();
      const qty = Number(r.qty || r['الكمية'] || 0);
      const unitCostDzd = Number(r.unit_cost_dzd || r.price || r['سعر_الوحدة'] || 0);
      if (!supplierName || !invoiceNo || !sku || qty <= 0 || unitCostDzd <= 0) {
        errors.push({ row: rowNum, reason: 'بيانات سطر الفاتورة ناقصة (المورد، رقم الفاتورة، SKU، الكمية، السعر)' });
        continue;
      }
      validItems.push({ row: rowNum, supplierName, invoiceNo, sku, qty, unitCostDzd });
    }
  }

  return {
    fileName: String(fileName || 'import.csv').trim(),
    dataset,
    totalRows: rows.length,
    validRows: validItems.length,
    invalidRows: errors.length,
    formulaInjectionBlocked,
    validItems,
    errors,
  };
}

export function computeInvoiceSha256(tenantId, supplierName, invoiceNo, rawText) {
  const normalized = `${tenantId}::${String(supplierName || '').trim().toLowerCase()}::${String(invoiceNo || '').trim().toLowerCase()}::${String(rawText || '').replace(/\s+/g, ' ').trim()}`;
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

export function normalizeLabelKey(label) {
  return String(label || '')
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Parses Algerian supplier invoice text into structured items, automatically applying
 * self-learning SupplierProductAlias mappings from ElectroMeublePro/AiInvoiceService.
 */
export function parseAlgerianSupplierInvoiceText({ tenantId, rawInvoiceText, supplierNameHint, store }) {
  const lines = String(rawInvoiceText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let supplierName = String(supplierNameHint || '').trim();
  let invoiceNo = '';
  let invoiceDate = new Date().toISOString().slice(0, 10);
  let supplierNif = '';
  const rawItems = [];

  for (const line of lines) {
    if (!supplierName && /^(?:المورد|مورد|المؤسسة|Fournisseur|Supplier)\s*[:：]\s*/i.test(line)) {
      supplierName = line.replace(/^(?:المورد|مورد|المؤسسة|Fournisseur|Supplier)\s*[:：]\s*/i, '').trim();
      continue;
    }
    if (!invoiceNo && /^(?:فاتورة|رقم الفاتورة|Facture|Invoice)\s*[:：]\s*/i.test(line)) {
      invoiceNo = line.replace(/^(?:فاتورة|رقم الفاتورة|Facture|Invoice)\s*[:：]\s*/i, '').trim();
      continue;
    }
    if (/^(?:التاريخ|Date)\s*[:：]\s*/i.test(line)) {
      const d = line.replace(/^(?:التاريخ|Date)\s*[:：]\s*/i, '').trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(d)) invoiceDate = d;
      continue;
    }
    if (/^(?:NIF|الرقم الجبائي)\s*[:：]\s*/i.test(line)) {
      supplierNif = line.replace(/^(?:NIF|الرقم الجبائي)\s*[:：]\s*/i, '').trim();
      continue;
    }
    // Line item format: Label | Qty | UnitPrice  OR  Label ; Qty ; UnitPrice  OR  Label xQty @Price
    const parts = line.split(/[|;]/).map((p) => p.trim());
    if (parts.length >= 3) {
      const qty = Number(parts[1]);
      const unitCostDzd = Number(parts[2]);
      if (parts[0] && Number.isFinite(qty) && qty > 0 && Number.isFinite(unitCostDzd) && unitCostDzd > 0) {
        rawItems.push({ rawLabel: parts[0], qty, unitCostDzd });
        continue;
      }
    }
    const rxMatch = line.match(/^(.+?)\s+[x×]\s*(\d+)\s*[@:]?\s*(\d+(?:\.\d+)?)\s*(?:دج|DZD)?$/i);
    if (rxMatch) {
      const qty = Number(rxMatch[2]);
      const unitCostDzd = Number(rxMatch[3]);
      if (qty > 0 && unitCostDzd > 0) {
        rawItems.push({ rawLabel: rxMatch[1].trim(), qty, unitCostDzd });
      }
    }
  }

  if (!supplierName) supplierName = 'مورد عام معتمد';
  if (!invoiceNo) invoiceNo = `FAT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;

  const aliases = (store.supplierProductAliases || []).filter(
    (a) => a.tenantId === tenantId && normalizeLabelKey(a.supplierName) === normalizeLabelKey(supplierName)
  );
  const batches = (store.marketBatches || []).filter((b) => b.tenantId === tenantId);

  let subtotalHtDzd = 0;
  const parsedItems = rawItems.map((it) => {
    const norm = normalizeLabelKey(it.rawLabel);
    const matchedAlias = aliases.find((a) => a.rawLabelNorm === norm);
    const matchedBatch = !matchedAlias
      ? batches.find((b) => normalizeLabelKey(b.nameAr).includes(norm) || norm.includes(normalizeLabelKey(b.nameAr)))
      : null;

    const mappedSku = matchedAlias?.mappedSku || matchedBatch?.sku || `SKU-${norm.replace(/\s+/g, '-').slice(0, 12).toUpperCase()}`;
    const mappedProductNameAr = matchedAlias?.mappedProductNameAr || matchedBatch?.nameAr || it.rawLabel;
    const lineTotalDzd = Math.round(it.qty * it.unitCostDzd);
    subtotalHtDzd += lineTotalDzd;

    if (matchedAlias) {
      matchedAlias.timesUsed = Number(matchedAlias.timesUsed || 1) + 1;
    }

    return {
      rawLabel: it.rawLabel,
      mappedSku,
      mappedProductNameAr,
      aliasMatched: Boolean(matchedAlias),
      qty: it.qty,
      unitCostDzd: it.unitCostDzd,
      lineTotalDzd,
    };
  });

  const tvaDzd = Math.round(subtotalHtDzd * 0.19);
  const totalTtcDzd = subtotalHtDzd + tvaDzd;

  return {
    supplierName,
    invoiceNo,
    invoiceDate,
    supplierNif: supplierNif || null,
    subtotalHtDzd,
    tvaDzd,
    totalTtcDzd,
    tafqeetAr: formatArabicTafqeet(totalTtcDzd, 'DZD'),
    parsedItems,
    rawTextPreview: String(rawInvoiceText || '').slice(0, 400),
  };
}

export function randomSchoolAiId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

export function genSchoolAiCode(prefix) {
  return `${prefix}-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
}
