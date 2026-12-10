import { Link } from "react-router-dom";
import {
  AlertTriangleIcon,
  ListChecksIcon,
  MessageSquareTextIcon,
  UserRoundIcon,
} from "lucide-react";
import type { RouterOutputs } from "@repo/api/client";

import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { cn } from "~/lib/utils";

export type PublicFormCardItem = RouterOutputs["public"]["getExploreForms"]["items"][number];

const THEME_STYLES = {
  minimal: {
    border: "border-l-slate-400",
    badge: "border-slate-500/30 bg-slate-500/10 text-slate-600 dark:text-slate-300",
  },
  retro: {
    border: "border-l-amber-400",
    badge: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  },
  anime: {
    border: "border-l-pink-400",
    badge: "border-pink-500/30 bg-pink-500/10 text-pink-600 dark:text-pink-300",
  },
  neon: {
    border: "border-l-fuchsia-400",
    badge: "border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-300",
  },
  nature: {
    border: "border-l-emerald-500",
    badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  },
  other: {
    border: "border-l-violet-500",
    badge: "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300",
  },
} as const;

export function PublicFormCard({ form }: { form: PublicFormCardItem }) {
  const themeType = form.theme?.type ?? "other";
  const themeStyle = THEME_STYLES[themeType];

  return (
    <Card
      className={cn(
        "bg-card flex h-full flex-col gap-0 border-l-4 p-5 transition-colors hover:border-t-violet-500/50 hover:border-r-violet-500/50 hover:border-b-violet-500/50",
        themeStyle.border,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <Badge variant="outline" className={themeStyle.badge}>
          {form.theme?.name ?? "Default"}
        </Badge>
        <span
          className={cn(
            "flex items-center gap-1 text-xs",
            form.expired
              ? "text-red-600 dark:text-red-400"
              : form.expiryDate
                ? "text-muted-foreground"
                : "text-muted-foreground",
          )}
        >
          {form.expired ? (
            <>
              <AlertTriangleIcon className="size-3.5" aria-hidden="true" />
              Expired
            </>
          ) : form.expiryDate ? (
            `Expires ${formatDate(form.expiryDate)}`
          ) : (
            "No expiry"
          )}
        </span>
      </div>

      <h2 className="mt-4 line-clamp-1 text-base font-semibold">{form.title}</h2>
      <p className="text-muted-foreground mt-1 line-clamp-2 min-h-10 text-sm">
        {form.description || "No description provided."}
      </p>

      <div className="my-4 border-t border-border/60" />

      <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        <span className="flex items-center gap-1.5">
          <UserRoundIcon className="size-3.5" aria-hidden="true" />
          {form.creatorName}
        </span>
        <span className="flex items-center gap-1.5">
          <MessageSquareTextIcon className="size-3.5" aria-hidden="true" />
          {form.responseCount} responses
        </span>
        <span className="flex items-center gap-1.5">
          <ListChecksIcon className="size-3.5" aria-hidden="true" />
          {form.fieldCount} fields
        </span>
      </div>

      <Button asChild className="mt-5 w-full bg-violet-600 text-white hover:bg-violet-500">
        <Link to={`/form/${encodeURIComponent(form.slug)}`}>Fill this form</Link>
      </Button>
    </Card>
  );
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "soon";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}
