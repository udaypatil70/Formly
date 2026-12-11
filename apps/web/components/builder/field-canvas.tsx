import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  CheckSquare2Icon,
  CopyIcon,
  GripVerticalIcon,
  PlusIcon,
  SeparatorHorizontalIcon,
  SquareIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";

import type { BuilderField, BuilderFormSettings } from "~/lib/builder-types";
import { cn } from "~/lib/utils";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { FieldMiniPreview, FieldStaticPreview } from "./field-mini-preview";

interface FieldCanvasProps {
  fields: BuilderField[];
  selectedId: string | null;
  selectedIds: Set<string>;
  meta: { title: string; description?: string | null };
  settings: BuilderFormSettings;
  onSelect: (id: string) => void;
  onToggleSelected: (id: string) => void;
  onClearSelected: () => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDeleteSelected: (ids: string[]) => void;
  onUpdateField: (id: string, patch: Partial<BuilderField>) => void;
  onUpdateMeta: (patch: { title?: string; description?: string | null }) => void;
  onSettingsChange: (patch: Partial<BuilderFormSettings>) => void;
  onAddQuestion: () => void;
}

function SortableFieldItem({
  field,
  selected,
  isSelected,
  onSelect,
  onToggleSelected,
  onDelete,
  onDuplicate,
  onUpdateField,
}: {
  field: BuilderField;
  selected: boolean;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onToggleSelected: (id: string) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onUpdateField: (id: string, patch: Partial<BuilderField>) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: field.id,
  });

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onClick={() => onSelect(field.id)}
      className={cn(
        "group rounded-xl border bg-card p-4 transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected && "ring-2 ring-violet-500/70",
        isSelected && "border-primary bg-accent/30",
        isDragging && "z-10 opacity-80 shadow-lg",
      )}
    >
      <div className="mb-3 flex items-center gap-2">
        <button
          type="button"
          className="flex size-8 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
          aria-label="Drag to reorder"
          onClick={(event) => event.stopPropagation()}
          {...listeners}
          {...attributes}
        >
          <GripVerticalIcon className="size-4" />
        </button>
        <button
          type="button"
          className="min-w-0 flex-1 truncate rounded-sm text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={(event) => {
            event.stopPropagation();
            onSelect(field.id);
          }}
          aria-pressed={selected}
        >
          {field.label}
        </button>
        <div className="flex items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          <Button
            type="button"
            variant={isSelected ? "secondary" : "ghost"}
            size="icon-sm"
            onClick={(event) => {
              event.stopPropagation();
              onToggleSelected(field.id);
            }}
            aria-label={
              isSelected ? "Deselect field for bulk actions" : "Select field for bulk actions"
            }
            aria-pressed={isSelected}
            title={isSelected ? "Deselect field" : "Select field"}
          >
            {isSelected ? <CheckSquare2Icon /> : <SquareIcon />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={(event) => {
              event.stopPropagation();
              onDuplicate(field.id);
            }}
            aria-label="Duplicate field"
          >
            <CopyIcon />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-destructive hover:text-destructive"
            onClick={(event) => {
              event.stopPropagation();
              onDelete(field.id);
            }}
            aria-label="Delete field"
          >
            <Trash2Icon />
          </Button>
        </div>
      </div>

      <div className="mb-3">
        {field.type === "page_break" ? (
          <div className="flex items-center gap-3 py-0.5 text-muted-foreground">
            <span className="h-px flex-1 border-t border-dashed" />
            <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide">
              <SeparatorHorizontalIcon className="size-3.5" />
              {field.label || "Page break"}
            </span>
            <span className="h-px flex-1 border-t border-dashed" />
          </div>
        ) : field.type === "single_select" ||
          field.type === "multi_select" ||
          field.type === "radio" ||
          field.type === "rating" ||
          field.type === "scale" ||
          field.type === "checkbox" ? (
          <FieldStaticPreview field={field} />
        ) : (
          <FieldMiniPreview field={field} />
        )}
      </div>

      {field.type !== "page_break" ? (
        <div
          className="flex items-center justify-end gap-2"
          onClick={(event) => event.stopPropagation()}
        >
          <Label htmlFor={`required-${field.id}`} className="text-xs text-muted-foreground">
            Required
          </Label>
          <Switch
            id={`required-${field.id}`}
            checked={field.required}
            onCheckedChange={(checked) => onUpdateField(field.id, { required: checked })}
            aria-label={`Required: ${field.label}`}
          />
        </div>
      ) : null}
    </article>
  );
}

function StartScreenCard({
  settings,
  onSettingsChange,
}: {
  settings: BuilderFormSettings;
  onSettingsChange: (patch: Partial<BuilderFormSettings>) => void;
}) {
  return (
    <section className="rounded-xl border border-border/70 bg-card/60 p-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">Welcome screen</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Add an introduction before the first question.
          </p>
        </div>
        <Switch
          id="builder-start-screen-enabled"
          checked={settings.startScreen?.enabled === true}
          onCheckedChange={(enabled) =>
            onSettingsChange({
              startScreen: { ...settings.startScreen, enabled },
            })
          }
          aria-label="Show a welcome screen"
        />
      </div>
      {settings.startScreen?.enabled ? (
        <div className="mt-4 grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="builder-start-title">Title</Label>
            <Input
              id="builder-start-title"
              value={settings.startScreen.title ?? ""}
              placeholder="Welcome"
              onChange={(event) =>
                onSettingsChange({
                  startScreen: { ...settings.startScreen, title: event.target.value },
                })
              }
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="builder-start-description">Description</Label>
            <Textarea
              id="builder-start-description"
              rows={2}
              value={settings.startScreen.description ?? ""}
              placeholder="Introduce your form"
              onChange={(event) =>
                onSettingsChange({
                  startScreen: { ...settings.startScreen, description: event.target.value },
                })
              }
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="builder-start-button">Button label</Label>
            <Input
              id="builder-start-button"
              value={settings.startScreen.buttonLabel ?? ""}
              placeholder="Start"
              onChange={(event) =>
                onSettingsChange({
                  startScreen: { ...settings.startScreen, buttonLabel: event.target.value },
                })
              }
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}

function EndScreenCard({
  settings,
  onSettingsChange,
}: {
  settings: BuilderFormSettings;
  onSettingsChange: (patch: Partial<BuilderFormSettings>) => void;
}) {
  return (
    <section className="rounded-xl border border-border/70 bg-card/60 p-4">
      <h2 className="text-sm font-semibold">Thank-you and end screen</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Customize what respondents see after submitting.
      </p>
      <div className="mt-4 grid gap-1.5">
        <Label htmlFor="builder-thank-you">Thank-you message</Label>
        <Textarea
          id="builder-thank-you"
          rows={2}
          value={settings.thankYouMessage ?? ""}
          placeholder="Shown after someone submits this form"
          onChange={(event) => onSettingsChange({ thankYouMessage: event.target.value })}
        />
      </div>
      <div className="mt-4 flex items-center justify-between gap-4 border-t border-border/60 pt-4">
        <div>
          <Label htmlFor="builder-end-screen-enabled">Custom end screen</Label>
          <p className="mt-1 text-xs text-muted-foreground">
            Use a custom title, message, and button label.
          </p>
        </div>
        <Switch
          id="builder-end-screen-enabled"
          checked={settings.endScreen?.enabled === true}
          onCheckedChange={(enabled) =>
            onSettingsChange({ endScreen: { ...settings.endScreen, enabled } })
          }
          aria-label="Enable custom end screen"
        />
      </div>
      {settings.endScreen?.enabled ? (
        <div className="mt-4 grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="builder-end-title">Title</Label>
            <Input
              id="builder-end-title"
              value={settings.endScreen.title ?? ""}
              placeholder="Thank you!"
              onChange={(event) =>
                onSettingsChange({
                  endScreen: { ...settings.endScreen, title: event.target.value },
                })
              }
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="builder-end-message">Message</Label>
            <Textarea
              id="builder-end-message"
              rows={2}
              value={settings.endScreen.message ?? ""}
              placeholder="Your response has been recorded."
              onChange={(event) =>
                onSettingsChange({
                  endScreen: { ...settings.endScreen, message: event.target.value },
                })
              }
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="builder-end-button">Button label</Label>
            <Input
              id="builder-end-button"
              value={settings.endScreen.buttonLabel ?? ""}
              placeholder="Submit another response"
              onChange={(event) =>
                onSettingsChange({
                  endScreen: { ...settings.endScreen, buttonLabel: event.target.value },
                })
              }
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function FieldCanvas({
  fields,
  selectedId,
  selectedIds,
  meta,
  settings,
  onSelect,
  onToggleSelected,
  onClearSelected,
  onDelete,
  onDuplicate,
  onDeleteSelected,
  onUpdateField,
  onUpdateMeta,
  onSettingsChange,
  onAddQuestion,
}: FieldCanvasProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: "canvas",
    data: { accepts: "field" },
  });
  const ordered = [...fields].sort((a, b) => a.order - b.order);
  const bulkCount = selectedIds.size;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between border-b px-4">
        <span className="text-sm font-medium">Form content</span>
        {bulkCount > 0 ? (
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <CheckSquare2Icon className="size-3.5" />
              {bulkCount} selected
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onDeleteSelected([...selectedIds])}
              className="text-destructive hover:text-destructive"
            >
              <Trash2Icon /> Delete
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onClearSelected}
              aria-label="Clear selection"
            >
              <XIcon />
            </Button>
          </div>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
          <section className="rounded-xl border border-border/70 bg-card p-5">
            <Label className="sr-only" htmlFor="builder-form-title">
              Form title
            </Label>
            <Input
              id="builder-form-title"
              value={meta.title}
              onChange={(event) => onUpdateMeta({ title: event.target.value })}
              placeholder="Untitled form"
              className="h-auto border-0 bg-transparent px-0 text-2xl font-semibold shadow-none focus-visible:ring-0 md:text-3xl"
            />
            <Label className="sr-only" htmlFor="builder-form-description">
              Form description
            </Label>
            <Textarea
              id="builder-form-description"
              value={meta.description ?? ""}
              onChange={(event) => onUpdateMeta({ description: event.target.value })}
              placeholder="Add a short description for your form"
              rows={2}
              className="mt-2 resize-y border-0 bg-transparent px-0 text-sm text-muted-foreground shadow-none focus-visible:ring-0"
            />
          </section>

          <StartScreenCard settings={settings} onSettingsChange={onSettingsChange} />

          <div
            ref={setNodeRef}
            className={cn(
              "flex min-h-40 flex-col gap-3 rounded-xl border border-dashed p-3 transition-colors md:p-4",
              isOver ? "border-violet-500 bg-violet-500/5" : "border-border/70",
            )}
          >
            {ordered.length === 0 ? (
              <div className="flex min-h-48 flex-col items-center justify-center rounded-lg px-4 py-8 text-center">
                <PlusIcon className="mb-3 size-7 text-violet-400" />
                <p className="text-sm font-medium">Your questions will appear here</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Add a field from the panel, or drag one into this area.
                </p>
              </div>
            ) : (
              <SortableContext
                items={ordered.map((field) => field.id)}
                strategy={verticalListSortingStrategy}
              >
                {ordered.map((field) => (
                  <SortableFieldItem
                    key={field.id}
                    field={field}
                    selected={selectedId === field.id}
                    isSelected={selectedIds.has(field.id)}
                    onSelect={onSelect}
                    onToggleSelected={onToggleSelected}
                    onDelete={onDelete}
                    onDuplicate={onDuplicate}
                    onUpdateField={onUpdateField}
                  />
                ))}
              </SortableContext>
            )}
            <Button
              type="button"
              variant="outline"
              className="w-full border-dashed"
              onClick={onAddQuestion}
            >
              <PlusIcon /> Add a question
            </Button>
          </div>

          <EndScreenCard settings={settings} onSettingsChange={onSettingsChange} />
        </div>
      </div>
    </div>
  );
}
