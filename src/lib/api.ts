// Wave 12C — API facade (ADR-046). Domain partials live in ./api/*.ts;
// this file composes the public { api } surface and re-exports session helpers unchanged.

import { authOrgApi } from './api/auth-org';
import { clientsApi } from './api/clients';
import { commerceApi } from './api/commerce';
import { accountingApi } from './api/accounting';
import { clinicApi } from './api/clinic';
import { platformApi } from './api/platform';
import { aiBuilderApi } from './api/ai-builder';
import { opsApi } from './api/ops';
import { commerceProApi } from './api/commerce-pro';
import { deliveryApi } from './api/delivery';
import { marketSchoolApi } from './api/market-school';
import { launchSyncApi } from './api/launch-sync';
import { aiCompanyApi } from './api/ai-company';
import { storefrontApi } from './api/storefront';
import { providersApi } from './api/providers';
import { autopartsApi } from './api/autoparts';
import { gamingApi } from './api/gaming';
import { pricingApi } from './api/pricing';

export { setAuthCredentials } from './api/core';

export const api = {
  ...authOrgApi,
  ...clientsApi,
  ...commerceApi,
  ...accountingApi,
  ...clinicApi,
  ...platformApi,
  ...aiBuilderApi,
  ...opsApi,
  ...commerceProApi,
  ...deliveryApi,
  ...marketSchoolApi,
  ...launchSyncApi,
  ...aiCompanyApi,
  ...storefrontApi,
  ...providersApi,
  ...autopartsApi,
  ...gamingApi,
  ...pricingApi,
};
