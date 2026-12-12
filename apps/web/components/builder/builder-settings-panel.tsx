import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { InfoIcon, LockKeyholeIcon, SearchIcon, SparklesIcon } from "lucide-react";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "~/components/ui/accordion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import { trpc } from "~/trpc/client";
import type { BuilderFormSettings } from "~/lib/builder-types";
import type { FormBuilderMeta } from "./form-builder";
import { WebhooksSettings } from "./webhooks-panel";

function toDateTimeLocal(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function fromDateTimeLocal(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function InfoHint({ children }: { children: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex size-5 items-center justify-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="More information"
        >
          <InfoIcon className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{children}</TooltipContent>
    </Tooltip>
  );
}

const SECTIONS = [
  {
    value: "notifications",
    title: "Notifications",
    terms: "email response notification confirmation respondent",
  },
  {
    value: "access",
    title: "Access and schedule",
    terms: "password opens at closes at opening closing closed message",
  },
  {
    value: "limits",
    title: "Limits and responses",
    terms: "response target hard limit multiple responses edit editing",
  },
  {
    value: "integrations",
    title: "Integrations",
    terms: "advanced webhooks endpoint events",
  },
] as const;

export function BuilderSettingsPanel({
  meta,
  fields,
  onSettingsChange,
}: {
  meta: FormBuilderMeta;
  fields: { id: string; label: string; type: string }[];
  onSettingsChange: (patch: Partial<BuilderFormSettings>) => void;
}) {
  const settings = meta.settings ?? {};
  const emailFields = fields.filter((field) => field.type === "email");
  const [search, setSearch] = useState("");
  const [openSections, setOpenSections] = useState<string[]>(["notifications"]);
  const [passwordDraft, setPasswordDraft] = useState("");
  const planQuery = trpc.plan.list.useQuery();
  const query = search.trim().toLowerCase();
  const visibleSections = useMemo(
    () =>
      SECTIONS.filter(
        (section) => !query || `${section.title} ${section.terms}`.toLowerCase().includes(query),
      ),
    [query],
  );
  const accordionValue = query ? visibleSections.map((section) => section.value) : openSections;
  const currentPlan = planQuery.data?.plans.find(
    (plan) => plan.key === planQuery.data?.currentPlan,
  );
  const canUseWebhooks = currentPlan?.entitlements.webhooks === true;
  const hasPassword = settings.hasPassword ?? Boolean(settings.password);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-4 pb-8 md:p-6">
        <div>
          <h1 className="text-xl font-semibold">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Control access, notifications, and response behavior.
          </p>
        </div>

        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search settings"
            aria-label="Search form settings"
            className="pl-9"
          />
        </div>

        {visibleSections.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No settings match “{search}”.
          </p>
        ) : (
          <Accordion
            type="multiple"
            value={accordionValue}
            onValueChange={setOpenSections}
            className="rounded-xl border border-border/70 bg-card px-4"
          >
            {visibleSections.some((section) => section.value === "notifications") ? (
              <AccordionItem value="notifications">
                <AccordionTrigger>Notifications</AccordionTrigger>
                <AccordionContent className="space-y-5">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <Label htmlFor="form-notify">Email me on responses</Label>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Send a notification each time someone submits.
                      </p>
                    </div>
                    <Switch
                      id="form-notify"
                      checked={settings.notifyOnResponse !== false}
                      onCheckedChange={(checked) => onSettingsChange({ notifyOnResponse: checked })}
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="form-notify-email">Notification email</Label>
                    <Input
                      id="form-notify-email"
                      type="email"
                      placeholder="you@example.com"
                      value={settings.notificationEmail ?? ""}
                      onChange={(event) =>
                        onSettingsChange({ notificationEmail: event.target.value })
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      Leave blank to use the email address of your account.
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <Label htmlFor="form-confirm">Send confirmation emails</Label>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Email respondents a copy of their answers.
                      </p>
                    </div>
                    <Switch
                      id="form-confirm"
                      checked={settings.sendConfirmation === true}
                      onCheckedChange={(checked) => onSettingsChange({ sendConfirmation: checked })}
                    />
                  </div>

                  {settings.sendConfirmation ? (
                    emailFields.length > 0 ? (
                      <div className="grid gap-2">
                        <Label htmlFor="form-confirm-field">Email field to use</Label>
                        <Select
                          value={settings.confirmationEmailFieldId ?? "__none__"}
                          onValueChange={(value) =>
                            onSettingsChange({
                              confirmationEmailFieldId: value === "__none__" ? null : value,
                            })
                          }
                        >
                          <SelectTrigger id="form-confirm-field" className="w-full">
                            <SelectValue placeholder="Select an email field" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">
                              <span className="text-muted-foreground">No email field</span>
                            </SelectItem>
                            {emailFields.map((field) => (
                              <SelectItem key={field.id} value={field.id}>
                                {field.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Add an Email field to choose where confirmations are sent.
                      </p>
                    )
                  ) : null}
                </AccordionContent>
              </AccordionItem>
            ) : null}

            {visibleSections.some((section) => section.value === "access") ? (
              <AccordionItem value="access">
                <AccordionTrigger>Access and schedule</AccordionTrigger>
                <AccordionContent className="space-y-5">
                  <div className="grid gap-2">
                    <div className="flex items-center gap-1.5">
                      <Label htmlFor="form-password">Password protection</Label>
                      <InfoHint>
                        Visitors must enter this password before they can open the form.
                      </InfoHint>
                    </div>
                    {hasPassword ? (
                      <p className="text-xs text-muted-foreground">
                        A password is currently set. Leave the field blank to keep it.
                      </p>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      <Input
                        id="form-password"
                        type="password"
                        placeholder={
                          hasPassword ? "Leave blank to keep current password" : "No password set"
                        }
                        value={passwordDraft}
                        onChange={(event) => setPasswordDraft(event.target.value)}
                      />
                      {hasPassword ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            onSettingsChange({ password: null });
                            setPasswordDraft("");
                          }}
                        >
                          Clear
                        </Button>
                      ) : null}
                    </div>
                    {passwordDraft ? (
                      <Button
                        type="button"
                        className="w-fit"
                        onClick={() => {
                          onSettingsChange({ password: passwordDraft });
                          setPasswordDraft("");
                        }}
                      >
                        {hasPassword ? "Update password" : "Set password"}
                      </Button>
                    ) : null}
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="form-opens-at">Opens at</Label>
                    <Input
                      id="form-opens-at"
                      type="datetime-local"
                      value={toDateTimeLocal(settings.opensAt)}
                      onChange={(event) =>
                        onSettingsChange({
                          opensAt: fromDateTimeLocal(event.target.value),
                        })
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      Responses are not accepted before this time.
                    </p>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="form-closes-at">Closes at</Label>
                    <Input
                      id="form-closes-at"
                      type="datetime-local"
                      value={toDateTimeLocal(settings.closesAt ?? settings.expiry)}
                      min={toDateTimeLocal(settings.opensAt) || undefined}
                      onChange={(event) =>
                        onSettingsChange({
                          closesAt: fromDateTimeLocal(event.target.value),
                          expiry: null,
                        })
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      Responses are not accepted after this time.
                    </p>
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="form-close-message">Closed message</Label>
                    <Textarea
                      id="form-close-message"
                      rows={3}
                      value={settings.closeMessage ?? ""}
                      placeholder="Shown when the form is closed, full, or not open yet"
                      onChange={(event) => onSettingsChange({ closeMessage: event.target.value })}
                    />
                  </div>
                </AccordionContent>
              </AccordionItem>
            ) : null}

            {visibleSections.some((section) => section.value === "limits") ? (
              <AccordionItem value="limits">
                <AccordionTrigger>Limits and responses</AccordionTrigger>
                <AccordionContent className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="grid gap-2">
                      <div className="flex items-center gap-1.5">
                        <Label htmlFor="form-response-target">Response target</Label>
                        <InfoHint>Stops accepting responses once this count is reached.</InfoHint>
                      </div>
                      <Input
                        id="form-response-target"
                        type="number"
                        min={1}
                        placeholder="None"
                        value={settings.responseTarget ?? ""}
                        onChange={(event) =>
                          onSettingsChange({
                            responseTarget:
                              event.target.value === "" ? null : Number(event.target.value),
                          })
                        }
                      />
                    </div>
                    <div className="grid gap-2">
                      <div className="flex items-center gap-1.5">
                        <Label htmlFor="form-response-limit">Hard limit</Label>
                        <InfoHint>
                          Absolute maximum number of responses. The form closes at this count.
                        </InfoHint>
                      </div>
                      <Input
                        id="form-response-limit"
                        type="number"
                        min={1}
                        placeholder="None"
                        value={settings.responseLimit ?? ""}
                        onChange={(event) =>
                          onSettingsChange({
                            responseLimit:
                              event.target.value === "" ? null : Number(event.target.value),
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                    <div>
                      <Label htmlFor="form-multiple-responses">Allow multiple responses</Label>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Let the same visitor submit more than once.
                      </p>
                    </div>
                    <Switch
                      id="form-multiple-responses"
                      checked={settings.allowMultipleResponses === true}
                      onCheckedChange={(checked) =>
                        onSettingsChange({ allowMultipleResponses: checked })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Label htmlFor="form-response-editing">Allow response editing</Label>
                        <InfoHint>
                          Respondents can reopen their submission with its edit link.
                        </InfoHint>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Respondents can reopen their submission with an edit link.
                      </p>
                    </div>
                    <Switch
                      id="form-response-editing"
                      checked={settings.allowResponseEditing !== false}
                      onCheckedChange={(checked) =>
                        onSettingsChange({ allowResponseEditing: checked })
                      }
                    />
                  </div>
                </AccordionContent>
              </AccordionItem>
            ) : null}

            {visibleSections.some((section) => section.value === "integrations") ? (
              <AccordionItem value="integrations">
                <AccordionTrigger>
                  <span className="flex items-center gap-2">
                    Integrations
                    <span className="rounded-full border border-border/70 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      Advanced
                    </span>
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  {planQuery.isLoading ? (
                    <p className="text-sm text-muted-foreground">Checking plan access…</p>
                  ) : planQuery.isError ? (
                    <p role="alert" className="text-sm text-destructive">
                      Plan access could not be checked: {planQuery.error.message}
                    </p>
                  ) : canUseWebhooks ? (
                    <WebhooksSettings formId={meta.id} />
                  ) : (
                    <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.04] p-4">
                      <div className="flex items-center gap-2">
                        <LockKeyholeIcon className="size-4 text-violet-300" />
                        <h3 className="text-sm font-semibold">Webhooks</h3>
                        <span className="rounded-full border border-violet-500/40 bg-violet-500/10 px-2 py-0.5 text-[10px] font-medium text-violet-200">
                          Pro
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">
                        Connect form responses to your tools with webhook events.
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
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>
            ) : null}
          </Accordion>
        )}
      </div>
    </div>
  );
}
