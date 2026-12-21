/**
 * Catalog: the single source of truth for plans, prices and entitlements.
 *
 * Copy this file per product and edit. Nothing else in the module needs to know
 * what your plans are called — entitlements are resolved from this object.
 */

export const catalog = {
  productId: 'demo-app',
  name: 'Demo App',

  /**
   * Entitlements are capability strings. Code checks these; customers buy plans.
   * Never gate on a plan id — plans change, capabilities should not.
   */
  entitlements: {
    core: 'The free tier: the app works, with limits',
    pro: 'Unlimited use of the paid features',
    cloud_sync: 'Data syncs between devices',
    priority_support: 'Email answered within one business day',
    lifetime_badge: 'Marks an early supporter account',
  },

  plans: {
    free: {
      id: 'free',
      name: 'Free',
      type: 'free',
      price: { INR: 0, USD: 0 },
      entitlements: ['core'],
      limits: { projects: 3, exports_per_month: 5 },
    },

    pro_monthly: {
      id: 'pro_monthly',
      name: 'Pro — monthly',
      type: 'subscription',
      interval: 'month',
      price: { INR: 299, USD: 4.99 },
      entitlements: ['core', 'pro', 'cloud_sync'],
      limits: { projects: null, exports_per_month: null },
      // Provider identifiers. The adapters map incoming webhooks back to a plan.
      providerIds: {
        revenuecat: 'pro_monthly:monthly',
        razorpay_plan: 'plan_REPLACE_MONTHLY',
        paddle_price: 'pri_REPLACE_MONTHLY',
        gumroad_product: null,
      },
    },

    pro_annual: {
      id: 'pro_annual',
      name: 'Pro — annual',
      type: 'subscription',
      interval: 'year',
      price: { INR: 2499, USD: 39 },
      entitlements: ['core', 'pro', 'cloud_sync', 'priority_support'],
      limits: { projects: null, exports_per_month: null },
      providerIds: {
        revenuecat: 'pro_annual:annual',
        razorpay_plan: 'plan_REPLACE_ANNUAL',
        paddle_price: 'pri_REPLACE_ANNUAL',
        gumroad_product: null,
      },
    },

    lifetime: {
      id: 'lifetime',
      name: 'Lifetime',
      type: 'one_time',
      price: { INR: 4999, USD: 79 },
      entitlements: ['core', 'pro', 'cloud_sync', 'priority_support', 'lifetime_badge'],
      limits: { projects: null, exports_per_month: null },
      providerIds: {
        razorpay_plan: null,
        paddle_price: 'pri_REPLACE_LIFETIME',
        gumroad_product: 'gumroad_lifetime',
      },
    },
  },
};

/**
 * Which key inside plan.providerIds holds this provider's identifier. The keys are
 * named for the *thing* (a Razorpay plan, a Paddle price) rather than the provider,
 * so the mapping has to be explicit.
 */
const PROVIDER_ID_KEY = {
  revenuecat: 'revenuecat',
  razorpay: 'razorpay_plan',
  paddle: 'paddle_price',
  gumroad: 'gumroad_product',
};

/** Look up a plan by a provider's own product identifier. */
export function planByProviderId(catalogObj, provider, id) {
  if (!id) return null;
  const key = PROVIDER_ID_KEY[provider] || provider;
  for (const plan of Object.values(catalogObj.plans)) {
    const ids = plan.providerIds || {};
    if (ids[key] === id) return plan;
  }
  return null;
}

export function planById(catalogObj, id) {
  return catalogObj.plans[id] || null;
}

/** Every entitlement a set of plans grants. */
export function entitlementsFor(catalogObj, planIds) {
  const out = new Set();
  for (const id of planIds) {
    const plan = catalogObj.plans[id];
    if (!plan) continue;
    for (const e of plan.entitlements) out.add(e);
  }
  return out;
}
