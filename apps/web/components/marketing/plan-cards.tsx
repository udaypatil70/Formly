import { Link } from "react-router-dom";
import { ArrowRightIcon, CheckIcon } from "lucide-react";

import type { PlanKey } from "~/lib/plans";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { cn } from "~/lib/utils";
import { billingCaption, type Billing, type PlanView } from "~/lib/plans";

export function PlanCards({
  plans,
  billing,
  className,
  currentPlan,
  isAuthenticated,
  onSelect,
}: {
  plans: PlanView[];
  billing: Billing;
  className?: string;
  currentPlan?: PlanKey | null;
  isAuthenticated?: boolean;
  onSelect?: (plan: PlanKey) => void;
}) {
  return (
    <div className={cn("grid gap-5 lg:grid-cols-3", className)}>
      {plans.map((tier) => (
        <Card
          key={tier.key}
          className={cn(
            "relative flex flex-col gap-0 p-6 transition-colors hover:border-violet-500/50",
            tier.highlight
              ? "border-violet-500/40 bg-gradient-to-b from-violet-950/40 to-white/[0.02] shadow-xl shadow-violet-500/10"
              : "border-border/60 bg-white/[0.02]",
          )}
        >
          {tier.highlight && (
            <Badge className="absolute -top-3 left-6 bg-violet-600 text-white shadow-lg shadow-violet-600/30">
              Most popular
            </Badge>
          )}
          <span
            className={cn(
              "mt-4 flex size-11 items-center justify-center rounded-xl border [&>svg]:size-5",
              tier.highlight
                ? "border-violet-500/30 bg-violet-500/15 text-violet-300"
                : "border-border/60 bg-white/[0.04] text-muted-foreground",
            )}
          >
            <tier.icon />
          </span>
          <h3 className="mt-4 text-lg font-semibold">{tier.name}</h3>
          <p className="text-muted-foreground text-sm">{tier.tagline}</p>
          <div className="mt-4 flex items-baseline gap-2">
            {tier.comparePriceLabel && (
              <span className="text-muted-foreground text-lg line-through">
                {tier.comparePriceLabel}
              </span>
            )}
            <span className="text-4xl font-semibold tracking-tight">{tier.priceLabel}</span>
            {tier.priceLabel !== "Custom" && (
              <span className="text-muted-foreground text-sm">/ month</span>
            )}
          </div>
          <p className="text-muted-foreground mt-1 min-h-4 text-xs">
            {billingCaption(tier, billing)}
          </p>
          {onSelect ? (
            <Button
              variant={tier.highlight ? "default" : "outline"}
              className={cn(
                "mt-4 w-full",
                tier.highlight
                  ? "bg-violet-600 text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500"
                  : tier.key === "enterprise"
                    ? "border-border/70 bg-transparent text-muted-foreground hover:bg-white/5 hover:text-foreground"
                    : "border-border/70 bg-white/[0.04] text-foreground hover:bg-white/10",
              )}
              disabled={
                Boolean(isAuthenticated) &&
                currentPlan !== null &&
                currentPlan !== undefined &&
                ["free", "pro", "enterprise"].indexOf(tier.key) <=
                  ["free", "pro", "enterprise"].indexOf(currentPlan)
              }
              onClick={() => onSelect(tier.key)}
            >
              {!isAuthenticated
                ? "Get Started"
                : currentPlan === tier.key
                  ? "Current plan"
                  : currentPlan &&
                      ["free", "pro", "enterprise"].indexOf(tier.key) <
                        ["free", "pro", "enterprise"].indexOf(currentPlan)
                    ? "Included in your plan"
                    : "Upgrade"}
              <ArrowRightIcon />
            </Button>
          ) : (
            <Button
              asChild
              variant={tier.highlight ? "default" : "outline"}
              className={cn(
                "mt-4 w-full",
                tier.highlight
                  ? "bg-violet-600 text-white shadow-lg shadow-violet-600/25 hover:bg-violet-500"
                  : tier.key === "enterprise"
                    ? "border-border/70 bg-transparent text-muted-foreground hover:bg-white/5 hover:text-foreground"
                    : "border-border/70 bg-white/[0.04] text-foreground hover:bg-white/10",
              )}
            >
              <Link to={`/pricing?plan=${tier.key}&cycle=${billing}&currency=${tier.currency}`}>
                {tier.cta}
                <ArrowRightIcon />
              </Link>
            </Button>
          )}
          <ul className="mt-6 space-y-3">
            {tier.features.map((feature) => (
              <li key={feature} className="flex items-start gap-2.5 text-sm">
                <CheckIcon className="text-emerald-400 mt-0.5 size-4 shrink-0" />
                <span className="text-muted-foreground">{feature}</span>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
