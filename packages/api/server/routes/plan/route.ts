import { z } from "zod";
import { db, eq } from "@repo/db";

import { PLAN_FEATURE_KEYS, planPricesTable, usersTable } from "@repo/db/schema";

import { router, publicProcedure, protectedProcedure } from "../../trpc";
import { inferBillingCurrency, resolveUserBillingCurrency } from "../../utils/billing";
import { getPlanCatalogue, getUserPlanKey, normalizeEntitlements } from "../../utils/plans";

const TAGS = ["Plans"];

const planOutput = z.object({
  key: z.enum(["free", "pro", "enterprise"]),
  name: z.string(),
  tagline: z.string().nullable(),
  prices: z.array(
    z.object({
      currency: z.enum(["INR", "USD"]),
      monthlyAmount: z.number().int(),
      yearlyTotalAmount: z.number().int(),
    }),
  ),
  features: z.array(z.string()),
  entitlements: z.record(z.string(), z.union([z.boolean(), z.number().nullable()])),
  sortOrder: z.number().int(),
});

export const planRouter = router({
  /**
   * Public plan catalogue and currency price matrix for marketing and checkout.
   */
  list: publicProcedure
    .meta({ openapi: { method: "GET", path: "/plans", tags: TAGS } })
    .input(z.undefined())
    .output(
      z.object({
        plans: z.array(planOutput),
        features: z.array(z.string()),
        currentPlan: z.enum(["free", "pro", "enterprise"]).nullable(),
        billingCurrency: z.enum(["INR", "USD"]),
      }),
    )
    .query(async ({ ctx }) => {
      const rows = await getPlanCatalogue();
      const prices = await db
        .select({
          planId: planPricesTable.planId,
          currency: planPricesTable.currency,
          monthlyAmount: planPricesTable.monthlyAmount,
          yearlyTotalAmount: planPricesTable.yearlyTotalAmount,
        })
        .from(planPricesTable)
        .execute();
      const billingCurrency = ctx.user
        ? await resolveUserBillingCurrency(ctx.user.id, ctx.headers)
        : inferBillingCurrency(ctx.headers);

      return {
        plans: rows.map((row) => ({
          key: row.key,
          name: row.name,
          tagline: row.tagline ?? null,
          prices: prices
            .filter((price) => price.planId === row.key)
            .map(({ currency, monthlyAmount, yearlyTotalAmount }) => ({
              currency,
              monthlyAmount,
              yearlyTotalAmount,
            })),
          features: row.features ?? [],
          entitlements: normalizeEntitlements(row.entitlements),
          sortOrder: row.sortOrder,
        })),
        features: [...PLAN_FEATURE_KEYS],
        currentPlan: ctx.user ? await getUserPlanKey(ctx.user.id) : null,
        billingCurrency,
      };
    }),

  setBillingCurrency: protectedProcedure
    .meta({
      openapi: {
        method: "POST",
        path: "/plans/billing-currency",
        tags: TAGS,
      },
    })
    .input(z.object({ currency: z.enum(["INR", "USD"]) }))
    .output(z.object({ billingCurrency: z.enum(["INR", "USD"]) }))
    .mutation(async ({ ctx, input }) => {
      await db
        .update(usersTable)
        .set({ billingCurrency: input.currency })
        .where(eq(usersTable.id, ctx.user.id))
        .execute();
      return { billingCurrency: input.currency };
    }),
});
