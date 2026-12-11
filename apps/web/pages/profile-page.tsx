import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2Icon,
  BriefcaseIcon,
  CreditCardIcon,
  LaptopIcon,
  MailCheckIcon,
  MailWarningIcon,
  RefreshCwIcon,
  RocketIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react";
import { toast } from "sonner";

import { trpc } from "~/trpc/client";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { ConfirmDialog } from "~/components/ui/confirm-dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Spinner } from "~/components/ui/spinner";
import { formatPrice } from "~/lib/plans";
import { EnterpriseSecurityCard } from "~/components/auth/enterprise-security-card";

const PLAN_LABEL: Record<string, string> = {
  free: "Free",
  pro: "Pro",
  enterprise: "Enterprise",
};

const PLAN_DESCRIPTION: Record<string, string> = {
  free: "You're on the free plan. Upgrade to Pro for unlimited forms, all themes and advanced analytics.",
  pro: "Your Pro plan is active. Enjoy unlimited forms and advanced features.",
  enterprise: "Your Enterprise plan is active with organization-wide features and support.",
};

export function ProfilePage() {
  const navigate = useNavigate();
  const utils = trpc.useUtils();
  const session = trpc.auth.getSession.useQuery();
  const config = trpc.auth.getConfig.useQuery();
  const subscription = trpc.subscription.getMySubscription.useQuery();
  const planPayments = trpc.payment.myPlanPayments.useQuery();

  const user = session.data?.user;

  const sessions = trpc.auth.listSessions.useQuery(undefined, {
    enabled: Boolean(user),
  });

  const updateProfile = trpc.subscription.updateProfile.useMutation();
  const cancelSub = trpc.subscription.cancelSubscription.useMutation();
  const syncSub = trpc.subscription.syncSubscription.useMutation();
  const sendVerification = trpc.auth.sendVerificationEmail.useMutation();
  const revokeSession = trpc.auth.revokeSession.useMutation();
  const revokeOthers = trpc.auth.revokeOtherSessions.useMutation();
  const deleteAccount = trpc.auth.deleteAccount.useMutation();

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmRevokeOthers, setConfirmRevokeOthers] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  useEffect(() => {
    if (user) {
      setName(user.name);
      setCompany(user.company ?? "");
      setJobTitle(user.jobTitle ?? "");
    }
  }, [user]);

  const plan = subscription.data?.plan ?? user?.plan ?? "free";
  const activeRecurringSubscription =
    Boolean(subscription.data?.subscriptionId) &&
    ["active", "authenticated"].includes(subscription.data?.subscriptionStatus ?? "");
  const latestPaidPlanPayment = planPayments.data?.find(
    (payment) => payment.status === "paid" && payment.plan === plan,
  );

  const handleCancel = async () => {
    try {
      await cancelSub.mutateAsync();
      toast.success("Subscription cancelled");
      setConfirmCancel(false);
      await Promise.all([session.refetch(), subscription.refetch()]);
    } catch {
      toast.error("Couldn't cancel the subscription");
    }
  };

  const handleSync = async () => {
    try {
      await syncSub.mutateAsync();
      await Promise.all([
        subscription.refetch(),
        session.refetch(),
        utils.subscription.getMySubscription.invalidate(),
      ]);
      toast.success("Subscription synced with Razorpay");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't sync subscription");
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateProfile.mutateAsync({
        name: name.trim() || user?.name || "User",
        company: company.trim() || null,
        jobTitle: jobTitle.trim() || null,
      });
      toast.success("Profile updated");
      await Promise.all([session.refetch(), subscription.refetch()]);
    } catch {
      toast.error("Couldn't save your profile");
    }
  };

  const handleResendVerification = async () => {
    try {
      await sendVerification.mutateAsync();
      toast.success("Verification email sent. Check your inbox.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't send the verification email");
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      const result = await revokeSession.mutateAsync({ sessionId });
      if (result.signedOut) {
        await session.refetch();
        navigate("/login", { replace: true });
        return;
      }
      toast.success("Session revoked");
      await sessions.refetch();
    } catch {
      toast.error("Couldn't revoke that session");
    }
  };

  const handleRevokeOtherSessions = async () => {
    try {
      await revokeOthers.mutateAsync();
      toast.success("Other sessions signed out");
      setConfirmRevokeOthers(false);
      await sessions.refetch();
    } catch {
      toast.error("Couldn't sign out the other sessions");
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await deleteAccount.mutateAsync({
        password: deletePassword.trim() || undefined,
      });
      toast.success("Your account has been deleted");
      setDeleteOpen(false);
      setDeletePassword("");
      await session.refetch();
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete your account");
    }
  };

  if (subscription.isLoading || session.isLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Manage your plan, subscription and account details.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserIcon className="text-muted-foreground size-4" />
              Account details
            </CardTitle>
            <CardDescription>Your email is used for sign-in and notifications.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="profile-name">Name</Label>
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10"
                  autoComplete="name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-email">Email</Label>
                <Input id="profile-email" value={user?.email ?? ""} disabled className="h-10" />
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2">
                  <span className="flex items-center gap-2 text-xs">
                    {user?.emailVerified ? (
                      <>
                        <MailCheckIcon className="size-4 text-emerald-500" />
                        Email verified
                      </>
                    ) : (
                      <>
                        <MailWarningIcon className="text-muted-foreground size-4" />
                        Email not verified
                      </>
                    )}
                  </span>
                  {!user?.emailVerified && config.data?.emailVerificationEnabled ? (
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      className="h-auto p-0 text-xs"
                      onClick={() => void handleResendVerification()}
                      disabled={sendVerification.isPending}
                    >
                      {sendVerification.isPending ? <Spinner /> : null}
                      Resend verification
                    </Button>
                  ) : null}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="profile-company">Company</Label>
                  <div className="relative">
                    <Building2Icon className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                    <Input
                      id="profile-company"
                      placeholder="Acme Inc."
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      className="h-10 pl-9"
                      maxLength={120}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="profile-job-title">Job title</Label>
                  <div className="relative">
                    <BriefcaseIcon className="text-muted-foreground absolute left-3 top-1/2 size-4 -translate-y-1/2" />
                    <Input
                      id="profile-job-title"
                      placeholder="Product Manager"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      className="h-10 pl-9"
                      maxLength={120}
                    />
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="submit" disabled={updateProfile.isPending}>
                  {updateProfile.isPending ? <Spinner /> : null}
                  Save changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCardIcon className="text-muted-foreground size-4" />
              Plan &amp; billing
            </CardTitle>
            <CardDescription>Your current Formly plan.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Current plan</span>
              <Badge
                variant={plan === "pro" ? "default" : "secondary"}
                className={plan === "pro" ? "bg-primary text-primary-foreground" : undefined}
              >
                <RocketIcon className="mr-1 size-3" />
                {PLAN_LABEL[plan] ?? plan}
              </Badge>
            </div>

            {plan !== "free" && (
              <div className="text-muted-foreground flex flex-col gap-1 rounded-md border px-3 py-2 text-xs">
                {subscription.data?.billingCycle && (
                  <p>
                    Billing cycle{" "}
                    <span className="text-foreground font-medium capitalize">
                      {subscription.data.billingCycle}
                    </span>
                  </p>
                )}
                {latestPaidPlanPayment && (
                  <p>
                    Last payment{" "}
                    <span className="text-foreground font-medium">
                      {formatPrice(latestPaidPlanPayment.amount, latestPaidPlanPayment.currency)}
                    </span>
                  </p>
                )}
                <p>
                  {activeRecurringSubscription ? "Subscription" : "Plan status"}{" "}
                  <span className="text-foreground font-medium">
                    {activeRecurringSubscription
                      ? subscription.data?.subscriptionStatus
                      : subscription.data?.planStatus}
                  </span>
                </p>
                <p>
                  {activeRecurringSubscription ? "Renews through Razorpay" : "Expires"}{" "}
                  <span className="text-foreground font-medium">
                    {subscription.data?.planExpiresAt
                      ? new Date(subscription.data.planExpiresAt).toLocaleDateString()
                      : activeRecurringSubscription
                        ? "until subscription ends"
                        : "not available"}
                  </span>
                </p>
                {activeRecurringSubscription && (
                  <p className="truncate font-mono">{subscription.data?.subscriptionId}</p>
                )}
              </div>
            )}
            {plan === "free" && subscription.data?.planStatus === "expired" && (
              <p className="text-muted-foreground rounded-md border px-3 py-2 text-xs">
                Your previous plan expired{" "}
                {subscription.data.planExpiresAt
                  ? `on ${new Date(subscription.data.planExpiresAt).toLocaleDateString()}`
                  : "recently"}
                . Your account is now on Free.
              </p>
            )}

            <p className="text-muted-foreground text-sm">
              {PLAN_DESCRIPTION[plan] ?? "Upgrade to unlock more features."}
            </p>
          </CardContent>
          <CardFooter className="flex-col items-stretch gap-2">
            {plan === "free" ? (
              <Button onClick={() => navigate("/pricing")} className="w-full">
                <RocketIcon />
                Upgrade plan
              </Button>
            ) : plan === "pro" && activeRecurringSubscription ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => void handleSync()}
                  disabled={syncSub.isPending || cancelSub.isPending}
                  className="w-full"
                >
                  {syncSub.isPending ? <Spinner /> : <RefreshCwIcon />}
                  Sync status
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setConfirmCancel(true)}
                  disabled={cancelSub.isPending || syncSub.isPending}
                  className="text-muted-foreground w-full"
                >
                  {cancelSub.isPending ? <Spinner /> : null}
                  Cancel subscription
                </Button>
              </>
            ) : plan === "pro" ? (
              <Button
                onClick={() => navigate("/pricing?plan=enterprise&cycle=yearly")}
                className="w-full"
              >
                <RocketIcon />
                Upgrade to Enterprise
              </Button>
            ) : (
              <Button disabled className="w-full">
                Current plan
              </Button>
            )}
          </CardFooter>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CreditCardIcon className="text-muted-foreground size-4" />
            Plan payment history
          </CardTitle>
          <CardDescription>
            Recent one-time plan purchases, shown in the currency charged.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {planPayments.isLoading ? (
            <div className="flex justify-center py-4">
              <Spinner className="text-muted-foreground size-5" />
            </div>
          ) : planPayments.isError ? (
            <p className="text-muted-foreground text-sm">
              Payment history is temporarily unavailable.
            </p>
          ) : planPayments.data?.length ? (
            <div className="space-y-3">
              {planPayments.data.slice(0, 5).map((payment) => (
                <div
                  key={payment.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {PLAN_LABEL[payment.plan]} · {payment.cycle}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {new Date(payment.paidAt ?? payment.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={payment.status === "paid" ? "default" : "secondary"}>
                      {payment.status}
                    </Badge>
                    <span className="font-medium">
                      {formatPrice(payment.amount, payment.currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">No plan payments yet.</p>
          )}
        </CardContent>
      </Card>

      {plan === "enterprise" ? <EnterpriseSecurityCard /> : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <LaptopIcon className="text-muted-foreground size-4" />
            Active sessions
          </CardTitle>
          <CardDescription>Devices currently signed in to your account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {sessions.isLoading ? (
            <div className="flex justify-center py-4">
              <Spinner className="text-muted-foreground size-5" />
            </div>
          ) : sessions.data?.length ? (
            sessions.data.map((activeSession) => (
              <div
                key={activeSession.id}
                className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {describeSession(activeSession.userAgent)}
                    {activeSession.current ? (
                      <Badge variant="secondary" className="text-[10px]">
                        This device
                      </Badge>
                    ) : null}
                  </div>
                  <p className="text-muted-foreground text-xs">
                    IP {activeSession.ipAddress ?? "unknown"} &middot; Last active{" "}
                    {new Date(activeSession.updatedAt).toLocaleString()}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    Expires {new Date(activeSession.expiresAt).toLocaleString()}
                  </p>
                </div>
                {!activeSession.current ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleRevokeSession(activeSession.id)}
                    disabled={revokeSession.isPending}
                  >
                    Revoke
                  </Button>
                ) : null}
              </div>
            ))
          ) : (
            <p className="text-muted-foreground text-sm">No active sessions found.</p>
          )}
        </CardContent>
        <CardFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmRevokeOthers(true)}
            disabled={
              revokeOthers.isPending ||
              !sessions.data ||
              sessions.data.filter((item) => !item.current).length === 0
            }
          >
            Sign out other sessions
          </Button>
        </CardFooter>
      </Card>

      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Trash2Icon className="text-destructive size-4" />
            Delete account
          </CardTitle>
          <CardDescription>
            Permanently remove your account, forms and responses. An active Pro subscription is
            cancelled first.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground text-sm">This action cannot be undone.</p>
          <Button type="button" variant="destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2Icon />
            Delete account
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel Pro subscription?"
        description="You'll lose Pro features at the end of the current billing cycle. This cannot be undone from this page."
        confirmLabel="Cancel subscription"
        destructive
        busy={cancelSub.isPending}
        onConfirm={() => void handleCancel()}
      />

      <ConfirmDialog
        open={confirmRevokeOthers}
        onOpenChange={setConfirmRevokeOthers}
        title="Sign out other sessions?"
        description="Every other device will need to sign in again. This device stays signed in."
        confirmLabel="Sign out other sessions"
        busy={revokeOthers.isPending}
        onConfirm={() => void handleRevokeOtherSessions()}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open);
          if (!open) setDeletePassword("");
        }}
        title="Delete your account permanently?"
        description="This removes your forms, responses and billing records. It cannot be undone."
        confirmLabel="Delete account"
        destructive
        busy={deleteAccount.isPending}
        onConfirm={() => void handleDeleteAccount()}
      >
        <div className="space-y-2">
          <Label htmlFor="delete-password">Password</Label>
          <Input
            id="delete-password"
            type="password"
            value={deletePassword}
            onChange={(event) => setDeletePassword(event.target.value)}
            autoComplete="current-password"
            placeholder="Required for email/password accounts"
          />
          <p className="text-muted-foreground text-xs">
            Leave blank if you only sign in with Google.
          </p>
        </div>
      </ConfirmDialog>
    </div>
  );
}

function describeSession(userAgent: string | null): string {
  if (!userAgent) return "Unknown device";

  const browser = /Edg\//i.test(userAgent)
    ? "Edge"
    : /Chrome\//i.test(userAgent)
      ? "Chrome"
      : /Firefox\//i.test(userAgent)
        ? "Firefox"
        : /Safari\//i.test(userAgent)
          ? "Safari"
          : "Browser";

  const os = /Windows/i.test(userAgent)
    ? "Windows"
    : /Android/i.test(userAgent)
      ? "Android"
      : /iPhone|iPad|iPod/i.test(userAgent)
        ? "iOS"
        : /Mac OS X/i.test(userAgent)
          ? "macOS"
          : /Linux/i.test(userAgent)
            ? "Linux"
            : "Unknown OS";

  return `${browser} on ${os}`;
}
