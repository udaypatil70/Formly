import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRightIcon, CheckIcon, MinusIcon, SparklesIcon, HelpCircleIcon } from "lucide-react";

import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { PlanCards } from "~/components/marketing/plan-cards";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "~/components/ui/accordion";
import { cn } from "~/lib/utils";
import { toast } from "sonner";
import { trpc } from "~/trpc/client";
import {
  BILLING_OPTIONS,
  YEARLY_DISCOUNT_LABEL,
  billingCaption,
  usePlanCatalogue,
  type Billing,
  type BillingCurrency,
  type PlanKey,
} from "~/lib/plans";
import { SiteHeader } from "~/components/marketing/site-header";
import { SiteFooter } from "~/components/marketing/site-footer";

const FAQS = [
  {
    question: "Can I switch plans later?",
    answer:
      "You can upgrade at any time. Paid access lasts for the monthly or yearly period you choose and does not renew automatically.",
  },
  {
    question: "What happens when I hit the free limits?",
    answer:
      "Your forms keep working. We'll simply pause new responses once you pass the monthly cap and nudge you to upgrade — nothing is ever deleted.",
  },
  {
    question: "Do you offer student or non-profit discounts?",
    answer:
      "Yes — we offer a 40% discount on Pro for students, educators, and registered non-profits. Reach out from support and we'll get you set up.",
  },
  {
    question: "How does billing work?",
    answer:
      "Choose monthly or yearly billing and pay once for that period. Your paid plan expires at the end of the period unless you choose to purchase it again.",
  },
  {
    question: "Is my data secure?",
    answer:
      "Data is encrypted in transit and at rest, responses are stored with hashed IPs, and optional password/expiry controls keep access tight.",
  },
  {
    question: "Can I cancel anytime?",
    answer:
      "Paid plans do not auto-renew, so there is no recurring payment to cancel. You keep access until your plan expiry date and can export your data at any time.",
  },
];

export function PricingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const session = trpc.auth.getSession.useQuery();
  const utils = trpc.useUtils();
  const setCurrencyMutation = trpc.plan.setBillingCurrency.useMutation();
  const initialCycle = searchParams.get("cycle");
  const initialCurrency = searchParams.get("currency");
  const [billing, setBilling] = useState<Billing>(
    initialCycle === "monthly" ? "monthly" : "yearly",
  );
  const [currency, setCurrency] = useState<BillingCurrency | undefined>(
    initialCurrency === "INR" || initialCurrency === "USD" ? initialCurrency : undefined,
  );
  const handledUpgrade = useRef(false);
  const { plans, comparisonRows, currentPlan, billingCurrency, isLoading, isError } =
    usePlanCatalogue(billing, currency);
  const selectedPlan = searchParams.get("plan");
  const selectedCycle = searchParams.get("cycle");
  const requestedCurrency = searchParams.get("currency");

  useEffect(() => {
    if (currency || isLoading) return;
    setCurrency(billingCurrency);
  }, [billingCurrency, currency, isLoading]);

  useEffect(() => {
    if (
      handledUpgrade.current ||
      session.isLoading ||
      isLoading ||
      !session.data?.user ||
      (selectedPlan !== "pro" && selectedPlan !== "enterprise") ||
      (selectedCycle !== "monthly" && selectedCycle !== "yearly")
    ) {
      return;
    }

    handledUpgrade.current = true;
    void (async () => {
      try {
        if (requestedCurrency === "INR" || requestedCurrency === "USD") {
          await setCurrencyMutation.mutateAsync({ currency: requestedCurrency });
          await utils.plan.list.invalidate();
        }
        navigate(`/checkout?plan=${selectedPlan}&cycle=${selectedCycle}`, {
          replace: true,
        });
      } catch {
        handledUpgrade.current = true;
        toast.error("Couldn't save your billing currency. Please try again.");
      }
    })();
  }, [
    isLoading,
    navigate,
    requestedCurrency,
    selectedCycle,
    selectedPlan,
    session.data?.user,
    session.isLoading,
    setCurrencyMutation,
    utils.plan.list,
  ]);

  const handleCurrencyChange = async (nextCurrency: BillingCurrency) => {
    const previousCurrency = billingCurrency;
    setCurrency(nextCurrency);
    setSearchParams(
      (previous) => {
        previous.set("currency", nextCurrency);
        return previous;
      },
      { replace: true },
    );
    if (!session.data?.user) return;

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
      toast.error("Couldn't update your billing currency. Please try again.");
    }
  };

  const handlePlanSelect = async (plan: PlanKey) => {
    if (session.isLoading) return;
    if (!session.data?.user) {
      const returnTo =
        plan === "free"
          ? "/dashboard"
          : `/pricing?plan=${plan}&cycle=${billing}&currency=${billingCurrency}`;
      navigate(`/login?returnTo=${encodeURIComponent(returnTo)}`);
      return;
    }
    if (plan === "free") {
      navigate("/dashboard");
      return;
    }
    try {
      if (currency) {
        await setCurrencyMutation.mutateAsync({ currency });
      }
      navigate(`/checkout?plan=${plan}&cycle=${billing}`);
    } catch {
      toast.error("Couldn't save your billing currency. Please try again.");
    }
  };

  return (
    <div className="min-h-svh bg-background">
      <SiteHeader />

      <section className="relative overflow-hidden">
        <div className="bg-violet-600/15 pointer-events-none absolute -top-32 left-1/2 h-72 w-[44rem] -translate-x-1/2 rounded-full blur-3xl" />
        <div className="relative mx-auto w-full max-w-7xl px-4 pb-8 pt-16 text-center sm:px-6 sm:pt-20 lg:px-8">
          <Badge
            variant="outline"
            className="border-violet-500/30 bg-violet-500/10 px-3 py-1 text-violet-300"
          >
            <SparklesIcon />
            Simple, transparent pricing
          </Badge>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">
            Pick a plan that{" "}
            <span className="bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
              grows with you
            </span>
          </h1>
          <p className="text-muted-foreground mx-auto mt-4 max-w-2xl text-base sm:text-lg">
            Start free. Upgrade when your forms take off. Paid plans are billed once per selected
            period and do not renew automatically.
          </p>

          <div className="mt-8 inline-flex items-center gap-1 rounded-full border border-border/60 bg-white/[0.03] p-1">
            {BILLING_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setBilling(option)}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
                  billing === option
                    ? "bg-violet-600 text-white shadow-lg shadow-violet-600/25"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option === "monthly" ? "Monthly" : "Yearly"}
                {option === "yearly" && (
                  <span
                    className={cn(
                      "ml-1.5 text-xs",
                      billing === option ? "text-white/80" : "text-emerald-400",
                    )}
                  >
                    {YEARLY_DISCOUNT_LABEL}
                  </span>
                )}
              </button>
            ))}
          </div>
          <div
            className="mt-3 inline-flex items-center gap-1 rounded-full border border-border/60 bg-white/[0.03] p-1"
            role="group"
            aria-label="Billing currency"
          >
            {(["INR", "USD"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={billingCurrency === option}
                onClick={() => void handleCurrencyChange(option)}
                disabled={setCurrencyMutation.isPending}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50",
                  billingCurrency === option
                    ? "bg-violet-600 text-white"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Tiers */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        {isError ? (
          <p className="text-muted-foreground mt-10 text-center text-sm">
            Pricing is temporarily unavailable. Please try again shortly.
          </p>
        ) : (
          <div className="mt-10">
            {isLoading ? (
              <div className="grid gap-5 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-[26rem] rounded-2xl" />
                ))}
              </div>
            ) : (
              <PlanCards
                plans={plans}
                billing={billing}
                currentPlan={currentPlan}
                isAuthenticated={Boolean(session.data?.user)}
                onSelect={(plan) => void handlePlanSelect(plan)}
              />
            )}
          </div>
        )}
      </section>

      {/* Comparison table */}
      <section className="border-t border-border/60 bg-white/[0.02]">
        <div className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Compare every feature
            </h2>
            <p className="text-muted-foreground mt-4 text-base sm:text-lg">
              No fine print, no surprises. Here&apos;s exactly what each plan includes.
            </p>
          </div>

          {isLoading ? (
            <Skeleton className="mt-12 h-96 rounded-2xl" />
          ) : (
            <div className="mt-12 overflow-x-auto rounded-2xl border border-border/60 bg-white/[0.02]">
              <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border/60">
                    <th className="px-6 py-4 text-left font-semibold">Features</th>
                    {plans.map((tier) => (
                      <th
                        key={tier.key}
                        className={cn(
                          "px-6 py-4 text-center text-base font-semibold",
                          tier.highlight && "text-violet-300",
                        )}
                      >
                        {tier.name}
                        {tier.highlight && (
                          <div className="text-muted-foreground mt-0.5 text-xs font-normal">
                            {tier.priceLabel}/mo {billingCaption(tier, billing)}
                          </div>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row, index) => (
                    <tr
                      key={row.label}
                      className={cn(
                        "border-b border-border/40 last:border-0",
                        index % 2 === 0 && "bg-white/[0.015]",
                      )}
                    >
                      <td className="text-muted-foreground px-6 py-3.5">{row.label}</td>
                      {row.values.map((value, column) => (
                        <td key={column} className="px-6 py-3.5 text-center">
                          {typeof value === "boolean" ? (
                            value ? (
                              <CheckIcon className="text-emerald-400 mx-auto size-4.5" />
                            ) : (
                              <MinusIcon className="text-muted-foreground/40 mx-auto size-4.5" />
                            )
                          ) : (
                            <span className="font-medium">{value}</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto w-full max-w-4xl px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge
            variant="outline"
            className="border-violet-500/30 bg-violet-500/10 px-3 py-1 text-violet-300"
          >
            <HelpCircleIcon />
            FAQ
          </Badge>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
            Questions, answered
          </h2>
        </div>
        <Accordion type="single" collapsible className="mt-10">
          {FAQS.map((faq, index) => (
            <AccordionItem
              key={faq.question}
              value={`item-${index}`}
              className="border-border/60 bg-white/[0.02] px-5"
            >
              <AccordionTrigger className="text-left text-[15px] font-medium">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* CTA */}
      <section className="px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-6 rounded-3xl border border-violet-500/25 bg-gradient-to-r from-violet-950/50 to-[#18181b] px-8 py-12 text-center sm:flex-row sm:text-left">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Start collecting better answers today
            </h2>
            <p className="text-muted-foreground mt-2 text-sm sm:text-base">
              Free forever plan. No credit card. Set up in under a minute.
            </p>
          </div>
          <Button
            asChild
            className="bg-violet-600 px-6 text-white shadow-lg shadow-violet-600/30 hover:bg-violet-500"
          >
            <Link to="/login">
              Create your free account
              <ArrowRightIcon />
            </Link>
          </Button>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
