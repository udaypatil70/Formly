import { useState } from "react";
import { ArchiveIcon, RotateCcwIcon, Trash2Icon, XIcon } from "lucide-react";

import { Button } from "~/components/ui/button";
import { ConfirmDialog } from "~/components/ui/confirm-dialog";

type BulkActionsBarProps = {
  selectedCount: number;
  includeArchived: boolean;
  busy: boolean;
  onClear: () => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => Promise<void>;
};

export function BulkActionsBar({
  selectedCount,
  includeArchived,
  busy,
  onClear,
  onArchive,
  onRestore,
  onDelete,
}: BulkActionsBarProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  if (selectedCount === 0) return null;

  return (
    <>
      <div
        className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
        role="region"
        aria-label="Bulk form actions"
      >
        <p className="text-sm font-medium" aria-live="polite">
          {selectedCount} {selectedCount === 1 ? "form" : "forms"} selected
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onClear} disabled={busy}>
            <XIcon />
            Clear selection
          </Button>
          {includeArchived ? (
            <Button variant="outline" size="sm" onClick={onRestore} disabled={busy}>
              <RotateCcwIcon />
              Restore
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={onArchive} disabled={busy}>
              <ArchiveIcon />
              Archive
            </Button>
          )}
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setDeleteDialogOpen(true)}
            disabled={busy}
          >
            <Trash2Icon />
            Delete
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={`Delete ${selectedCount} ${selectedCount === 1 ? "form" : "forms"}?`}
        description="The selected forms and all their responses will be permanently removed. This action cannot be undone."
        confirmLabel={`Delete ${selectedCount} ${selectedCount === 1 ? "form" : "forms"}`}
        destructive
        busy={busy}
        onConfirm={() => {
          void onDelete().then(() => setDeleteDialogOpen(false));
        }}
      />
    </>
  );
}
