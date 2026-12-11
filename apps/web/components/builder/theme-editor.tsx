import { useState } from "react";
import type { CSSProperties } from "react";
import {
  CheckIcon,
  CopyIcon,
  Paintbrush2Icon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react";
import { toast } from "sonner";

import { trpc } from "~/trpc/client";
import type { BuilderTheme, BuilderThemeBackground } from "~/lib/builder-types";
import {
  DEFAULT_THEME_COLORS,
  THEME_FONTS,
  backgroundStyle,
  fontFamilyFor,
} from "~/lib/theme-utils";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { cn } from "~/lib/utils";

interface ThemeSectionProps {
  themes: BuilderTheme[];
  selected: BuilderTheme | null;
  onSelect: (theme: BuilderTheme | null) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  anime: "Anime",
  movies: "Movies",
  games: "Games",
  startups: "Startups",
  tech: "Tech",
  os: "OS",
  events: "Events",
  community: "Community",
};
const CATEGORY_VALUES = [
  "anime",
  "movies",
  "games",
  "startups",
  "tech",
  "os",
  "events",
  "community",
] as const;
type CategoryValue = (typeof CATEGORY_VALUES)[number];

export function ThemeSection({ themes, selected, onSelect }: ThemeSectionProps) {
  const [editing, setEditing] = useState<
    { mode: "create" } | { mode: "edit"; theme: BuilderTheme } | null
  >(null);
  const [allThemesOpen, setAllThemesOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const session = trpc.auth.getSession.useQuery();
  const utils = trpc.useUtils();
  const duplicate = trpc.theme.duplicate.useMutation();

  const userId = session.data?.user?.id;
  const builtIn = themes.filter((t) => !t.ownerId);
  const mine = themes.filter((t) => t.ownerId === userId);
  const community = themes.filter((t) => t.ownerId && t.ownerId !== userId && t.isPublic);
  const allThemes = [...builtIn, ...mine, ...community];
  const query = search.trim().toLowerCase();
  const filteredThemes = allThemes.filter((theme) => {
    const matchesSearch = `${theme.name ?? ""} ${theme.category ?? ""}`
      .toLowerCase()
      .includes(query);
    const matchesCategory = category === "all" || theme.category === category;
    return matchesSearch && matchesCategory;
  });
  const duplicateTheme = async (theme: BuilderTheme) => {
    if (!theme.id) return;
    try {
      const copy = await duplicate.mutateAsync({ id: theme.id });
      await utils.theme.getAll.invalidate();
      onSelect(mapTheme(copy));
      toast.success("Theme copied to your themes");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not copy theme");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Label>Popular themes</Label>
        <Button variant="outline" size="sm" onClick={() => setEditing({ mode: "create" })}>
          <PlusIcon /> Custom
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {builtIn.slice(0, 6).map((theme) => (
          <ThemeSwatch
            key={theme.id}
            theme={theme}
            active={selected?.id === theme.id}
            onSelect={(next) => onSelect(next)}
            onEdit={undefined}
            onDuplicate={() => void duplicateTheme(theme)}
          />
        ))}
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => setAllThemesOpen(true)}
      >
        See all themes
      </Button>

      <Dialog open={allThemesOpen} onOpenChange={setAllThemesOpen}>
        <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>All themes</DialogTitle>
            <DialogDescription>Browse built-in, custom, and community themes.</DialogDescription>
          </DialogHeader>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search themes"
              aria-label="Search themes"
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2" aria-label="Theme categories">
            {["all", ...CATEGORY_VALUES].map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={category === value ? "default" : "outline"}
                onClick={() => setCategory(value)}
                aria-pressed={category === value}
              >
                {value === "all" ? "All" : CATEGORY_LABELS[value]}
              </Button>
            ))}
          </div>
          {filteredThemes.length ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {filteredThemes.map((theme) => (
                <ThemeSwatch
                  key={theme.id}
                  theme={theme}
                  active={selected?.id === theme.id}
                  onSelect={(next) => {
                    onSelect(next);
                    setAllThemesOpen(false);
                  }}
                  onEdit={
                    theme.ownerId === userId ? () => setEditing({ mode: "edit", theme }) : undefined
                  }
                  onDuplicate={() => void duplicateTheme(theme)}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No themes match your search.
            </p>
          )}
        </DialogContent>
      </Dialog>

      {editing ? (
        <ThemeEditorDialog
          mode={editing.mode}
          initial={editing.mode === "edit" ? editing.theme : undefined}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            onSelect(saved);
          }}
        />
      ) : null}
    </div>
  );
}

function ThemeSwatch({
  theme,
  active,
  onSelect,
  onEdit,
  onDuplicate,
}: {
  theme: BuilderTheme;
  active: boolean;
  onSelect: (theme: BuilderTheme) => void;
  onEdit?: (() => void) | undefined;
  onDuplicate?: (() => void) | undefined;
}) {
  return (
    <div
      className={cn(
        "group relative flex flex-col gap-1 rounded-md border bg-card p-1.5 transition-colors",
        active ? "border-primary" : "hover:border-border",
      )}
    >
      <button
        type="button"
        className={cn(
          "flex flex-col gap-1 rounded p-1 text-left transition-colors",
          !active && "hover:bg-accent",
        )}
        onClick={() => onSelect(theme)}
      >
        <span className="h-7 w-full rounded" style={{ background: swatchGradient(theme) }} />
        <span className="truncate text-xs">
          {theme.name}
          {theme.category ? (
            <span className="ml-1 text-[10px] text-muted-foreground">
              {CATEGORY_LABELS[theme.category] ?? theme.category}
            </span>
          ) : null}
        </span>
      </button>
      {onEdit ? (
        <button
          type="button"
          aria-label={`Edit ${theme.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          className="absolute right-2 top-2 rounded p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100"
        >
          <PencilIcon className="size-3.5" />
        </button>
      ) : null}
      {onDuplicate ? (
        <button
          type="button"
          aria-label={`Copy ${theme.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onDuplicate();
          }}
          className="absolute right-2 bottom-2 rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <CopyIcon className="size-3.5" />
        </button>
      ) : null}
      {active ? (
        <CheckIcon className="pointer-events-none absolute left-2.5 top-3 size-4 text-white drop-shadow" />
      ) : null}
    </div>
  );
}

/** Scaled-down preview of the public form using the live theme values. */
export function ThemePreviewCard({ theme, title }: { theme: BuilderTheme | null; title: string }) {
  const colors = theme?.colors ?? DEFAULT_THEME_COLORS;
  const font = fontFamilyFor(theme?.font);

  return (
    <div
      className="overflow-hidden rounded-xl border"
      style={{ ...backgroundStyle(theme), color: colors.text, fontFamily: font }}
    >
      <div className="p-4">
        <div className="truncate text-sm font-semibold">{title || "Untitled form"}</div>
        <div
          className="mt-1 h-2 w-3/4 rounded-sm"
          style={{ backgroundColor: colors.text, opacity: 0.25 }}
        />
        <div className="mt-4 flex flex-col gap-2">
          <div className="h-6 w-full rounded-md" style={skeletonFieldStyle(colors.text)} />
          <div className="h-6 w-2/3 rounded-md" style={skeletonFieldStyle(colors.text)} />
          <div className="flex items-center gap-1 pt-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <span
                key={n}
                className="size-3 rounded-sm"
                style={{ backgroundColor: colors.text, opacity: 0.3 }}
              />
            ))}
          </div>
          <div className="mt-1 h-7 w-full rounded-md" style={{ backgroundColor: colors.primary }} />
        </div>
      </div>
    </div>
  );
}

type BackgroundMode = "none" | "solid" | "gradient" | "image";

function ThemeEditorDialog({
  mode,
  initial,
  onClose,
  onSaved,
}: {
  mode: "create" | "edit";
  initial?: BuilderTheme;
  onClose: () => void;
  onSaved: (theme: BuilderTheme) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState<CategoryValue>(
    (CATEGORY_VALUES as readonly string[]).includes(initial?.category ?? "")
      ? (initial!.category as CategoryValue)
      : "community",
  );
  const [font, setFont] = useState<string>(initial?.font || "Inter");
  const [colors, setColors] = useState({
    primary: initial?.colors.primary ?? DEFAULT_THEME_COLORS.primary,
    background: initial?.colors.background ?? DEFAULT_THEME_COLORS.background,
    surface: initial?.colors.surface ?? DEFAULT_THEME_COLORS.surface,
    text: initial?.colors.text ?? DEFAULT_THEME_COLORS.text,
  });
  const bg = initial?.background;
  const [bgMode, setBgMode] = useState<BackgroundMode>(bg?.type ?? "none");
  const [solidColor, setSolidColor] = useState(bg?.type === "solid" ? bg.color : "");
  const [gradFrom, setGradFrom] = useState(bg?.type === "gradient" ? bg.from : "");
  const [gradTo, setGradTo] = useState(bg?.type === "gradient" ? bg.to : "");
  const [imageUrl, setImageUrl] = useState(bg?.type === "image" ? bg.url : "");

  const create = trpc.theme.create.useMutation();
  const update = trpc.theme.update.useMutation();
  const remove = trpc.theme.delete.useMutation();
  const share = trpc.theme.share.useMutation();
  const utils = trpc.useUtils();

  const saving = create.isPending || update.isPending || share.isPending;

  const buildBackground = (): BuilderThemeBackground | undefined => {
    switch (bgMode) {
      case "solid":
        return solidColor ? { type: "solid", color: solidColor } : undefined;
      case "gradient":
        return gradFrom && gradTo ? { type: "gradient", from: gradFrom, to: gradTo } : undefined;
      case "image":
        return imageUrl.trim() ? { type: "image", url: imageUrl.trim() } : undefined;
      default:
        return undefined;
    }
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Give your theme a name");
      return;
    }
    const payload = {
      name: trimmed,
      category,
      font: font === "system" ? undefined : font,
      colors,
      background: buildBackground(),
    };
    try {
      if (mode === "create") {
        const saved = await create.mutateAsync(payload);
        onSaved(mapTheme(saved));
      } else if (initial?.id) {
        const saved = await update.mutateAsync({ id: initial.id, ...payload });
        onSaved(mapTheme(saved));
      }
      await utils.theme.getAll.invalidate();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed to save theme";
      toast.error(message);
    }
  };

  const handleDelete = async () => {
    if (!initial?.id) return;
    if (!window.confirm(`Delete theme "${initial.name ?? ""}"?`)) return;
    try {
      await remove.mutateAsync({ id: initial.id });
      await utils.theme.getAll.invalidate();
      onClose();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed to delete theme";
      toast.error(message);
    }
  };

  const handleShare = async () => {
    if (!initial?.id) return;
    try {
      const saved = await share.mutateAsync({
        id: initial.id,
        isPublic: !initial.isPublic,
      });
      await utils.theme.getAll.invalidate();
      onSaved(mapTheme(saved));
      toast.success(
        saved.isPublic
          ? "Theme published to the marketplace"
          : "Theme removed from the marketplace",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update theme sharing");
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Create custom theme" : "Edit custom theme"}
          </DialogTitle>
          <DialogDescription>
            Pick colors, a font, and a background. The preview updates live.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <ThemePreviewCard
            theme={{
              name,
              category,
              font,
              colors,
              background: buildBackground(),
            }}
            title="Theme preview"
          />

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="theme-name">Name</Label>
            <Input
              id="theme-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Midnight Galaxy"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="theme-category">Category</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as CategoryValue)}>
              <SelectTrigger id="theme-category">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORY_VALUES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {CATEGORY_LABELS[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Colors</Label>
            <div className="grid grid-cols-2 gap-3">
              <ColorField
                label="Primary"
                value={colors.primary}
                onChange={(v) => setColors((c) => ({ ...c, primary: v }))}
              />
              <ColorField
                label="Background"
                value={colors.background}
                onChange={(v) => setColors((c) => ({ ...c, background: v }))}
              />
              <ColorField
                label="Surface (card)"
                value={colors.surface}
                onChange={(v) => setColors((c) => ({ ...c, surface: v }))}
              />
              <ColorField
                label="Text"
                value={colors.text}
                onChange={(v) => setColors((c) => ({ ...c, text: v }))}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="theme-font">Font</Label>
            <Select value={font === "system" ? "system" : font} onValueChange={setFont}>
              <SelectTrigger id="theme-font">
                <SelectValue placeholder="Select a font" />
              </SelectTrigger>
              <SelectContent>
                {THEME_FONTS.map((f) => (
                  <SelectItem key={f.family} value={f.family}>
                    <span style={{ fontFamily: f.css }}>{f.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Background</Label>
            <div className="flex flex-wrap gap-1.5">
              {(["none", "solid", "gradient", "image"] as BackgroundMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setBgMode(m)}
                  className={cn(
                    "rounded-md border px-2.5 py-1 text-xs capitalize transition-colors",
                    bgMode === m
                      ? "border-primary bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-accent",
                  )}
                >
                  {m === "none" ? "None" : m}
                </button>
              ))}
            </div>
            {bgMode === "solid" && (
              <ColorField label="Solid color" value={solidColor} onChange={setSolidColor} />
            )}
            {bgMode === "gradient" && (
              <div className="flex gap-2">
                <ColorField label="From" value={gradFrom} onChange={setGradFrom} />
                <ColorField label="To" value={gradTo} onChange={setGradTo} />
              </div>
            )}
            {bgMode === "image" && (
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://… (image URL)"
              />
            )}
          </div>
        </div>

        <DialogFooter className="flex items-center justify-between gap-2">
          <div>
            {mode === "edit" && (
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleShare()}
                  disabled={saving}
                >
                  {initial?.isPublic ? "Unpublish" : "Share"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={handleDelete}
                  disabled={remove.isPending}
                >
                  <Trash2Icon /> Delete
                </Button>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              <Paintbrush2Icon />
              {mode === "create" ? "Create theme" : "Save changes"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label className="text-xs font-normal text-muted-foreground">{label}</Label>
      <div className="flex items-center gap-1.5 rounded-md border px-1.5">
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#000000"}
          onChange={(e) => onChange(e.target.value)}
          className="size-6 cursor-pointer appearance-none border-none bg-transparent p-0"
          aria-label={`${label} picker`}
        />
        <Input
          className="border-none px-1 py-1 font-mono text-xs shadow-none focus-visible:ring-0"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  );
}

function skeletonFieldStyle(text: string): CSSProperties {
  return {
    border: `1px solid ${text}33`,
    backgroundColor: `${text}12`,
  };
}

function swatchGradient(theme: BuilderTheme): string {
  const c = theme.colors;
  return `linear-gradient(135deg, ${c.primary}, ${c.surface})`;
}

export function mapTheme(t: {
  id: string;
  name: string;
  category: string;
  font?: string | null;
  colors: BuilderTheme["colors"];
  background?: BuilderThemeBackground | null;
  ownerId?: string | null;
  isPublic?: boolean;
}): BuilderTheme {
  return {
    id: t.id,
    name: t.name,
    category: t.category,
    font: t.font ?? null,
    colors: t.colors,
    background: t.background ?? null,
    ownerId: t.ownerId ?? null,
    isPublic: t.isPublic ?? false,
  };
}
