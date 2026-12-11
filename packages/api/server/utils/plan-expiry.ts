export type PlanBillingCycle = "monthly" | "yearly";

/** Adds one calendar month or year, clamping to the target month's last day. */
export function getPlanExpiryDate(startedAt: Date, cycle: PlanBillingCycle): Date {
  const expiry = new Date(startedAt);
  const originalDay = expiry.getUTCDate();
  expiry.setUTCDate(1);
  if (cycle === "monthly") {
    expiry.setUTCMonth(expiry.getUTCMonth() + 1);
  } else {
    expiry.setUTCFullYear(expiry.getUTCFullYear() + 1);
  }
  const lastDay = new Date(
    Date.UTC(expiry.getUTCFullYear(), expiry.getUTCMonth() + 1, 0),
  ).getUTCDate();
  expiry.setUTCDate(Math.min(originalDay, lastDay));
  return expiry;
}
