import { and, db, eq, or } from "@repo/db";
import {
  planPaymentsTable,
  planPricesTable,
  usersTable,
  type SelectPlanPayment,
} from "@repo/db/schema";
import { rateLimit } from "./rate-limit";
import {
  createRazorpayOrder,
  fetchRazorpayPayment,
  isRazorpayInternationalPaymentsError,
  razorpayConfig,
  razorpayConfigured,
  verifyRazorpaySignature,
} from "./razorpay";
import { isEndedStatus, isPaidStatus } from "./subscriptions";
import { getEffectivePlanKey } from "./plans";
import { resolveUserBillingCurrency } from "./billing";
import { getPlanExpiryDate, type PlanBillingCycle } from "./plan-expiry";

export type PaidPlan = "pro" | "enterprise";
export type { PlanBillingCycle } from "./plan-expiry";

const PLAN_RANK = { free: 0, pro: 1, enterprise: 2 } as const;

export class PlanPaymentError extends Error {
  constructor(
    message: string,
    readonly statusCode: number = 400,
  ) {
    super(message);
    this.name = "PlanPaymentError";
  }
}

export async function createPlanOrderForUser(input: {
  userId: string;
  plan: PaidPlan;
  cycle: PlanBillingCycle;
  headers: Headers;
}) {
  const limited = await rateLimit(`plan-purchase:${input.userId}`, {
    limit: 6,
    windowMs: 60_000,
  });
  if (limited.limited) {
    throw new PlanPaymentError(
      "Too many checkout attempts. Please wait a moment and try again.",
      429,
    );
  }
  if (!razorpayConfigured()) {
    throw new PlanPaymentError("Payments are not configured yet. Please contact support.", 503);
  }

  const [user] = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      plan: usersTable.plan,
      planStatus: usersTable.planStatus,
      planExpiresAt: usersTable.planExpiresAt,
      subscriptionId: usersTable.subscriptionId,
      subscriptionStatus: usersTable.subscriptionStatus,
    })
    .from(usersTable)
    .where(eq(usersTable.id, input.userId))
    .limit(1)
    .execute();
  if (!user) throw new PlanPaymentError("User not found.", 404);

  if (user.subscriptionId && !isEndedStatus(user.subscriptionStatus)) {
    throw new PlanPaymentError(
      "Your Pro plan has an active or pending recurring subscription. One-time plan purchases are unavailable until that subscription ends.",
      409,
    );
  }

  const currentPlan = getEffectivePlanKey(user);
  if (PLAN_RANK[input.plan] <= PLAN_RANK[currentPlan]) {
    throw new PlanPaymentError(
      currentPlan === input.plan
        ? `You are already on the ${input.plan === "pro" ? "Pro" : "Enterprise"} plan.`
        : "You already have an equal or higher plan.",
      409,
    );
  }

  const currency = await resolveUserBillingCurrency(input.userId, input.headers);
  const [price] = await db
    .select({
      monthlyAmount: planPricesTable.monthlyAmount,
      yearlyTotalAmount: planPricesTable.yearlyTotalAmount,
    })
    .from(planPricesTable)
    .where(and(eq(planPricesTable.planId, input.plan), eq(planPricesTable.currency, currency)))
    .limit(1)
    .execute();
  if (!price) {
    throw new PlanPaymentError(
      `Pricing for ${input.plan} in ${currency} is unavailable. Please contact support.`,
      503,
    );
  }

  const amount = input.cycle === "monthly" ? price.monthlyAmount : price.yearlyTotalAmount;
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new PlanPaymentError(
      "This plan price is not configured correctly. Please contact support.",
      503,
    );
  }

  let order: Awaited<ReturnType<typeof createRazorpayOrder>>;
  try {
    order = await createRazorpayOrder({
      amountPaise: amount,
      currency,
      receipt: `plan_${input.userId.slice(0, 8)}_${Date.now()}`.slice(0, 40),
      notes: {
        userId: input.userId,
        plan: input.plan,
        cycle: input.cycle,
      },
    });
  } catch (error) {
    if (currency === "USD" && isRazorpayInternationalPaymentsError(error)) {
      throw new PlanPaymentError(
        "USD payments are not enabled for this Razorpay account. Enable international payments in Razorpay or choose INR.",
        503,
      );
    }
    throw error;
  }

  if (order.currency !== currency) {
    throw new PlanPaymentError("Razorpay returned an unexpected payment currency.", 503);
  }

  await db
    .insert(planPaymentsTable)
    .values({
      userId: input.userId,
      planId: input.plan,
      cycle: input.cycle,
      amount: order.amountPaise,
      currency,
      razorpayOrderId: order.id,
    })
    .execute();

  const config = razorpayConfig();
  if (!config) {
    throw new PlanPaymentError("Payments are not configured yet. Please contact support.", 503);
  }
  return {
    orderId: order.id,
    amount: order.amountPaise,
    currency,
    keyId: config.keyId,
    name: user.name,
    email: user.email,
    plan: input.plan,
    cycle: input.cycle,
  };
}

export async function verifyPlanOrderForUser(input: {
  userId: string;
  orderId: string;
  paymentId: string;
  signature: string;
}) {
  const limited = await rateLimit(`plan-verify:${input.userId}`, {
    limit: 10,
    windowMs: 60_000,
  });
  if (limited.limited) {
    throw new PlanPaymentError(
      "Too many payment verification attempts. Please wait a moment and try again.",
      429,
    );
  }

  const [row] = await db
    .select()
    .from(planPaymentsTable)
    .where(
      and(
        eq(planPaymentsTable.razorpayOrderId, input.orderId),
        eq(planPaymentsTable.userId, input.userId),
      ),
    )
    .limit(1)
    .execute();
  if (!row) {
    throw new PlanPaymentError("This payment does not belong to your account.", 404);
  }

  if (
    !verifyRazorpaySignature({
      orderId: input.orderId,
      paymentId: input.paymentId,
      signature: input.signature,
    })
  ) {
    throw new PlanPaymentError("Payment verification failed. Please retry checkout.", 400);
  }

  if (row.status === "paid") {
    return { activated: false, alreadyPaid: true };
  }

  const payment = await fetchRazorpayPayment(input.paymentId);
  if (
    payment.order_id !== row.razorpayOrderId ||
    payment.amount !== row.amount ||
    payment.currency !== row.currency
  ) {
    throw new PlanPaymentError("The payment details do not match this order.", 400);
  }
  if (payment.status !== "captured") {
    throw new PlanPaymentError(
      "Razorpay has not captured this payment yet. Please retry in a moment.",
      409,
    );
  }

  return activatePlanPayment(row, input.paymentId, payment.amount, payment.currency);
}

async function activatePlanPayment(
  paymentRow: SelectPlanPayment,
  paymentId: string,
  amount: number,
  currency: string,
): Promise<{ activated: boolean; alreadyPaid: boolean }> {
  if (amount !== paymentRow.amount || currency !== paymentRow.currency) {
    throw new Error("Captured Razorpay payment does not match the saved plan order");
  }

  return db.transaction(async (tx) => {
    const [locked] = await tx
      .select()
      .from(planPaymentsTable)
      .where(eq(planPaymentsTable.id, paymentRow.id))
      .for("update")
      .limit(1)
      .execute();
    if (!locked) throw new Error("Plan payment record disappeared");
    if (locked.status === "paid") {
      return { activated: false, alreadyPaid: true };
    }

    const [user] = await tx
      .select({
        plan: usersTable.plan,
        planStatus: usersTable.planStatus,
        planStartedAt: usersTable.planStartedAt,
        planExpiresAt: usersTable.planExpiresAt,
        subscriptionId: usersTable.subscriptionId,
        subscriptionStatus: usersTable.subscriptionStatus,
      })
      .from(usersTable)
      .where(eq(usersTable.id, locked.userId))
      .limit(1)
      .execute();
    if (!user) throw new Error("Plan payment user not found");

    const now = new Date();
    const currentPlan = getEffectivePlanKey(user, now);
    const startsAt =
      currentPlan === locked.planId && user.planExpiresAt && user.planExpiresAt > now
        ? user.planExpiresAt
        : now;
    const periodEnd = getPlanExpiryDate(startsAt, locked.cycle);

    const [updatedPayment] = await tx
      .update(planPaymentsTable)
      .set({
        status: "paid",
        razorpayPaymentId: paymentId,
        paidAt: now,
        periodStart: startsAt,
        periodEnd,
      })
      .where(eq(planPaymentsTable.id, locked.id))
      .returning({ id: planPaymentsTable.id })
      .execute();
    if (!updatedPayment) return { activated: false, alreadyPaid: true };

    if (user.subscriptionId && isPaidStatus(user.subscriptionStatus)) {
      return { activated: false, alreadyPaid: false };
    }
    if (PLAN_RANK[currentPlan] > PLAN_RANK[locked.planId]) {
      return { activated: false, alreadyPaid: false };
    }

    await tx
      .update(usersTable)
      .set({
        plan: locked.planId,
        billingCycle: locked.cycle,
        planStatus: "active",
        planStartedAt:
          currentPlan === locked.planId && user.planStartedAt ? user.planStartedAt : startsAt,
        planExpiresAt: periodEnd,
        planUpdatedAt: now,
      })
      .where(eq(usersTable.id, locked.userId))
      .execute();

    return { activated: true, alreadyPaid: false };
  });
}

type RazorpayPaymentWebhook = {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string | null;
        amount?: number;
        currency?: string;
      };
    };
    refund?: {
      entity?: {
        payment_id?: string;
      };
    };
  };
};

/** Applies a signed payment.captured/payment.failed event to the plan ledger. */
export async function applyRazorpayPlanPaymentEvent(
  payload: RazorpayPaymentWebhook,
): Promise<{ handled: boolean }> {
  const event = payload.event;
  if (
    event !== "payment.captured" &&
    event !== "payment.failed" &&
    event !== "payment.refunded" &&
    event !== "refund.processed"
  ) {
    return { handled: false };
  }

  if (event === "payment.refunded" || event === "refund.processed") {
    const paymentId =
      payload.payload?.payment?.entity?.id ?? payload.payload?.refund?.entity?.payment_id;
    if (!paymentId) return { handled: false };
    const [payment] = await db
      .select({ id: planPaymentsTable.id })
      .from(planPaymentsTable)
      .where(eq(planPaymentsTable.razorpayPaymentId, paymentId))
      .limit(1)
      .execute();
    if (!payment) return { handled: false };
    await db
      .update(planPaymentsTable)
      .set({ status: "refunded" })
      .where(and(eq(planPaymentsTable.id, payment.id), eq(planPaymentsTable.status, "paid")))
      .execute();
    return { handled: true };
  }

  const entity = payload.payload?.payment?.entity;
  if (
    !entity?.id ||
    !entity.order_id ||
    typeof entity.amount !== "number" ||
    typeof entity.currency !== "string"
  ) {
    return { handled: false };
  }

  const [row] = await db
    .select()
    .from(planPaymentsTable)
    .where(eq(planPaymentsTable.razorpayOrderId, entity.order_id))
    .limit(1)
    .execute();
  if (!row) return { handled: false };
  if (row.amount !== entity.amount || row.currency !== entity.currency) {
    throw new Error("Razorpay webhook amount or currency does not match plan order");
  }

  if (event === "payment.failed") {
    await db
      .update(planPaymentsTable)
      .set({ status: "failed", razorpayPaymentId: entity.id })
      .where(
        and(
          eq(planPaymentsTable.id, row.id),
          or(eq(planPaymentsTable.status, "created"), eq(planPaymentsTable.status, "failed")),
        ),
      )
      .execute();
    return { handled: true };
  }

  await activatePlanPayment(row, entity.id, entity.amount, entity.currency);
  return { handled: true };
}
