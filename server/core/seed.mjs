// Wave 12B — INITIAL_SEED composer (ADR-045).
// The monolithic seed.mjs (3,744 lines) is split by domain into ./seed/*.mjs
// slices (verbatim text — dynamic hashes/trial dates still compute at import);
// this module spreads them back into the single INITIAL_SEED db.mjs consumes.
import { tenantsSeed } from './seed/tenants.mjs';
import { plansOpsSeed } from './seed/plans-ops.mjs';
import { commerceSeed } from './seed/commerce.mjs';
import { schoolSeed } from './seed/school.mjs';
import { accountingSeed } from './seed/accounting.mjs';
import { clinicSeed } from './seed/clinic.mjs';
import { deliveryMarketSeed } from './seed/delivery-market.mjs';
import { platformSeed } from './seed/platform.mjs';
import { gamingSeed } from './seed/gaming.mjs';

export const INITIAL_SEED = {
  ...tenantsSeed,
  ...plansOpsSeed,
  ...commerceSeed,
  ...schoolSeed,
  ...accountingSeed,
  ...clinicSeed,
  ...deliveryMarketSeed,
  ...platformSeed,
  ...gamingSeed,
};
