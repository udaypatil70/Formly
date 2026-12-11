import { db } from "./index";
import { planPricesTable } from "./schema";

/** Placeholder amounts in each currency's smallest unit; update these to change pricing. */
const PLAN_PRICE_SEEDS = [
  { planId: "pro", currency: "INR", monthlyAmount: 49_900, yearlyTotalAmount: 479_000 },
  { planId: "pro", currency: "USD", monthlyAmount: 900, yearlyTotalAmount: 8_600 },
  {
    planId: "enterprise",
    currency: "INR",
    monthlyAmount: 199_900,
    yearlyTotalAmount: 1_919_000,
  },
  {
    planId: "enterprise",
    currency: "USD",
    monthlyAmount: 2_900,
    yearlyTotalAmount: 27_800,
  },
] as const;

/** Upserts the editable default prices for paid plans. */
export async function seedPlanPrices() {
  for (const price of PLAN_PRICE_SEEDS) {
    await db
      .insert(planPricesTable)
      .values(price)
      .onConflictDoUpdate({
        target: [planPricesTable.planId, planPricesTable.currency],
        set: {
          monthlyAmount: price.monthlyAmount,
          yearlyTotalAmount: price.yearlyTotalAmount,
        },
      })
      .execute();
  }
}
