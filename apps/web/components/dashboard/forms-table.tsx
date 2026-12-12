import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
} from "lucide-react";

import { Checkbox } from "~/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { FormRow, type DashboardForm, type FormRowAction } from "./form-row";

export type SortColumn = "updated" | "responses" | "views";

type FormsTableProps = {
  forms: DashboardForm[];
  sort: { column: SortColumn; direction: "asc" | "desc" };
  selectedIds: ReadonlySet<string>;
  busy: boolean;
  publishBusy: boolean;
  onSort: (column: SortColumn) => void;
  onSelectAll: (selected: boolean) => void;
  onSelectForm: (id: string, selected: boolean) => void;
  onOpenForm: (form: DashboardForm) => void;
  onCopyLink: (form: DashboardForm) => void;
  onAction: (action: FormRowAction, form: DashboardForm) => void;
};

export function FormsTable({
  forms,
  sort,
  selectedIds,
  busy,
  publishBusy,
  onSort,
  onSelectAll,
  onSelectForm,
  onOpenForm,
  onCopyLink,
  onAction,
}: FormsTableProps) {
  const selectedCount = forms.filter((form) => selectedIds.has(form.id)).length;
  const selectAllState =
    selectedCount === 0
      ? false
      : selectedCount === forms.length
        ? true
        : "indeterminate";

  return (
    <div className="bg-card overflow-hidden rounded-lg border">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-10">
                <Checkbox
                  checked={selectAllState}
                  aria-label="Select all visible forms"
                  disabled={busy || forms.length === 0}
                  onCheckedChange={(checked) => onSelectAll(checked === true)}
                />
              </TableHead>
              <TableHead className="w-[42%] text-muted-foreground">Form</TableHead>
              <TableHead className="text-muted-foreground">Status</TableHead>
              <SortableTableHead
                label="Responses"
                column="responses"
                sort={sort}
                onSort={onSort}
                className="hidden text-right sm:table-cell"
              />
              <SortableTableHead
                label="Views"
                column="views"
                sort={sort}
                onSort={onSort}
                className="hidden text-right md:table-cell"
              />
              <SortableTableHead
                label="Updated"
                column="updated"
                sort={sort}
                onSort={onSort}
                className="hidden text-right md:table-cell"
              />
              <TableHead className="w-24">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {forms.map((form) => (
              <FormRow
                key={form.id}
                form={form}
                selected={selectedIds.has(form.id)}
                busy={busy}
                publishBusy={publishBusy}
                onSelectedChange={(selected) => onSelectForm(form.id, selected)}
                onOpen={() => onOpenForm(form)}
                onCopyLink={onCopyLink}
                onAction={onAction}
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function SortableTableHead({
  label,
  column,
  sort,
  onSort,
  className = "",
}: {
  label: string;
  column: SortColumn;
  sort: { column: SortColumn; direction: "asc" | "desc" };
  onSort: (column: SortColumn) => void;
  className?: string;
}) {
  const isActive = sort.column === column;
  const SortIcon = isActive
    ? sort.direction === "asc"
      ? ArrowUpIcon
      : ArrowDownIcon
    : ArrowUpDownIcon;

  return (
    <TableHead
      aria-sort={
        isActive ? (sort.direction === "asc" ? "ascending" : "descending") : "none"
      }
      className={`text-muted-foreground ${className}`}
    >
      <button
        type="button"
        className={`flex items-center gap-1 text-xs font-medium hover:text-foreground ${className.includes("text-right") ? "ml-auto" : ""}`}
        aria-label={`Sort by ${label}`}
        onClick={() => onSort(column)}
      >
        {label}
        <SortIcon className="size-3.5" aria-hidden="true" />
      </button>
    </TableHead>
  );
}
