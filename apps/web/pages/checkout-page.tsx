import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeftIcon, CheckIcon, CreditCardIcon, LoaderCircleIcon } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { Spinner } from "~/components/ui/spinner";
import { getApiOrigin } from "~/lib/api-origin";
import {
  formatPrice,
  usePlanCatalogue,
  type Billing,
  type BillingCurrency,
  type PlanKey,
} from "~/lib/plans";
import { loadRazorpayCheckout } from "~/lib/razorpay";
import { trpc } from "~/trpc/client";

const orderOutput = z.object({
  orderId: z.string(),
  amount: z.number().int().positive(),
  currency: z.enum(["INR", "USD"]),
  keyId: z.string(),
  name: z.string(),
  email: z.string(),
});

const verifyOutput = z.object({
  activated: z.boolean(),
  alreadyPaid: z.boolean(),
});

type PendingPayment = {
  orderId: string;
  paymentId: string;
  signature: string;
};

const PLAN_RANK: Record<PlanKey, number> = {
  free: 0,
  pro: 1,
  enterprise: 2,
};

export function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedPlan = searchParams.get("plan");
  const planKey: PlanKey | null =
    requestedPlan === "pro" || requestedPlan === "enterprise" ? requestedPlan : null;
  const requestedCycle = searchParams.get("cycle");
  const [cycle, setCycle] = useState<Billing>(requestedCycle === "monthly" ? "monthly" : "yearly");
  const requestedCurrency = searchParams.get("currency");
  const [currency, setCurrency] = useState<BillingCurrency | undefined>(
    requestedCurrency === "INR" || requestedCurrency === "USD" ? requestedCurrency : undefined,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pendingPayment, setPendingPayment] = useState<PendingPayment | null>(null);
  const utils = trpc.useUtils();
  const session = trpc.auth.getSession.useQuery();
  const subscription = trpc.subscription.getMySubscription.useQuery();
  const setCurrencyMutation = trpc.plan.setBillingCurrency.useMutation();
  const { plans, currentPlan, billingCurrency, isLoading, isError } = usePlanCatalogue(
    cycle,
    currency,
  );
  const selectedPlan = plans.find((plan) => plan.key === planKey);
  const amount =
    selectedPlan?.key === "free"
      ? 0
      : cycle === "monthly"
        ? (selectedPlan?.monthlyAmount ?? null)
        : (selectedPlan?.yearlyTotalAmount ?? null);
  const activeRecurringSubscription =
    Boolean(subscription.data?.subscriptionId) &&
    ["active", "authenticated"].includes(subscription.data?.subscriptionStatus ?? "");
  const alreadyOnPlan = Boolean(
    currentPlan && planKey && PLAN_RANK[currentPlan] >= PLAN_RANK[planKey],
  );
  const canPay =
    Boolean(planKey && selectedPlan && amount !== null && amount > 0) &&
    !alreadyOnPlan &&
    !activeRecurringSubscription &&
    !busy &&
    !setCurrencyMutation.isPending;

  useEffect(() => {
    if (!planKey) {
      navigate("/pricing", { replace: true });
    }
  }, [navigate, planKey]);

  useEffect(() => {
    if (!currency && !isLoading) setCurrency(billingCurrency);
  }, [billingCurrency, currency, isLoading]);

  const changeCycle = (nextCycle: Billing) => {
    setCycle(nextCycle);
    setSearchParams(
      (previous) => {
        previous.set("cycle", nextCycle);
        return previous;
      },
      { replace: true },
    );
  };

  const changeCurrency = async (nextCurrency: BillingCurrency) => {
    const previousCurrency = billingCurrency;
    setCurrency(nextCurrency);
    setSearchParams(
      (previous) => {
        previous.set("currency", nextCurrency);
        return previous;
      },
      { replace: true },
    );
    try {
      await setCurrencyMutation.mutateAsync({ currency: nextCurrency });
      await utils.plan.list.invalidate();
    } catch {
      setCurrency(previousCurrency);
      setSearchParams(
        (previous) => {
          previous.set("currency", previousCurrency);
          return previous;
        },
        { replace: true },
      );
      setError("Couldn't update your billing currency. Please try again.");
    }
  };

  const verifyPayment = async (payment: PendingPayment) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${getApiOrigin()}/api/payments/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payment),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "Payment verification failed. Please retry.";
        throw new Error(message);
      }
      const result = verifyOutput.parse(payload);
      if (!result.activated && !result.alreadyPaid) {
        setBusy(false);
        setError(
          "Payment was received, but your plan could not be changed because your account has another active plan. Please contact support.",
        );
        return;
      }

      setPendingPayment(null);
      toast.success("Payment successful. Your plan is now active.");
      await Promise.all([
        session.refetch(),
        subscription.refetch(),
        utils.plan.list.invalidate(),
        utils.payment.myPlanPayments.invalidate(),
      ]);
      navigate("/profile", { replace: true });
    } catch (verificationError) {
      setBusy(false);
      setPendingPayment(payment);
      setError(
        verificationError instanceof Error
          ? `Payment was received, but we couldn't confirm it yet: ${verificationError.message}`
          : "Payment was received, but we couldn't confirm it yet. Please retry verification.",
      );
    }
  };

  const startCheckout = async () => {
    if (!canPay || !planKey) return;
    setBusy(true);
    setError("");
    setPendingPayment(null);

    try {
      const Razorpay = await loadRazorpayCheckout();
      const response = await fetch(`${getApiOrigin()}/api/payments/create-order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ plan: planKey, cycle }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          typeof payload === "object" &&
          payload !== null &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : "Couldn't start checkout. Please try again.";
        throw new Error(message);
      }
      const order = orderOutput.parse(payload);
      const checkout = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "Formly",
        description: `${selectedPlan?.name ?? planKey} plan (${cycle})`,
        prefill: { name: order.name, email: order.email },
        theme: { color: "#6d28d9" },
        handler: (result) => {
          const payment = {
            orderId: result.razorpay_order_id,
            paymentId: result.razorpay_payment_id,
            signature: result.razorpay_signature,
          };
          setPendingPayment(payment);
          void verifyPayment(payment);
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setError("Checkout was cancelled. Your plan has not changed; you can retry anytime.");
          },
        },
      });
      checkout.on("payment.failed", (result) => {
        setBusy(false);
        setError(
          result.error?.description ??
            "Payment failed. Your plan has not changed. Please try again.",
        );
      });
      checkout.open();
    } catch (checkoutError) {
      setBusy(false);
      setError(
        checkoutError instanceof Error
          ? checkoutError.message
          : "Couldn't open checkout. Please try again.",
      );
    }
  };

  const selectedAmountLabel =
    amount === null ? "Unavailable" : formatPrice(amount, billingCurrency);

  if (isLoading || subscription.isLoading || session.isLoading) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    );
  }

  if (isError || subscription.isError) {
    return (
      <div className="mx-auto flex min-h-svh max-w-xl flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-muted-foreground">
          Checkout details are temporarily unavailable. Please try again.
        </p>
        <Button variant="outline" onClick={() => void navigate("/pricing")}>
          Back to pricing
        </Button>
      </div>
    );
  }

  return (
    <main className="min-h-svh bg-background px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-5xl">
        <Button variant="ghost" className="mb-6" onClick={() => navigate("/pricing")}>
          <ArrowLeftIcon />
          Back to pricing
        </Button>

        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <Card className="border-border/60 bg-card/80">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-2xl">
                <CreditCardIcon className="size-5 text-violet-400" />
                {selectedPlan?.name ?? "Upgrade your plan"}
              </CardTitle>
              <CardDescription>
                Review your plan and billing details before continuing to secure checkout.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex flex-wrap gap-2">
                {(["monthly", "yearly"] as const).map((option) => (
                  <Button
                    key={option}
                    type="button"
                    size="sm"
                    variant={cycle === option ? "default" : "outline"}
                    disabled={busy}
                    onClick={() => changeCycle(option)}
                  >
                    {option === "monthly" ? "Monthly" : "Yearly"}
                  </Button>
                ))}
                <div
                  className="ml-auto inline-flex items-center gap-1 rounded-full border border-border/60 bg-white/[0.03] p-1"
                  role="group"
                  aria-label="Billing currency"
                >
                  {(["INR", "USD"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={billingCurrency === option}
                      disabled={setCurrencyMutation.isPending || busy}
                      onClick={() => void changeCurrency(option)}
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        billingCurrency === option
                          ? "bg-violet-600 text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-border/60 bg-white/[0.02] p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium">
                    {cycle === "monthly" ? "Monthly billing" : "Annual billing"}
                  </span>
                  <span className="text-2xl font-semibold">{selectedAmountLabel}</span>
                </div>
                {cycle === "yearly" && (
                  <p className="text-muted-foreground mt-1 text-right text-xs">
                    One-time annual payment
                  </p>
                )}
              </div>

              <div>
                <h2 className="text-sm font-semibold">Included features</h2>
                <ul className="mt-3 space-y-2.5">
                  {selectedPlan?.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm">
                      <CheckIcon className="mt-0.5 size-4 shrink-0 text-emerald-400" />
                      <span className="text-muted-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          <Card className="h-fit border-violet-500/25 bg-gradient-to-b from-violet-950/30 to-card">
            <CardHeader>
              <CardTitle className="text-lg">Order summary</CardTitle>
              <CardDescription>One-time payment, no recurring charge.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Plan</span>
                  <span className="font-medium">{selectedPlan?.name ?? "—"}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Billing cycle</span>
                  <span className="font-medium capitalize">{cycle}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Currency</span>
                  <span className="font-medium">{billingCurrency}</span>
                </div>
                <div className="border-border/60 flex justify-between gap-3 border-t pt-3">
                  <span className="font-semibold">Total due today</span>
                  <span className="font-semibold">{selectedAmountLabel}</span>
                </div>
              </div>

              {activeRecurringSubscription ? (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                  Your Pro plan is on an active recurring subscription. One-time plan purchases are
                  unavailable until it ends.
                </p>
              ) : alreadyOnPlan ? (
                <p className="rounded-lg border border-border/60 bg-white/[0.03] p-3 text-sm text-muted-foreground">
                  You already have this plan or a higher plan. No payment is needed.
                </p>
              ) : amount === null ? (
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                  This plan price is not available in {billingCurrency}. Choose another currency or
                  contact support.
                </p>
              ) : null}

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {error}
                </p>
              )}

              {pendingPayment && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={busy}
                  onClick={() => void verifyPayment(pendingPayment)}
                >
                  {busy ? <Spinner /> : null}
                  Retry payment verification
                </Button>
              )}

              <Button
                type="button"
                className="w-full bg-violet-600 text-white hover:bg-violet-500"
                disabled={!canPay || Boolean(pendingPayment)}
                onClick={() => void startCheckout()}
              >
                {busy && !pendingPayment ? (
                  <LoaderCircleIcon className="size-4 animate-spin" />
                ) : null}
                Pay now
              </Button>
              <p className="text-muted-foreground text-center text-xs">
                Secure payment powered by Razorpay. Your plan activates after payment verification.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
