import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckIcon, CopyIcon, Globe2Icon, LockKeyholeIcon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { trpc } from "~/trpc/client";
import { useDebouncedValue } from "~/lib/use-debounce";
import type { FormBuilderMeta } from "./form-builder";

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 255);

function DomainVerification({
  formId,
  domain,
  onReleased,
}: {
  formId: string;
  domain: string | null;
  onReleased: () => void;
}) {
  const utils = trpc.useUtils();
  const status = trpc.form.getDomainVerification.useQuery(
    { id: formId },
    { enabled: Boolean(domain), retry: false },
  );
  const request = trpc.form.requestDomainVerification.useMutation({
    onSuccess: async () => {
      await utils.form.getDomainVerification.invalidate({ id: formId });
      toast.success("Challenge issued — publish the records below in DNS");
    },
    onError: (error) => toast.error(error.message),
  });
  const confirm = trpc.form.verifyDomain.useMutation({
    onSuccess: async (result) => {
      await utils.form.getDomainVerification.invalidate({ id: formId });
      await utils.form.getById.invalidate({ id: formId });
      if (result.status === "verified") {
        toast.success("Domain verified — your form is live on it");
      } else {
        toast.error(result.lastError ?? "No matching DNS record found");
      }
    },
    onError: (error) => toast.error(error.message),
  });
  const remove = trpc.form.removeDomain.useMutation({
    onSuccess: async () => {
      await utils.form.getDomainVerification.invalidate({ id: formId });
      await utils.form.getById.invalidate({ id: formId });
      onReleased();
      toast.success("Domain removed");
    },
    onError: (error) => toast.error(error.message),
  });

  if (!domain) return null;
  const state = status.data;
  const busy = request.isPending || confirm.isPending || remove.isPending;

  return (
    <div className="rounded-lg border border-border/70 bg-background/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">
          {state?.status === "verified"
            ? "Verified"
            : state?.status === "failed"
              ? "Verification failed"
              : "Pending verification"}
        </span>
        {state?.verifiedAt ? (
          <span className="text-xs text-muted-foreground">
            {new Date(state.verifiedAt).toLocaleDateString()}
          </span>
        ) : null}
      </div>
      {state?.instructions?.length ? (
        <div className="mt-3 grid gap-2">
          {state.instructions.map((record) => (
            <div key={record.method} className="grid gap-1">
              <span className="text-xs text-muted-foreground">
                {record.label} on {record.host}
              </span>
              <code className="overflow-x-auto rounded bg-muted px-2 py-1 font-mono text-xs">
                {record.value}
              </code>
            </div>
          ))}
        </div>
      ) : null}
      {state?.lastError && state.status !== "verified" ? (
        <p className="mt-2 text-xs text-destructive">{state.lastError}</p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => confirm.mutate({ id: formId })}
        >
          Check DNS
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => request.mutate({ id: formId })}
        >
          New challenge
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => remove.mutate({ id: formId })}
        >
          Remove
        </Button>
      </div>
    </div>
  );
}

export function BuilderSharePanel({
  meta,
  onUpdateMeta,
  onVisibilityChange,
  onOpenShareTools,
}: {
  meta: FormBuilderMeta;
  onUpdateMeta: (patch: Partial<FormBuilderMeta>) => void;
  onVisibilityChange: (visibility: "public" | "unlisted") => Promise<void>;
  onOpenShareTools: () => void;
}) {
  const [slugDraft, setSlugDraft] = useState(meta.slug);
  const [domainDraft, setDomainDraft] = useState(meta.customDomain ?? "");
  const [copied, setCopied] = useState(false);
  const [visibilitySaving, setVisibilitySaving] = useState(false);
  const planQuery = trpc.plan.list.useQuery();

  useEffect(() => setSlugDraft(meta.slug), [meta.slug]);
  useEffect(() => setDomainDraft(meta.customDomain ?? ""), [meta.customDomain]);

  const debouncedDomain = useDebouncedValue(domainDraft.trim(), 500);
  const canUseDomain =
    planQuery.data?.plans.find((plan) => plan.key === planQuery.data.currentPlan)?.entitlements
      .customDomain === true;
  const domainCheck = trpc.form.checkDomain.useQuery(
    { domain: debouncedDomain, formId: meta.id },
    {
      enabled: Boolean(canUseDomain && debouncedDomain.length > 3),
      retry: false,
      refetchOnWindowFocus: false,
    },
  );
  const isCurrentDomain = debouncedDomain === (meta.customDomain ?? "");
  const domainHint = isCurrentDomain
    ? null
    : domainCheck.data?.available
      ? `${debouncedDomain} is available`
      : (domainCheck.data?.reason ?? domainCheck.error?.message ?? null);
  const isDomainLive = Boolean(meta.customDomain && meta.customDomainStatus === "verified");
  const domainScheme = window.location.protocol === "http:" ? "http:" : "https:";
  const publicUrl = isDomainLive
    ? `${domainScheme}//${meta.customDomain}`
    : `${window.location.origin}/form/${meta.slug}`;
  const iframeCode = `<iframe src="${publicUrl}" width="100%" height="640" style="border:0;border-radius:12px" loading="lazy" allowfullscreen></iframe>`;

  const commitSlug = () => {
    const cleaned = slugify(slugDraft);
    if (!cleaned) {
      setSlugDraft(meta.slug);
      return;
    }
    if (cleaned !== meta.slug) onUpdateMeta({ slug: cleaned });
  };

  const commitDomain = () => {
    const cleaned = domainDraft.trim();
    if (!cleaned || cleaned === meta.customDomain) {
      setDomainDraft(meta.customDomain ?? "");
      return;
    }
    onUpdateMeta({ customDomain: cleaned });
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(`${label} copied to clipboard`);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Clipboard unavailable in this browser");
    }
  };

  const changeVisibility = async (isPublic: boolean) => {
    setVisibilitySaving(true);
    try {
      await onVisibilityChange(isPublic ? "public" : "unlisted");
    } finally {
      setVisibilitySaving(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-4 pb-8 md:p-6">
        <div>
          <h1 className="text-xl font-semibold">Share</h1>
          <p className="mt-1 text-sm text-muted-foreground">Publish and distribute your form.</p>
        </div>

        <section className="rounded-xl border border-border/70 bg-card p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">Public link</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {isDomainLive ? "Your verified custom domain is live." : "Share this direct link."}
              </p>
            </div>
            {meta.visibility === "public" ? (
              <Globe2Icon className="size-4 text-violet-300" aria-label="Public" />
            ) : (
              <LockKeyholeIcon className="size-4 text-muted-foreground" aria-label="Unlisted" />
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input readOnly value={publicUrl} className="min-w-0 font-mono text-xs" />
            <Button
              type="button"
              variant="outline"
              className="shrink-0"
              onClick={() => void copyText(publicUrl, "Link")}
            >
              {copied ? <CheckIcon /> : <CopyIcon />}
              Copy link
            </Button>
          </div>
          {meta.customDomain && !isDomainLive ? (
            <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              {meta.customDomain} is not verified yet. This link will use the Formly address until
              verification is complete.
            </p>
          ) : null}
          <div className="mt-4 flex items-center justify-between gap-4 border-t border-border/60 pt-4">
            <div>
              <Label htmlFor="form-public-visibility">List this form on Explore</Label>
              <p className="mt-1 text-xs text-muted-foreground">
                {meta.visibility === "public"
                  ? "Anyone can discover this published form."
                  : "Only people with the direct link can find this form."}
              </p>
            </div>
            <Switch
              id="form-public-visibility"
              checked={meta.visibility === "public"}
              disabled={visibilitySaving}
              onCheckedChange={(checked) => void changeVisibility(checked)}
            />
          </div>
        </section>

        <section className="rounded-xl border border-border/70 bg-card p-4">
          <h2 className="text-sm font-semibold">Custom URL</h2>
          <div className="mt-3 grid gap-2">
            <Label htmlFor="form-slug">Form address</Label>
            <div className="flex items-center gap-1 rounded-md border bg-muted/40 px-3 text-sm text-muted-foreground">
              <span className="shrink-0">/form/</span>
              <input
                id="form-slug"
                className="h-9 min-w-0 flex-1 bg-transparent text-foreground outline-none"
                value={slugDraft}
                onChange={(event) => setSlugDraft(event.target.value)}
                onBlur={commitSlug}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
                placeholder="my-form"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Lowercase letters, numbers and hyphens. The initial address is generated from your
              form title. Changing it breaks any old shared links.
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-border/70 bg-card p-4">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">Custom domain</h2>
            {planQuery.data && !canUseDomain ? (
              <span className="rounded-full border border-violet-500/40 bg-violet-500/10 px-2 py-0.5 text-[10px] font-medium text-violet-200">
                Pro
              </span>
            ) : null}
          </div>
          {planQuery.isLoading ? (
            <p className="mt-3 text-sm text-muted-foreground">Checking plan access…</p>
          ) : planQuery.isError ? (
            <p role="alert" className="mt-3 text-sm text-destructive">
              Plan access could not be checked: {planQuery.error.message}
            </p>
          ) : !canUseDomain ? (
            <div className="mt-3 rounded-lg border border-violet-500/25 bg-violet-500/[0.04] p-4">
              <p className="text-sm text-muted-foreground">
                Use your own domain with no /form/ path.
              </p>
              <Button
                asChild
                size="sm"
                className="mt-3 bg-violet-600 text-white hover:bg-violet-500"
              >
                <Link to="/pricing?plan=pro&cycle=monthly">
                  <SparklesIcon /> Upgrade plan
                </Link>
              </Button>
              {meta.customDomain ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Current domain: {meta.customDomain} ({meta.customDomainStatus ?? "pending"})
                </p>
              ) : null}
            </div>
          ) : (
            <>
              <div className="mt-3 grid gap-2">
                <Label htmlFor="form-custom-domain">Domain name</Label>
                <div className="flex items-center gap-1.5">
                  <span className="shrink-0 text-sm text-muted-foreground">https://</span>
                  <Input
                    id="form-custom-domain"
                    placeholder="forms.yourbrand.com"
                    value={domainDraft}
                    onChange={(event) => setDomainDraft(event.target.value)}
                    onBlur={commitDomain}
                  />
                </div>
                {domainHint ? <p className="text-xs text-muted-foreground">{domainHint}</p> : null}
                <p className="text-xs text-muted-foreground">
                  Prove domain ownership with DNS before it becomes the public form address.
                </p>
              </div>
              <DomainVerification
                formId={meta.id}
                domain={meta.customDomain ?? null}
                onReleased={() =>
                  onUpdateMeta({ customDomain: null, customDomainStatus: "pending" })
                }
              />
            </>
          )}
        </section>

        <section className="rounded-xl border border-border/70 bg-card p-4">
          <h2 className="text-sm font-semibold">Embed options</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Add your form to another website with an iframe.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-3 text-xs">
            <code>{iframeCode}</code>
          </pre>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void copyText(iframeCode, "Embed code")}
            >
              <CopyIcon /> Copy iframe code
            </Button>
            <Button type="button" variant="ghost" onClick={onOpenShareTools}>
              QR code and social sharing
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
