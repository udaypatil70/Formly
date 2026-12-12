import { InfoIcon } from "lucide-react";

import { Label } from "~/components/ui/label";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { trpc } from "~/trpc/client";
import type { BuilderFormSettings, BuilderTheme } from "~/lib/builder-types";
import { ThemePreviewCard, ThemeSection, mapTheme } from "./theme-editor";
import type { FormBuilderMeta } from "./form-builder";

const LAYOUT_OPTIONS = [
  {
    value: "all",
    title: "All on one page",
    hint: "Show every question together, then submit once.",
  },
  {
    value: "question",
    title: "One at a time",
    hint: "Show a single question per screen, continue with Next.",
  },
  {
    value: "page",
    title: "One page per section",
    hint: "Group questions into pages with page breaks.",
  },
] as const;

export function BuilderDesignPanel({
  meta,
  theme,
  onThemeChange,
  onSettingsChange,
}: {
  meta: FormBuilderMeta;
  theme: BuilderTheme | null;
  onThemeChange: (theme: BuilderTheme | null) => void;
  onSettingsChange: (patch: Partial<BuilderFormSettings>) => void;
}) {
  const themesQuery = trpc.theme.getAll.useQuery();
  const themes: BuilderTheme[] = themesQuery.data?.map(mapTheme) ?? [];
  const settings = meta.settings ?? {};

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 pb-8 md:p-6">
        <div>
          <h1 className="text-xl font-semibold">Design</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose a theme and adjust how questions appear.
          </p>
        </div>

        <section className="rounded-xl border border-border/70 bg-card p-4">
          <div className="mb-3">
            <h2 className="text-sm font-semibold">Live preview</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Preview updates when you select or customize a theme.
            </p>
          </div>
          <ThemePreviewCard theme={theme} title={meta.title} />
        </section>

        <section className="rounded-xl border border-border/70 bg-card p-4">
          <div className="mb-4">
            <h2 className="text-sm font-semibold">Themes</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Pick a starting point or create your own appearance.
            </p>
          </div>
          {themesQuery.isError ? (
            <p className="text-sm text-destructive">Themes could not be loaded. Try again later.</p>
          ) : themesQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading themes…</p>
          ) : (
            <ThemeSection themes={themes} selected={theme} onSelect={onThemeChange} />
          )}
        </section>

        <section className="rounded-xl border border-border/70 bg-card p-4">
          <fieldset>
            <legend className="text-sm font-semibold">Layout</legend>
            <p className="mb-4 mt-1 text-xs text-muted-foreground">
              Choose how questions are presented to respondents.
            </p>
            <RadioGroup
              value={settings.stepMode ?? "all"}
              onValueChange={(value) =>
                onSettingsChange({
                  stepMode: value as NonNullable<BuilderFormSettings["stepMode"]>,
                })
              }
              className="gap-2"
            >
              {LAYOUT_OPTIONS.map((option) => (
                <Label
                  key={option.value}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/60 p-3 font-normal transition-colors hover:bg-white/[0.03] has-[[data-state=checked]]:border-violet-500/40 has-[[data-state=checked]]:bg-violet-500/10"
                >
                  <RadioGroupItem value={option.value} className="mt-0.5" />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm font-medium">{option.title}</span>
                    <span className="text-xs text-muted-foreground">{option.hint}</span>
                  </span>
                  {option.value === "page" ? (
                    <InfoIcon
                      className="ml-auto mt-0.5 size-4 shrink-0 text-muted-foreground"
                      aria-label="Page breaks divide the form into sections."
                    />
                  ) : null}
                </Label>
              ))}
            </RadioGroup>
          </fieldset>
        </section>
      </div>
    </div>
  );
}
