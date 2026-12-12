import { useDeferredValue, useEffect, useRef, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { ArrowRightIcon, FilePlus2Icon, LayoutTemplateIcon } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { trpc } from "~/trpc/client";
import { ShareDialog } from "~/components/share/share-dialog";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { ConfirmDialog } from "~/components/ui/confirm-dialog";
import { Input } from "~/components/ui/input";
import { Kbd } from "~/components/ui/kbd";
import { Table, TableBody, TableCell, TableRow } from "~/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Skeleton } from "~/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { BulkActionsBar } from "./bulk-actions-bar";
import { DashboardStats } from "./dashboard-stats";
import { FormsEmptyState } from "./forms-empty-state";
import { type DashboardForm, type FormRowAction } from "./form-row";
import { FormsTable, type SortColumn } from "./forms-table";

type StatusFilter = "all" | "draft" | "published";

export function MyFormsDashboard() {
  const navigate = useNavigate();
  const utils = trpc.useUtils();

  const [includeArchived, setIncludeArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<{ column: SortColumn; direction: "asc" | "desc" }>({
    column: "updated",
    direction: "desc",
  });
  const [selectedFormIds, setSelectedFormIds] = useState<Set<string>>(new Set());
  const [isBulkBusy, setIsBulkBusy] = useState(false);
  const deferredSearch = useDeferredValue(search.trim().toLowerCase());
  const searchInputRef = useRef<HTMLInputElement>(null);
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
  const otherFormsQuery = trpc.form.getAllMine.useQuery(
    { page: 1, pageSize: 1, includeArchived: !includeArchived },
    { placeholderData: keepPreviousData },
  );
  const templatesQuery = trpc.template.listAll.useQuery({ limit: 4 });
  const templates = templatesQuery.data?.templates ?? [];

  const publishMutation = trpc.form.publish.useMutation();
  const unpublishMutation = trpc.form.unpublish.useMutation();
  const cloneMutation = trpc.form.clone.useMutation();
  const archiveMutation = trpc.form.archive.useMutation();
  const restoreMutation = trpc.form.restore.useMutation();
  const deleteMutation = trpc.form.delete.useMutation();
  const formUpdateMutation = trpc.form.update.useMutation();
  const useTemplateMutation = trpc.template.useTemplate.useMutation();

  const fetchedForms = formsQuery.data?.forms ?? [];
  const filteredForms = fetchedForms.filter((form) => {
    const matchesSearch =
      !deferredSearch ||
      form.title.toLowerCase().includes(deferredSearch) ||
      (form.description ?? "").toLowerCase().includes(deferredSearch);
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "published"
        ? form.status === "published"
        : form.status === "draft");
    return matchesSearch && matchesStatus;
  });
  const forms = [...filteredForms].sort((a, b) => {
    const aValue =
      sort.column === "updated"
        ? new Date(a.updatedAt ?? a.createdAt).getTime() || 0
        : sort.column === "responses"
          ? a.responseCount
          : a.viewCount;
    const bValue =
      sort.column === "updated"
        ? new Date(b.updatedAt ?? b.createdAt).getTime() || 0
        : sort.column === "responses"
          ? b.responseCount
          : b.viewCount;
    const order = aValue - bValue;
    return sort.direction === "asc" ? order : -order;
  });
  const selectedForms = forms.filter((form) => selectedFormIds.has(form.id));
  const allFormsCount = (formsQuery.data?.total ?? 0) + (otherFormsQuery.data?.total ?? 0);
  const allResponses =
    (formsQuery.data?.totalResponses ?? 0) + (otherFormsQuery.data?.totalResponses ?? 0);
  const allViews =
    (formsQuery.data?.totalViews ?? 0) + (otherFormsQuery.data?.totalViews ?? 0);
  const hasActiveFilters = Boolean(deferredSearch) || statusFilter !== "all";

  const run = async (action: () => Promise<unknown>, message: string): Promise<boolean> => {
    try {
      await action();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong");
      return false;
    }

    try {
      await utils.form.getAllMine.invalidate();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? `Changes saved, but forms could not be refreshed: ${error.message}`
          : "Changes saved, but forms could not be refreshed.",
      );
    }
    toast.success(message);
    return true;
  };

  const removeFromSelection = (ids: string[]) => {
    setSelectedFormIds((current) => {
      const next = new Set(current);
      ids.forEach((id) => next.delete(id));
      return next;
    });
  };

  const handleBulkAction = async (action: "archive" | "restore" | "delete") => {
    if (selectedForms.length === 0) return;
    setIsBulkBusy(true);

    const results = await Promise.allSettled(
      selectedForms.map(({ id }) =>
        action === "archive"
          ? archiveMutation.mutateAsync({ id })
          : action === "restore"
            ? restoreMutation.mutateAsync({ id })
            : deleteMutation.mutateAsync({ id }),
      ),
    );
    const completedIds = selectedForms.flatMap((form, index) =>
      results[index]?.status === "fulfilled" ? [form.id] : [],
    );
    const failedResults = results.filter((result) => result.status === "rejected");
    removeFromSelection(completedIds);

    try {
      await utils.form.getAllMine.invalidate();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? `Changes saved, but forms could not be refreshed: ${error.message}`
          : "Changes saved, but forms could not be refreshed.",
      );
    }

    const verb =
      action === "archive" ? "archived" : action === "restore" ? "restored" : "deleted";
    if (completedIds.length > 0) {
      toast.success(`${completedIds.length} ${completedIds.length === 1 ? "form" : "forms"} ${verb}`);
    }
    if (failedResults.length > 0) {
      const firstFailure = failedResults[0];
      const reason =
        firstFailure?.status === "rejected" && firstFailure.reason instanceof Error
          ? ` ${firstFailure.reason.message}`
          : "";
      toast.error(
        `${failedResults.length} of ${selectedForms.length} forms could not be ${verb}.${reason}`,
      );
    }
    setIsBulkBusy(false);
  };

  const handleFormAction = (action: FormRowAction, form: DashboardForm) => {
    const removeAfterSuccess = (operation: Promise<boolean>) => {
      void operation.then((succeeded) => {
        if (succeeded) removeFromSelection([form.id]);
      });
    };

    switch (action) {
      case "edit":
        navigate(`/builder/${form.id}`);
        break;
      case "responses":
        navigate(`/responses/${form.id}`);
        break;
      case "analytics":
        navigate(`/analytics/${form.id}`);
        break;
      case "payments":
        navigate(`/payments/${form.id}`);
        break;
      case "publish":
        removeAfterSuccess(
          run(() => publishMutation.mutateAsync({ id: form.id }), "Form published"),
        );
        break;
      case "unpublish":
        removeAfterSuccess(
          run(() => unpublishMutation.mutateAsync({ id: form.id }), "Form unpublished"),
        );
        break;
      case "view-live":
        navigate(`/form/${form.slug}`);
        break;
      case "share":
        setShareForm(form);
        break;
      case "duplicate":
        void run(() => cloneMutation.mutateAsync({ id: form.id }), "Form duplicated");
        break;
      case "archive":
        removeAfterSuccess(
          run(() => archiveMutation.mutateAsync({ id: form.id }), "Form archived"),
        );
        break;
      case "restore":
        removeAfterSuccess(
          run(() => restoreMutation.mutateAsync({ id: form.id }), "Form restored"),
        );
        break;
      case "delete":
        setDeleteForm({ id: form.id, title: form.title });
        break;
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

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.repeat) {
        return;
      }

      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest(
            "input, textarea, select, button, a, [role='button'], [role='combobox'], [role='dialog'], [role='menu'], [role='listbox']",
          ))
      ) {
        return;
      }

      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        navigate("/builder");
      } else if (event.key === "/") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [navigate]);

  useEffect(() => {
    setSelectedFormIds(new Set());
  }, [includeArchived, deferredSearch, statusFilter]);

  const changeSort = (column: SortColumn) => {
    setSort((current) => ({
      column,
      direction:
        current.column === column && current.direction === "desc" ? "asc" : "desc",
    }));
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
  };

  const createFromTemplate = async (id: string) => {
    try {
      const form = await useTemplateMutation.mutateAsync({ id });
      toast.success("Template ready — make it yours");
      navigate(`/builder/${form.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to use template");
    }
  };

  const noFormsInCurrentTab = formsQuery.data?.total === 0;
  const checkingOtherTab = noFormsInCurrentTab && otherFormsQuery.isLoading && !hasActiveFilters;
  const noFormsAnywhere =
    noFormsInCurrentTab && otherFormsQuery.data?.total === 0 && !hasActiveFilters;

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

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          <Tabs
            value={includeArchived ? "archived" : "active"}
            onValueChange={(value) => setIncludeArchived(value === "archived")}
          >
            <TabsList className="h-9">
              <TabsTrigger value="active">Active</TabsTrigger>
              <TabsTrigger value="archived">Archived</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
              <Input
                ref={searchInputRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search forms..."
                className="h-9 pr-9"
              />
              <Kbd className="absolute top-1/2 right-2 -translate-y-1/2">/</Kbd>
            </div>
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                if (value === "all" || value === "draft" || value === "published") {
                  setStatusFilter(value);
                }
              }}
            >
              <SelectTrigger size="sm" aria-label="Filter forms by status" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={() => navigate("/builder")}>
              <FilePlus2Icon />
              New form
              <Kbd className="bg-primary-foreground/15 text-primary-foreground hidden sm:inline-flex">
                N
              </Kbd>
            </Button>
          </div>
        </div>
      </div>

      {formsQuery.isSuccess && otherFormsQuery.isSuccess && (
        <DashboardStats forms={allFormsCount} responses={allResponses} views={allViews} />
      )}
      {formsQuery.isSuccess && otherFormsQuery.isError && (
        <p role="status" className="text-muted-foreground text-sm">
          Couldn&apos;t load totals for the other forms tab.{" "}
          <button
            type="button"
            className="text-primary font-medium hover:underline"
            onClick={() => void otherFormsQuery.refetch()}
          >
            Retry
          </button>
        </p>
      )}

      <BulkActionsBar
        selectedCount={selectedForms.length}
        includeArchived={includeArchived}
        busy={isBulkBusy}
        onClear={() => setSelectedFormIds(new Set())}
        onArchive={() => void handleBulkAction("archive")}
        onRestore={() => void handleBulkAction("restore")}
        onDelete={() => handleBulkAction("delete")}
      />

      {formsQuery.isLoading || checkingOtherTab ? (
        <div className="overflow-hidden rounded-lg border">
          <Table aria-label="Loading forms">
            <TableBody>
              {Array.from({ length: 5 }).map((_, index) => (
                <TableRow key={index}>
                  <TableCell className="p-3">
                    <Skeleton className="size-4" />
                  </TableCell>
                  <TableCell className="p-3">
                    <Skeleton className="h-8 w-56" />
                  </TableCell>
                  <TableCell className="p-3">
                    <Skeleton className="h-6 w-20" />
                  </TableCell>
                  <TableCell className="hidden p-3 sm:table-cell">
                    <Skeleton className="ml-auto h-4 w-10" />
                  </TableCell>
                  <TableCell className="hidden p-3 md:table-cell">
                    <Skeleton className="ml-auto h-4 w-10" />
                  </TableCell>
                  <TableCell className="hidden p-3 md:table-cell">
                    <Skeleton className="ml-auto h-4 w-20" />
                  </TableCell>
                  <TableCell className="p-3">
                    <Skeleton className="ml-auto size-8" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : formsQuery.isError ? (
        <FormsEmptyState
          kind="load-error"
          onRetry={() => void formsQuery.refetch()}
        />
      ) : forms.length === 0 ? (
        <FormsEmptyState
          kind={
            hasActiveFilters
              ? "no-match"
              : noFormsAnywhere
                ? "no-forms"
                : otherFormsQuery.isError && noFormsInCurrentTab
                  ? "check-error"
                  : includeArchived
                    ? "no-archived"
                    : "no-active"
          }
          onClearFilters={clearFilters}
          onCreateForm={() => navigate("/builder")}
          onSwitchTab={() => setIncludeArchived((current) => !current)}
          onRetry={() => void otherFormsQuery.refetch()}
        />
      ) : (
        <FormsTable
          forms={forms}
          sort={sort}
          selectedIds={selectedFormIds}
          busy={isBulkBusy}
          publishBusy={isBusy || isBulkBusy}
          onSort={changeSort}
          onSelectAll={(selected) =>
            setSelectedFormIds(
              selected ? new Set(forms.map((form) => form.id)) : new Set(),
            )
          }
          onSelectForm={(id, selected) => {
            setSelectedFormIds((current) => {
              const next = new Set(current);
              if (selected) next.add(id);
              else next.delete(id);
              return next;
            });
          }}
          onOpenForm={(form) => navigate(`/builder/${form.id}`)}
          onCopyLink={(form) => void copyPublicLink(form)}
          onAction={handleFormAction}
        />
      )}

      <section className="space-y-3" aria-labelledby="template-suggestions-title">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="template-suggestions-title" className="font-semibold tracking-tight">
              Start from a template
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Choose a starting point and customize it in the builder.
            </p>
          </div>
          <Link
            to="/templates"
            className="text-primary inline-flex shrink-0 items-center gap-1 text-sm font-medium hover:underline"
          >
            Browse all
            <ArrowRightIcon className="size-4" />
          </Link>
        </div>

        {templatesQuery.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-40 w-full rounded-xl" />
            ))}
          </div>
        ) : templatesQuery.isError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed p-5">
            <p className="text-muted-foreground text-sm">
              Couldn&apos;t load templates. You can still browse all templates.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void templatesQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : templates.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed p-5 text-sm">
            No templates are available right now.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {templates.map((template) => (
              <Card
                key={template.id}
                className="gap-3 p-4 shadow-none transition-shadow hover:shadow-md"
              >
                <div className="flex items-center gap-2">
                  <span className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-md">
                    <LayoutTemplateIcon className="size-4" />
                  </span>
                  <span className="text-muted-foreground truncate text-xs capitalize">
                    {template.templateCategory ?? "Template"}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-semibold">{template.title}</h3>
                  <p className="text-muted-foreground mt-1 line-clamp-2 text-xs">
                    {template.description || "A ready-made form to customize."}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={useTemplateMutation.isPending}
                  onClick={() => void createFromTemplate(template.id)}
                >
                  Use template
                  <ArrowRightIcon />
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>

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
          ).then((succeeded) => {
            if (succeeded) removeFromSelection([deleteForm.id]);
            setDeleteForm(null);
          });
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