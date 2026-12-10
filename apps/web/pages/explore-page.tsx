import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRightIcon, CompassIcon, SearchIcon } from "lucide-react";

import { trpc } from "~/trpc/client";
import { PublicFormCard } from "~/components/public/public-form-card";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Skeleton } from "~/components/ui/skeleton";
import { SiteHeader } from "~/components/marketing/site-header";
import { SiteFooter } from "~/components/marketing/site-footer";
import { cn } from "~/lib/utils";
import { useDebouncedValue } from "~/lib/use-debounce";

const PAGE_SIZE = 6;

const THEME_FILTERS = [
  { value: "all", label: "All" },
  { value: "minimal", label: "Minimal" },
  { value: "retro", label: "Retro" },
  { value: "anime", label: "Anime" },
  { value: "neon", label: "Neon" },
  { value: "nature", label: "Nature" },
] as const;

type ThemeFilter = (typeof THEME_FILTERS)[number]["value"];

function isThemeFilter(value: string | null): value is ThemeFilter {
  return value !== null && THEME_FILTERS.some((theme) => theme.value === value);
}

function pageFromParams(value: string | null): number {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchFromUrl = searchParams.get("search") ?? "";
  const [searchInput, setSearchInput] = useState(searchFromUrl);
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 350);
  const themeParam = searchParams.get("theme");
  const theme: ThemeFilter = isThemeFilter(themeParam) ? themeParam : "all";
  const page = pageFromParams(searchParams.get("page"));

  useEffect(() => {
    setSearchInput(searchFromUrl);
  }, [searchFromUrl]);

  const updateQuery = (
    updates: Partial<Record<"search" | "theme" | "page", string | undefined>>,
    replace = false,
  ) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(updates)) {
          if (value === undefined) next.delete(key);
          else next.set(key, value);
        }
        return next;
      },
      { replace },
    );
  };

  const exploreQuery = trpc.public.getExploreForms.useQuery({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    theme,
  });
  const forms = exploreQuery.data?.items ?? [];
  const totalCount = exploreQuery.data?.totalCount ?? 0;
  const totalPages = exploreQuery.data?.totalPages ?? 0;

  useEffect(() => {
    if (exploreQuery.data && page > Math.max(1, totalPages)) {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.set("page", String(Math.max(1, totalPages)));
          return next;
        },
        { replace: true },
      );
    }
  }, [exploreQuery.data, page, totalPages, setSearchParams]);

  const firstItem = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(page * PAGE_SIZE, totalCount);
  const visiblePages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => {
    const start = Math.max(1, Math.min(page - 2, totalPages - 4));
    return start + index;
  });

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <SiteHeader />

      <main className="flex-1">
        <section className="border-b border-border/60 bg-background">
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge
                variant="outline"
                className="border-violet-500/30 bg-violet-500/10 px-3 py-1 text-violet-300"
              >
                <CompassIcon className="size-3" />
                Explore
              </Badge>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
                Explore public forms
              </h1>
              <p className="text-muted-foreground mt-3 text-sm sm:text-base">
                Discover community-built forms and fill one out in just a few minutes.
              </p>
            </div>

            <div className="mx-auto mt-8 max-w-xl">
              <label htmlFor="explore-search" className="sr-only">
                Search public forms
              </label>
              <div className="relative">
                <Input
                  id="explore-search"
                  type="search"
                  value={searchInput}
                  maxLength={100}
                  onChange={(event) => {
                    setSearchInput(event.target.value);
                    updateQuery(
                      {
                        search: event.target.value || undefined,
                        page: "1",
                      },
                      true,
                    );
                  }}
                  placeholder="Search forms…"
                  className="h-12 rounded-xl bg-card pl-11"
                />
                <SearchIcon
                  className="text-muted-foreground absolute left-4 top-1/2 size-4 -translate-y-1/2"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {THEME_FILTERS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  aria-pressed={theme === filter.value}
                  onClick={() => updateQuery({ theme: filter.value, page: "1" })}
                  className={cn(
                    "focus-visible:ring-ring focus-visible:ring-offset-background text-muted-foreground hover:bg-accent inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
                    theme === filter.value &&
                      "border-violet-600 bg-violet-600 text-white hover:bg-violet-500",
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <p className="text-muted-foreground mb-5 text-sm" aria-live="polite">
            Showing {exploreQuery.isLoading ? "…" : `${firstItem}–${lastItem}`} of{" "}
            {exploreQuery.isLoading ? "…" : totalCount} forms
          </p>

          {exploreQuery.isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: PAGE_SIZE }).map((_, index) => (
                <Skeleton key={index} className="h-64 rounded-xl" />
              ))}
            </div>
          ) : exploreQuery.isError ? (
            <div className="flex flex-col items-center gap-4 py-20 text-center">
              <h2 className="text-lg font-semibold">Couldn&apos;t load public forms</h2>
              <p className="text-muted-foreground text-sm">
                Please check your connection and try again.
              </p>
              <Button variant="outline" onClick={() => void exploreQuery.refetch()}>
                Try again
              </Button>
            </div>
          ) : forms.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-20 text-center">
              <h2 className="text-lg font-semibold">No forms found</h2>
              <p className="text-muted-foreground text-sm">
                Try another search or choose a different theme.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {forms.map((form) => (
                  <PublicFormCard key={form.id} form={form} />
                ))}
              </div>

              {totalPages > 1 && (
                <nav
                  className="mt-10 flex flex-wrap items-center justify-center gap-2"
                  aria-label="Public forms pagination"
                >
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => updateQuery({ page: String(page - 1) })}
                  >
                    Previous
                  </Button>
                  {visiblePages.map((pageNumber) => (
                    <Button
                      key={pageNumber}
                      variant={pageNumber === page ? "default" : "outline"}
                      size="icon-sm"
                      aria-label={`Page ${pageNumber}`}
                      aria-current={pageNumber === page ? "page" : undefined}
                      onClick={() => updateQuery({ page: String(pageNumber) })}
                    >
                      {pageNumber}
                    </Button>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => updateQuery({ page: String(page + 1) })}
                  >
                    Next
                  </Button>
                </nav>
              )}
            </>
          )}
        </section>

        <section className="border-t border-border/60 bg-white/[0.02]">
          <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-5 px-4 py-12 text-center sm:px-6 md:flex-row md:text-left lg:px-8">
            <div>
              <h2 className="text-xl font-semibold">Want to publish your own form?</h2>
              <p className="text-muted-foreground mt-2 text-sm">
                Create a form, make it public, and share it with the community.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button asChild className="bg-violet-600 text-white hover:bg-violet-500">
                <Link to="/login">
                  Create a free account
                  <ArrowRightIcon />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/dashboard">Dashboard</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
