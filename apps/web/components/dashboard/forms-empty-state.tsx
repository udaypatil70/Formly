import { ArchiveIcon, FilePlus2Icon, SearchIcon } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "~/components/ui/empty";

type EmptyStateKind =
  | "load-error"
  | "no-match"
  | "no-forms"
  | "no-active"
  | "no-archived"
  | "check-error";

type FormsEmptyStateProps = {
  kind: EmptyStateKind;
  onClearFilters?: () => void;
  onCreateForm?: () => void;
  onSwitchTab?: () => void;
  onRetry?: () => void;
};

const stateCopy: Record<EmptyStateKind, { title: string; description: string }> = {
  "load-error": {
    title: "Failed to load forms",
    description: "Couldn’t fetch your forms. Please try again.",
  },
  "no-match": {
    title: "No forms match your search",
    description: "Try another search or status filter.",
  },
  "no-forms": {
    title: "Your workspace is ready",
    description: "Create your first form or start with a template.",
  },
  "no-active": {
    title: "No active forms",
    description: "Your forms may be in the Archived tab.",
  },
  "no-archived": {
    title: "No archived forms",
    description: "Forms you archive will appear here.",
  },
  "check-error": {
    title: "Couldn’t check for forms",
    description: "Couldn’t check the other forms list. Please try again.",
  },
};

export function FormsEmptyState({
  kind,
  onClearFilters,
  onCreateForm,
  onSwitchTab,
  onRetry,
}: FormsEmptyStateProps) {
  const Icon = kind === "no-match" ? SearchIcon : kind === "no-active" || kind === "no-archived"
    ? ArchiveIcon
    : FilePlus2Icon;
  const copy = stateCopy[kind];

  return (
    <Empty className="py-16">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{copy.title}</EmptyTitle>
        <EmptyDescription>{copy.description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {kind === "load-error" || kind === "check-error" ? (
          <Button variant="outline" onClick={onRetry}>
            Retry
          </Button>
        ) : kind === "no-match" ? (
          <Button variant="outline" onClick={onClearFilters}>
            Clear filters
          </Button>
        ) : kind === "no-forms" ? (
          <Button onClick={onCreateForm}>
            <FilePlus2Icon />
            Create your first form
          </Button>
        ) : (
          <Button variant="outline" onClick={onSwitchTab}>
            View {kind === "no-archived" ? "active" : "archived"} forms
          </Button>
        )}
      </EmptyContent>
    </Empty>
  );
}
