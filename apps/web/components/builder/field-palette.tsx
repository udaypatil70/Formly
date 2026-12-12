import { useMemo, useState } from "react";
import {
  AlignLeftIcon,
  CalendarIcon,
  ChevronDownIcon,
  CircleDotIcon,
  ClockIcon,
  CreditCardIcon,
  FileUpIcon,
  GaugeIcon,
  GripVerticalIcon,
  HashIcon,
  LinkIcon,
  ListChecksIcon,
  MailIcon,
  PhoneIcon,
  PlusIcon,
  SearchIcon,
  SeparatorHorizontalIcon,
  SquareCheckIcon,
  StarIcon,
  TypeIcon,
} from "lucide-react";
import { useDraggable } from "@dnd-kit/core";
import type { FieldType } from "@repo/validators";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { ScrollArea } from "~/components/ui/scroll-area";
import { cn } from "~/lib/utils";

export const PALETTE_ITEMS: {
  type: FieldType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { type: "short_text", label: "Short text", icon: TypeIcon },
  { type: "long_text", label: "Paragraph", icon: AlignLeftIcon },
  { type: "email", label: "Email", icon: MailIcon },
  { type: "number", label: "Number", icon: HashIcon },
  { type: "single_select", label: "Dropdown", icon: ChevronDownIcon },
  { type: "multi_select", label: "Multiple choice", icon: ListChecksIcon },
  { type: "checkbox", label: "Checkbox", icon: SquareCheckIcon },
  { type: "radio", label: "Radio", icon: CircleDotIcon },
  { type: "rating", label: "Rating", icon: StarIcon },
  { type: "scale", label: "Scale NPS", icon: GaugeIcon },
  { type: "date", label: "Date", icon: CalendarIcon },
  { type: "time", label: "Time", icon: ClockIcon },
  { type: "phone", label: "Phone", icon: PhoneIcon },
  { type: "url", label: "Website", icon: LinkIcon },
  { type: "file_upload", label: "File upload", icon: FileUpIcon },
  { type: "payment", label: "Payment", icon: CreditCardIcon },
  { type: "page_break", label: "Page break", icon: SeparatorHorizontalIcon },
];

const POPULAR_TYPES: FieldType[] = [
  "short_text",
  "long_text",
  "email",
  "multi_select",
  "rating",
  "date",
];

const MORE_GROUPS: {
  label: string;
  types: FieldType[];
}[] = [
  { label: "Text and contact", types: ["number", "phone", "url"] },
  { label: "Choices", types: ["single_select", "checkbox", "radio", "scale"] },
  { label: "Date and time", types: ["time"] },
  { label: "Advanced", types: ["file_upload", "payment", "page_break"] },
];

function PaletteItem({
  type,
  label,
  icon: Icon,
  onAdd,
}: (typeof PALETTE_ITEMS)[number] & { onAdd?: (type: FieldType) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${type}`,
    data: { from: "palette", type },
  });

  const add = () => onAdd?.(type);

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex items-center gap-1 rounded-lg border bg-background p-1 transition-colors hover:border-violet-500/40 hover:bg-accent/50",
        isDragging && "opacity-50",
      )}
    >
      <button
        type="button"
        onClick={add}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate">{label}</span>
      </button>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        onClick={add}
        aria-label={`Add ${label}`}
        title={`Add ${label}`}
      >
        <PlusIcon />
      </Button>
      <button
        type="button"
        className="flex size-8 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
        aria-label={`Drag ${label} to the canvas`}
        {...listeners}
        {...attributes}
      >
        <GripVerticalIcon className="size-4" />
      </button>
    </div>
  );
}

export function FieldPaletteContent({ onAdd }: { onAdd?: (type: FieldType) => void }) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const items = useMemo(
    () =>
      query
        ? PALETTE_ITEMS.filter((item) =>
            `${item.label} ${item.type.replaceAll("_", " ")}`.toLowerCase().includes(query),
          )
        : PALETTE_ITEMS,
    [query],
  );
  const popular = items.filter(({ type }) => POPULAR_TYPES.includes(type));
  const moreCount = PALETTE_ITEMS.length - POPULAR_TYPES.length;

  return (
    <div className="flex flex-col gap-4 px-3 pb-4">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search fields"
          aria-label="Search fields"
          className="h-9 pl-8"
        />
      </div>

      <section aria-labelledby="popular-fields-heading" className="flex flex-col gap-2">
        <h2
          id="popular-fields-heading"
          className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
        >
          Popular fields
        </h2>
        {popular.length ? (
          popular.map((item) => <PaletteItem key={item.type} {...item} onAdd={onAdd} />)
        ) : (
          <p className="text-xs text-muted-foreground">No popular fields match your search.</p>
        )}
      </section>

      <details
        className="group rounded-lg border border-border/60"
        open={query.length > 0 || undefined}
      >
        <summary className="cursor-pointer list-none rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
          More fields ({moreCount})
        </summary>
        <div className="flex flex-col gap-4 border-t border-border/60 p-2">
          {MORE_GROUPS.map((group) => {
            const groupItems = items.filter((item) => group.types.includes(item.type));
            if (query && groupItems.length === 0) return null;
            return (
              <section key={group.label} className="flex flex-col gap-2">
                <h3 className="px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  {group.label}
                </h3>
                {groupItems.map((item) => (
                  <PaletteItem key={item.type} {...item} onAdd={onAdd} />
                ))}
              </section>
            );
          })}
          {query && items.length === 0 ? (
            <p className="px-1 text-xs text-muted-foreground">No fields match your search.</p>
          ) : null}
        </div>
      </details>

      <p className="text-xs text-muted-foreground">
        Add a field with +, or drag its handle onto the canvas.
      </p>
    </div>
  );
}

export function FieldPalette({ onAdd }: { onAdd?: (type: FieldType) => void }) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r lg:flex">
      <div className="flex h-12 shrink-0 items-center px-4 text-sm font-medium">Add fields</div>
      <ScrollArea className="min-h-0 flex-1">
        <FieldPaletteContent onAdd={onAdd} />
      </ScrollArea>
    </aside>
  );
}
