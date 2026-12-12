import { useDeferredValue, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import {
  ArchiveIcon,
  ArrowLeftRightIcon,
  CopyIcon,
  CreditCardIcon,
  TrendingUpIcon,
  EyeIcon,
  FilePlus2Icon,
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
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { trpc } from "~/trpc/client";
import { ShareDialog } from "~/components/share/share-dialog";
import { Button } from "~/components/ui/button";
import { ConfirmDialog } from "~/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { Input } from "~/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "~/components/ui/empty";
import { Skeleton } from "~/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { StatusBadge, VisibilityBadge } from "./form-status-badge";

export function MyFormsDashboard() {
  const navigate = useNavigate();
  const utils = trpc.useUtils();

  const [includeArchived, setIncludeArchived] = useState(false);
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search.trim().toLowerCase());
  const [deleteForm, setDeleteForm] = useState<
    { id: string; title: string } | null
  >(null);
  const [shareForm, setShareForm] = useState<{
    id: string;
    title: string;
    slug: string;
    visibility: "public" | "unlisted";
    customDomain?: string | null;
    customDomainStatus?: "pending" | "verified" | "failed" | null;
  } | null>(null);

  const formsQuery = trpc.form.getAllMine.useQuery(
    { page: 1, pageSize: 100, includeArchived },
    { placeholderData: keepPreviousData },
  );

  const publishMutation = trpc.form.publish.useMutation();
  const unpublishMutation = trpc.form.unpublish.useMutation();
  const cloneMutation = trpc.form.clone.useMutation();
  const archiveMutation = trpc.form.archive.useMutation();
  const restoreMutation = trpc.form.restore.useMutation();
  const deleteMutation = trpc.form.delete.useMutation();
  const formUpdateMutation = trpc.form.update.useMutation();

  const forms = (formsQuery.data?.forms ?? []).filter((form) =>
    deferredSearch
      ? form.title.toLowerCase().includes(deferredSearch) ||
        (form.description ?? "").toLowerCase().includes(deferredSearch)
      : true,
  );

  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      await utils.form.getAllMine.invalidate();
      toast.success(message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
    }
  };

  const updateShareVisibility = async (visibility: "public" | "unlisted") => {
    if (!shareForm) return;
    try {
      await formUpdateMutation.mutateAsync({ id: shareForm.id, visibility });
      setShareForm((current) =>
        current ? { ...current, visibility } : current,
      );
      await utils.form.getAllMine.invalidate();
      toast.success(
        visibility === "public"
          ? "Form is now listed on Explore"
          : "Form is now unlisted",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update visibility");
    }
  };

  const isBusy = publishMutation.isPending || unpublishMutation.isPending;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {includeArchived ? "Archived forms" : "My forms"}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Create, publish and manage your forms.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Tabs
            value={includeArchived ? "archived" : "active"}
            onValueChange={(value) => setIncludeArchived(value === "archived")}
          >
            <TabsList className="h-9">
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="archived">Archived</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="relative hidden sm:block">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search forms..."
              className="h-9 w-56"
            />
          </div>
          <Button onClick={() => navigate("/builder")}>
            <FilePlus2Icon />
            New form
          </Button>
        </div>
      </div>

      {formsQuery.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : formsQuery.isError ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>Failed to load forms</EmptyTitle>
            <EmptyDescription>
              Couldn&apos;t fetch your forms. Please try again.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => void formsQuery.refetch()}>
              Retry
            </Button>
          </EmptyContent>
        </Empty>
      ) : forms.length === 0 ? (
        <Empty className="py-20">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FilePlus2Icon />
            </EmptyMedia>
            <EmptyTitle>
              {deferredSearch
                ? "No matching forms"
                : includeArchived
                  ? "Nothing archived yet"
                  : "You haven't created any forms"}
            </EmptyTitle>
            <EmptyDescription>
              {deferredSearch
                ? "Try a different search term."
                : includeArchived
                  ? "Archived forms will show up here."
                  : "Create your first form and start collecting responses."}
            </EmptyDescription>
          </EmptyHeader>
          {!deferredSearch && !includeArchived && (
            <EmptyContent>
              <Button onClick={() => navigate("/builder")}>
                <FilePlus2Icon />
                Create your first form
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <div className="bg-card overflow-hidden rounded-lg border">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[42%] text-muted-foreground">Form</TableHead>
                  <TableHead className="text-muted-foreground">Status</TableHead>
                  <TableHead className="text-muted-foreground hidden text-right sm:table-cell">Responses</TableHead>
                  <TableHead className="text-muted-foreground hidden text-right md:table-cell">Views</TableHead>
                  <TableHead className="text-muted-foreground hidden text-right md:table-cell">Updated</TableHead>
                  <TableHead className="w-24">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {forms.map((form) => (
                  <TableRow
                    key={form.id}
                    className="group cursor-pointer hover:bg-muted/40"
                    onClick={() => navigate(`/builder/${form.id}`)}
                  >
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
                                  void copyPublicLink(form);
                                }}
                              >
                                <CopyIcon />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent
                              onClick={(event) => event.stopPropagation()}
                            >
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
                              aria-label="Form actions"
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
                            <DropdownMenuItem onClick={() => navigate(`/builder/${form.id}`)}>
                              <PencilIcon />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => navigate(`/responses/${form.id}`)}>
                              <InboxIcon />
                              View responses
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => navigate(`/analytics/${form.id}`)}>
                              <TrendingUpIcon />
                              Analytics
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => navigate(`/payments/${form.id}`)}>
                              <CreditCardIcon />
                              Payments
                            </DropdownMenuItem>
                            {form.status === "published" ? (
                              <DropdownMenuItem
                                disabled={isBusy}
                                onClick={() =>
                                  void run(
                                    () => unpublishMutation.mutateAsync({ id: form.id }),
                                    "Form unpublished",
                                  )
                                }
                              >
                                <SquareIcon />
                                Unpublish
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                disabled={isBusy}
                                onClick={() =>
                                  void run(
                                    () => publishMutation.mutateAsync({ id: form.id }),
                                    "Form published",
                                  )
                                }
                              >
                                <PlayIcon />
                                Publish
                              </DropdownMenuItem>
                            )}
                            {form.status === "published" && (
                              <DropdownMenuItem onClick={() => navigate(`/form/${form.slug}`)}>
                                <EyeIcon />
                                View live
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => setShareForm(form)}>
                              <Share2Icon />
                              Share
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() =>
                                void run(
                                  () => cloneMutation.mutateAsync({ id: form.id }),
                                  "Form duplicated",
                                )
                              }
                            >
                              <ArrowLeftRightIcon />
                              Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {form.archived ? (
                              <DropdownMenuItem
                                onClick={() =>
                                  void run(
                                    () => restoreMutation.mutateAsync({ id: form.id }),
                                    "Form restored",
                                  )
                                }
                              >
                                <RotateCcwIcon />
                                Restore
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                onClick={() =>
                                  void run(
                                    () => archiveMutation.mutateAsync({ id: form.id }),
                                    "Form archived",
                                  )
                                }
                              >
                                <ArchiveIcon />
                                Archive
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setDeleteForm({ id: form.id, title: form.title })}
                            >
                              <Trash2Icon />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteForm !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteForm(null);
        }}
        title="Delete this form?"
        description={
          <>
            &ldquo;{deleteForm?.title}&rdquo; and all of its responses will be
            permanently removed. This action cannot be undone.
          </>
        }
        confirmLabel="Delete"
        destructive
        busy={deleteMutation.isPending}
        onConfirm={() => {
          if (!deleteForm) return;
          void run(
            () => deleteMutation.mutateAsync({ id: deleteForm.id }),
            "Form deleted",
          ).then(() => setDeleteForm(null));
        }}
      />
    <ShareDialog
        open={shareForm !== null}
        onOpenChange={(open) => {
          if (!open) setShareForm(null);
        }}
        form={shareForm}
        onVisibilityChange={updateShareVisibility}
      />
    </div>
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

async function copyPublicLink(form: {
  slug: string;
  customDomain?: string | null;
  customDomainStatus?: "pending" | "verified" | "failed" | null;
}) {
  const isDomainLive = Boolean(
    form.customDomain && form.customDomainStatus === "verified",
  );
  const domainScheme = window.location.protocol === "http:" ? "http:" : "https:";
  const publicUrl = isDomainLive
    ? `${domainScheme}//${form.customDomain}`
    : `${window.location.origin}/form/${form.slug}`;

  try {
    await navigator.clipboard.writeText(publicUrl);
    toast.success("Link copied");
  } catch {
    toast.error("Clipboard unavailable in this browser");
  }
}