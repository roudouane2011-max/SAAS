import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_SEED } from './seed.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function cloneSeed() {
  return JSON.parse(JSON.stringify(INITIAL_SEED));
}

function hydrateStore(raw) {
  const seed = cloneSeed();
  if (!raw || typeof raw !== 'object') return seed;
  const merged = { ...seed, ...raw };
  merged.settings = { ...seed.settings, ...(raw.settings || {}) };
  // Ensure newly added multi-industry collections exist even on older store.json
  const arrayKeys = [
    'clients',
    'plans',
    'tasks',
    'roadmap',
    'conciergeTickets',
    'activity',
    'monthlyHistory',
    'schoolClasses',
    'schoolStudents',
    'retailProducts',
    'retailSales',
    'accountingEntries',
    'accountantFilings',
    'clinicAppointments',
    'customSectors',
  ];
  for (const key of arrayKeys) {
    if (!Array.isArray(raw[key])) {
      merged[key] = seed[key];
    }
  }
  return merged;
}

export function readStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const seed = cloneSeed();
      writeStore(seed);
      return seed;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    const hydrated = hydrateStore(parsed);
    return hydrated;
  } catch {
    const seed = cloneSeed();
    writeStore(seed);
    return seed;
  }
}

export function writeStore(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  return data;
}

export function resetStore() {
  const seed = cloneSeed();
  writeStore(seed);
  return seed;
}

export function computeSummaryMetrics(store) {
  const clients = store.clients || [];
  const plans = store.plans || [];
  const schoolStudents = store.schoolStudents || [];
  const retailProducts = store.retailProducts || [];
  const retailSales = store.retailSales || [];
  const accountingEntries = store.accountingEntries || [];
  const clinicAppointments = store.clinicAppointments || [];
  const customSectors = store.customSectors || [];

  const directClientMrrUsd = clients.reduce((acc, c) => acc + Number(c.mrrUsd || 0), 0);
  const planMrrUsd = plans.reduce((acc, p) => acc + Number(p.subscribers || 0) * Number(p.priceMonthlyUsd || 0), 0);
  const totalMrrUsd = Math.round(directClientMrrUsd + planMrrUsd);
  const totalArrUsd = totalMrrUsd * 12;

  const vipClientsCount =
    plans.filter((p) => p.vip).reduce((acc, p) => acc + Number(p.subscribers || 0), 0) +
    clients.filter((c) => c.tier === 'DIAMOND' || c.tier === 'PLATINUM').length;
  const totalSubscribers = plans.reduce((acc, p) => acc + Number(p.subscribers || 0), 0) + clients.length;

  const allSteps = (store.roadmap || []).flatMap((p) => p.steps || []);
  const completedSteps = allSteps.filter((s) => s.done).length;
  const roadmapPercent = allSteps.length ? Math.round((completedSteps / allSteps.length) * 100) : 0;

  const doneTasks = (store.tasks || []).filter((t) => t.stage === 'done').length;
  const tasksProgress = store.tasks?.length ? Math.round((doneTasks / store.tasks.length) * 100) : 0;

  const launchReadiness = Math.min(
    100,
    Math.round(roadmapPercent * 0.6 + Math.min(clients.length * 2.5, 20) + Math.min(tasksProgress * 0.2, 20))
  );

  // Schools metrics
  const schoolCollectedUsd = schoolStudents.reduce((acc, s) => acc + Number(s.feePaidUsd || 0), 0);
  const schoolRemainingUsd = schoolStudents.reduce(
    (acc, s) => acc + Math.max(0, Number(s.feeTotalUsd || 0) - Number(s.feePaidUsd || 0)),
    0
  );
  const presentCount = schoolStudents.filter((s) => s.attendance === 'present' || s.attendance === 'late').length;
  const schoolAttendanceRate = schoolStudents.length
    ? Math.round((presentCount / schoolStudents.length) * 100)
    : 100;

  // Retail metrics
  const retailTotalSalesUsd = retailSales.reduce((acc, s) => acc + Number(s.totalUsd || 0), 0);
  const retailTotalProfitUsd = retailSales.reduce((acc, s) => acc + Number(s.profitUsd || 0), 0);
  const retailLowStockCount = retailProducts.filter((p) => Number(p.stock) <= Number(p.minStockAlert || 5)).length;

  // Accounting metrics
  const accountingIncomeUsd = accountingEntries
    .filter((e) => e.type === 'income')
    .reduce((acc, e) => acc + Number(e.amountUsd || 0), 0);
  const accountingExpenseUsd = accountingEntries
    .filter((e) => e.type === 'expense')
    .reduce((acc, e) => acc + Number(e.amountUsd || 0), 0);
  const accountingNetProfitUsd = accountingIncomeUsd - accountingExpenseUsd;

  // Clinics metrics
  const clinicAppointmentsCount = clinicAppointments.length;
  const clinicRevenueUsd = clinicAppointments
    .filter((a) => a.status !== 'cancelled')
    .reduce((acc, a) => acc + Number(a.feeUsd || 0), 0);

  // Custom sectors metrics
  const customSectorsRevUsd = customSectors.reduce((acc, s) => acc + Number(s.monthlyRevUsd || 0), 0);
  const sectorsCount = 5 + customSectors.length; // Schools + Retail + Accounting + Clinics + CRM + Custom

  const monthlyHistory = (store.monthlyHistory || []).map((item, idx, arr) =>
    idx === arr.length - 1
      ? { ...item, mrrUsd: totalMrrUsd, vipClients: vipClientsCount }
      : item
  );

  return {
    mrrUsd: totalMrrUsd,
    arrUsd: totalArrUsd,
    activeClientsCount: clients.length,
    vipClientsCount,
    totalSubscribers,
    retentionRate: 98.6,
    churnRate: 1.4,
    growthRate: 31.2,
    uptime: 99.98,
    roadmapPercent,
    completedSteps,
    totalSteps: allSteps.length,
    launchReadiness,
    monthlyHistory,
    sectorsCount,
    schoolStudentsCount: schoolStudents.length,
    schoolCollectedUsd,
    schoolRemainingUsd,
    schoolAttendanceRate,
    retailTotalSalesUsd,
    retailTotalProfitUsd,
    retailLowStockCount,
    accountingIncomeUsd,
    accountingExpenseUsd,
    accountingNetProfitUsd,
    clinicAppointmentsCount,
    clinicRevenueUsd,
    customSectorsRevUsd,
  };
}
