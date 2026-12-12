import {
  ArchiveIcon,
  ArrowLeftRightIcon,
  CopyIcon,
  CreditCardIcon,
  TrendingUpIcon,
  EyeIcon,
  FileTextIcon,
  InboxIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlayIcon,
  RotateCcwIcon,
  Share2Icon,
  SquareIcon,
  Trash2Icon,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { RouterOutputs } from "@repo/api/client";

import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { TableCell, TableRow } from "~/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { StatusBadge, VisibilityBadge } from "./form-status-badge";

export type DashboardForm = RouterOutputs["form"]["getAllMine"]["forms"][number];

export type FormRowAction =
  | "edit"
  | "responses"
  | "analytics"
  | "payments"
  | "publish"
  | "unpublish"
  | "view-live"
  | "share"
  | "duplicate"
  | "archive"
  | "restore"
  | "delete";

type FormRowProps = {
  form: DashboardForm;
  selected: boolean;
  busy: boolean;
  publishBusy: boolean;
  onSelectedChange: (selected: boolean) => void;
  onOpen: () => void;
  onCopyLink: (form: DashboardForm) => void;
  onAction: (action: FormRowAction, form: DashboardForm) => void;
};

export function FormRow({
  form,
  selected,
  busy,
  publishBusy,
  onSelectedChange,
  onOpen,
  onCopyLink,
  onAction,
}: FormRowProps) {
  return (
    <TableRow
      data-state={selected ? "selected" : undefined}
      tabIndex={0}
      aria-label={`Open ${form.title} in the editor`}
      className="group cursor-pointer hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[state=selected]:bg-muted/50"
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
    >
      <TableCell className="w-10 p-3">
        <Checkbox
          checked={selected}
          aria-label={`Select ${form.title}`}
          disabled={busy}
          onClick={(event) => event.stopPropagation()}
          onCheckedChange={(checked) => onSelectedChange(checked === true)}
        />
      </TableCell>
      <TableCell className="max-w-0 min-w-0 p-3">
        <Link
          to={`/builder/${form.id}`}
          aria-label={`Edit ${form.title}`}
          className="flex w-full items-start gap-2 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={(event) => event.stopPropagation()}
        >
          <div className={archivedIconStyles(form.archived)}>
            <FileTextIcon className="size-3.5" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-medium">{form.title}</div>
            <div className="text-muted-foreground truncate text-xs">
              /form/{form.slug}
            </div>
          </div>
        </Link>
      </TableCell>
      <TableCell className="p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={form.status} />
          <VisibilityBadge visibility={form.visibility} />
        </div>
      </TableCell>
      <TableCell className="hidden p-3 text-right tabular-nums sm:table-cell">
        {form.responseCount === 0 ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          form.responseCount
        )}
      </TableCell>
      <TableCell className="hidden p-3 text-right tabular-nums md:table-cell">
        {form.viewCount === 0 ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          form.viewCount
        )}
      </TableCell>
      <TableCell className="hidden p-3 text-right text-xs tabular-nums md:table-cell">
        <UpdatedAt value={form.updatedAt ?? form.createdAt} />
      </TableCell>
      <TableCell className="p-3">
        <div className="flex items-center justify-end gap-1">
          {form.status === "published" && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="pointer-events-none opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100"
                  aria-label="Copy public link"
                  onClick={(event) => {
                    event.stopPropagation();
                    onCopyLink(form);
                  }}
                >
                  <CopyIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent onClick={(event) => event.stopPropagation()}>
                Copy link
              </TooltipContent>
            </Tooltip>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="data-[state=open]:bg-accent"
                aria-label={`Actions for ${form.title}`}
                disabled={busy}
                onClick={(event) => event.stopPropagation()}
              >
                <MoreHorizontalIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-52"
              onClick={(event) => event.stopPropagation()}
            >
              <DropdownMenuItem onClick={() => onAction("edit", form)}>
                <PencilIcon />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onAction("responses", form)}>
                <InboxIcon />
                View responses
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onAction("analytics", form)}>
                <TrendingUpIcon />
                Analytics
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onAction("payments", form)}>
                <CreditCardIcon />
                Payments
              </DropdownMenuItem>
              {form.status === "published" ? (
                <DropdownMenuItem
                  disabled={publishBusy}
                  onClick={() => onAction("unpublish", form)}
                >
                  <SquareIcon />
                  Unpublish
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  disabled={publishBusy}
                  onClick={() => onAction("publish", form)}
                >
                  <PlayIcon />
                  Publish
                </DropdownMenuItem>
              )}
              {form.status === "published" && (
                <DropdownMenuItem onClick={() => onAction("view-live", form)}>
                  <EyeIcon />
                  View live
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => onAction("share", form)}>
                <Share2Icon />
                Share
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onAction("duplicate", form)}>
                <ArrowLeftRightIcon />
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {form.archived ? (
                <DropdownMenuItem onClick={() => onAction("restore", form)}>
                  <RotateCcwIcon />
                  Restore
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => onAction("archive", form)}>
                  <ArchiveIcon />
                  Archive
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                variant="destructive"
                onClick={() => onAction("delete", form)}
              >
                <Trash2Icon />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TableCell>
    </TableRow>
  );
}

function archivedIconStyles(archived: boolean): string {
  return archived
    ? "text-muted-foreground/50 flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted"
    : "text-primary flex size-8 shrink-0 items-center justify-center rounded-md border bg-primary/10";
}

function UpdatedAt({ value }: { value: string }) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return <span>—</span>;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <time
          dateTime={date.toISOString()}
          tabIndex={0}
          className="cursor-help underline decoration-dotted underline-offset-2"
          onClick={(event) => event.stopPropagation()}
        >
          {formatRelativeDate(date)}
        </time>
      </TooltipTrigger>
      <TooltipContent onClick={(event) => event.stopPropagation()}>
        {date.toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })}
      </TooltipContent>
    </Tooltip>
  );
}

function formatRelativeDate(date: Date, now = new Date()): string {
  const relativeTime = new Intl.RelativeTimeFormat(undefined, {
    numeric: "auto",
    style: "narrow",
  });
  const difference = date.getTime() - now.getTime();
  const absoluteDifference = Math.abs(difference);

  if (absoluteDifference < 60_000) return relativeTime.format(0, "second");
  if (absoluteDifference < 3_600_000) {
    return relativeTime.format(Math.round(difference / 60_000), "minute");
  }
  if (absoluteDifference < 86_400_000) {
    return relativeTime.format(Math.round(difference / 3_600_000), "hour");
  }

  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate()
  ) {
    return relativeTime.format(-1, "day").replace(/^./, (letter) => letter.toUpperCase());
  }

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}
