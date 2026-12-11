import { and, db, eq, isNull } from "@repo/db";
import { usersTable } from "@repo/db/schema";
import { inferBillingCurrency, type BillingCurrency } from "./billing-currency";

export { inferBillingCurrency, type BillingCurrency } from "./billing-currency";

/**
 * Persist the request-derived default once, then always honor the user's saved
 * currency choice. The currency is a preference; amounts still come from the
 * server-side plan_prices table.
 */
export async function resolveUserBillingCurrency(
  userId: string,
  headers: Headers,
): Promise<BillingCurrency> {
  const [user] = await db
    .select({ billingCurrency: usersTable.billingCurrency })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1)
    .execute();
  if (!user) throw new Error("User not found while resolving billing currency");
  if (user.billingCurrency) return user.billingCurrency;

  const inferred = inferBillingCurrency(headers);
  await db
    .update(usersTable)
    .set({ billingCurrency: inferred })
    .where(and(eq(usersTable.id, userId), isNull(usersTable.billingCurrency)))
    .execute();

  const [updated] = await db
    .select({ billingCurrency: usersTable.billingCurrency })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1)
    .execute();
  return updated?.billingCurrency ?? inferred;
}
