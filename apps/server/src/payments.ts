import { z } from "zod";
import { createHash } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { logger } from "@repo/logger";
import { createContext } from "@repo/api/server/context";
import { verifyRazorpayWebhookSignature } from "@repo/api/server/utils/razorpay";
import { applyRazorpayWebhookEvent } from "@repo/api/server/utils/payments";
import {
  applyRazorpayPlanPaymentEvent,
  createPlanOrderForUser,
  PlanPaymentError,
  verifyPlanOrderForUser,
} from "@repo/api/server/utils/plan-payments";
import { applyRazorpaySubscriptionEvent } from "@repo/api/server/utils/subscriptions";
import {
  claimRazorpayWebhookEvent,
  completeRazorpayWebhookEvent,
  failRazorpayWebhookEvent,
  isSettledStatus,
} from "@repo/api/server/utils/razorpay-events";
import { emitPaymentTransitions } from "@repo/api/server/utils/webhooks";

const createPlanOrderInput = z
  .object({
    plan: z.enum(["pro", "enterprise"]),
    cycle: z.enum(["monthly", "yearly"]),
  })
  .strict();

const verifyPlanPaymentInput = z
  .object({
    orderId: z.string().min(1).max(255),
    paymentId: z.string().min(1).max(255),
    signature: z.string().regex(/^[a-f0-9]{64}$/i),
  })
  .strict();

function handlePlanPaymentError(error: unknown, res: Response, operation: string, userId: string) {
  if (error instanceof PlanPaymentError) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  logger.error(operation, {
    userId,
    errorName: error instanceof Error ? error.name : "UnknownError",
  });
  return res.status(500).json({
    error: "We couldn't process this payment request. Please try again.",
  });
}

/**
 * Razorpay webhook endpoint. Razorpay POSTs signed JSON events here
 * (payment.captured / payment.failed / subscription.activated /
 * subscription.cancelled, ...). The raw body is captured by the `verify`
 * hook on `express.json()` and verified against `x-razorpay-signature`
 * before any DB change happens.
 *
 * Every delivery is first claimed in `razorpay_webhook_events` using the
 * `x-razorpay-event-id` header. That makes retries and dashboard replays a
 * no-op, which is essential for one-way transitions like `payment.refunded`.
 */
export function paymentsRouter(): Router {
  const router = Router();

  router.post("/create-order", async (req: Request, res: Response, next) => {
    const body =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : null;
    // This path is also used by existing public form-payment orders. Let those
    // requests continue to the OpenAPI router; plan orders are strictly parsed.
    if (!body || (!("plan" in body) && !("cycle" in body))) return next();

    const parsed = createPlanOrderInput.safeParse(body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid plan or billing cycle." });
    }

    let userId: string | null = null;
    try {
      const context = await createContext({ req });
      if (!context.user) {
        return res.status(401).json({ error: "Please sign in to upgrade your plan." });
      }
      userId = context.user.id;
      const order = await createPlanOrderForUser({
        ...parsed.data,
        userId,
        headers: context.headers,
      });
      return res.status(200).json(order);
    } catch (error) {
      if (userId) {
        return handlePlanPaymentError(error, res, "Plan order creation failed", userId);
      }
      logger.error("Plan order creation failed", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
      return res.status(500).json({
        error: "We couldn't process this payment request. Please try again.",
      });
    }
  });

  router.post("/verify", async (req: Request, res: Response) => {
    const parsed = verifyPlanPaymentInput.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid payment verification details." });
    }

    let userId: string | null = null;
    try {
      const context = await createContext({ req });
      userId = context.user?.id ?? null;
      if (!userId) {
        return res.status(401).json({ error: "Please sign in to verify this payment." });
      }
      const result = await verifyPlanOrderForUser({ ...parsed.data, userId });
      return res.status(200).json(result);
    } catch (error) {
      if (userId) {
        return handlePlanPaymentError(error, res, "Plan payment verification failed", userId);
      }
      logger.error("Plan payment verification failed", {
        errorName: error instanceof Error ? error.name : "UnknownError",
      });
      return res.status(500).json({
        error: "We couldn't verify this payment. Please try again.",
      });
    }
  });

  router.post("/webhook", async (req, res) => {
    const signature =
      typeof req.headers["x-razorpay-signature"] === "string"
        ? req.headers["x-razorpay-signature"]
        : null;

    const rawBody: unknown = (req as Express.Request & { rawBody?: Buffer }).rawBody;
    const raw = Buffer.isBuffer(rawBody)
      ? rawBody.toString("utf8")
      : typeof rawBody === "string"
        ? rawBody
        : "";

    if (!verifyRazorpayWebhookSignature(raw, signature)) {
      return res.status(400).json({ error: "Invalid signature" });
    }

    const headerEventId = req.headers["x-razorpay-event-id"];
    // Razorpay always sends the header. The body hash is a defensive fallback
    // so a replay still cannot run twice if a proxy strips it.
    const eventId = (
      typeof headerEventId === "string" && headerEventId.trim().length > 0
        ? headerEventId.trim()
        : `body:${createHash("sha256").update(raw).digest("hex")}`
    ).slice(0, 255);

    const body: Record<string, unknown> =
      req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : {};
    const event = typeof body.event === "string" ? body.event : "unknown";

    let claim;
    try {
      claim = await claimRazorpayWebhookEvent({ eventId, event, payload: body });
    } catch (error) {
      logger.error("Razorpay webhook claim failed", { error, eventId });
      return res.status(500).json({ error: "Internal server error" });
    }

    if (claim.kind === "duplicate") {
      // Settled duplicates are safe to acknowledge. An in-flight duplicate
      // must receive a non-2xx so Razorpay retries after the first attempt
      // either commits or is reclaimed as stale.
      const settled = isSettledStatus(claim.status);
      return res.status(settled ? 200 : 409).json({
        received: true,
        duplicate: true,
        status: claim.status,
      });
    }

    try {
      const planPaymentResult = await applyRazorpayPlanPaymentEvent(
        body as Parameters<typeof applyRazorpayPlanPaymentEvent>[0],
      );
      if (planPaymentResult.handled) {
        await completeRazorpayWebhookEvent(claim.id, "processed");
        return res.status(200).json({ received: true, handled: true, kind: "plan-payment" });
      }

      const paymentResult = await applyRazorpayWebhookEvent(body);
      if (paymentResult.handled) {
        // Refunds in particular happen entirely on Razorpay's side, so this is
        // the only place the app learns about them. A partial refund leaves
        // the row `paid`, so only forward rows that actually reached a new
        // terminal state.
        const isRefundEvent =
          body.event === "payment.refunded" || body.event === "refund.processed";
        const transitioned = isRefundEvent
          ? paymentResult.rows.filter((row) => row.status === "refunded")
          : paymentResult.rows;
        void emitPaymentTransitions(transitioned);
        await completeRazorpayWebhookEvent(claim.id, "processed");
        return res.status(200).json({ received: true, handled: true, kind: "payment" });
      }

      const subscriptionResult = await applyRazorpaySubscriptionEvent(body);
      await completeRazorpayWebhookEvent(
        claim.id,
        subscriptionResult.handled ? "processed" : "ignored",
      );
      return res.status(200).json({
        received: true,
        handled: subscriptionResult.handled,
        kind: subscriptionResult.handled ? "subscription" : "unhandled",
      });
    } catch (error) {
      await failRazorpayWebhookEvent(claim.id, error).catch(() => undefined);
      logger.error("Razorpay webhook processing error", { error, eventId });
      return res.status(500).json({ error: "Internal server error" });
    }
  });

  return router;
}
