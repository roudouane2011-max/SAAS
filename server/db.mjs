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
    if (!parsed || !parsed.settings || !Array.isArray(parsed.clients)) {
      const seed = cloneSeed();
      writeStore(seed);
      return seed;
    }
    return parsed;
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
  const directClientMrrUsd = clients.reduce((acc, c) => acc + Number(c.mrrUsd || 0), 0);
  const planMrrUsd = plans.reduce((acc, p) => acc + Number(p.subscribers || 0) * Number(p.priceMonthlyUsd || 0), 0);
  // Combine active portfolio MRR realistically
  const totalMrrUsd = Math.round((directClientMrrUsd + planMrrUsd) * 1.0);
  const totalArrUsd = totalMrrUsd * 12;
  const vipClientsCount = plans
    .filter((p) => p.vip)
    .reduce((acc, p) => acc + Number(p.subscribers || 0), 0) +
    clients.filter((c) => c.tier === 'DIAMOND' || c.tier === 'PLATINUM').length;
  const totalSubscribers = plans.reduce((acc, p) => acc + Number(p.subscribers || 0), 0) + clients.length;

  const allSteps = (store.roadmap || []).flatMap((p) => p.steps || []);
  const completedSteps = allSteps.filter((s) => s.done).length;
  const roadmapPercent = allSteps.length ? Math.round((completedSteps / allSteps.length) * 100) : 0;

  const doneTasks = (store.tasks || []).filter((t) => t.stage === 'done').length;
  const tasksProgress = store.tasks?.length ? Math.round((doneTasks / store.tasks.length) * 100) : 0;

  const launchReadiness = Math.min(
    100,
    Math.round(roadmapPercent * 0.65 + Math.min(clients.length * 3, 20) + Math.min(tasksProgress * 0.15, 15))
  );

  // Keep latest month of history synced with live MRR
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
    retentionRate: 98.4,
    churnRate: 1.6,
    growthRate: 28.6,
    uptime: 99.98,
    roadmapPercent,
    completedSteps,
    totalSteps: allSteps.length,
    launchReadiness,
    monthlyHistory,
  };
}
