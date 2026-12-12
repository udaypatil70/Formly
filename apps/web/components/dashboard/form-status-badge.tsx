import { GlobeIcon, LockKeyholeIcon } from "lucide-react";

import { Badge } from "~/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { cn } from "~/lib/utils";

type FormStatus = "draft" | "published" | "unpublished";
type FormVisibility = "public" | "unlisted";

const statusStyles: Record<FormStatus, string> = {
  published: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  unpublished: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  draft: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
};

const statusDot: Record<FormStatus, string> = {
  published: "bg-emerald-500",
  unpublished: "bg-amber-500",
  draft: "bg-amber-500",
};

export function StatusBadge({
  status,
  className,
}: {
  status: FormStatus;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn("font-medium capitalize", statusStyles[status], className)}
    >
      <span className={cn("size-1.5 rounded-full", statusDot[status])} />
      {status}
    </Badge>
  );
}

export function VisibilityBadge({
  visibility,
}: {
  visibility: FormVisibility;
}) {
  const label = visibility === "public" ? "Public" : "Private";
  const Icon = visibility === "public" ? GlobeIcon : LockKeyholeIcon;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={label}
          tabIndex={0}
          className="text-muted-foreground inline-flex size-6 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={(event) => event.stopPropagation()}
        >
          <Icon className="size-3.5" aria-hidden="true" />
        </span>
      </TooltipTrigger>
      <TooltipContent onClick={(event) => event.stopPropagation()}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}