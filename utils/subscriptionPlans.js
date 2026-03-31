const SUBSCRIPTION_PLANS = {
  basic: {
    key: "basic",
    name: "Basic",
    description: "Free plan with up to 2 property posts.",
    priceInr: 0,
    pricePaise: 0,
    propertyLimit: 2,
  },
  silver: {
    key: "silver",
    name: "Silver",
    description: "Starts at Rs.99 and allows 2 more property posts.",
    priceInr: 99,
    pricePaise: 9900,
    propertyLimit: 4,
  },
  gold: {
    key: "gold",
    name: "Gold",
    description: "Allows 5 more property posts than Basic.",
    priceInr: 199,
    pricePaise: 19900,
    propertyLimit: 7,
  },
  pro: {
    key: "pro",
    name: "Pro",
    description: "Allows 10 more property posts than Basic.",
    priceInr: 599,
    pricePaise: 59900,
    propertyLimit: 12,
  },
};

const LEGACY_PLAN_ALIASES = {
  free: "basic",
  standard: "gold",
  premium: "pro",
};

function normalizePlanKey(plan) {
  if (!plan) return "basic";
  const key = String(plan).toLowerCase().trim();
  return SUBSCRIPTION_PLANS[key]
    ? key
    : LEGACY_PLAN_ALIASES[key] || "basic";
}

function getPlanConfig(plan) {
  return SUBSCRIPTION_PLANS[normalizePlanKey(plan)];
}

function getAllPlans() {
  return Object.values(SUBSCRIPTION_PLANS);
}

module.exports = {
  SUBSCRIPTION_PLANS,
  normalizePlanKey,
  getPlanConfig,
  getAllPlans,
};
