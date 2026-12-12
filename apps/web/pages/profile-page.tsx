import { useEffect, useRef, useState } from "react";
import { Link, useBlocker, useLocation, useNavigate } from "react-router-dom";
import {
  CameraIcon,
  Building2Icon,
  BriefcaseIcon,
  CreditCardIcon,
  CopyIcon,
  DownloadIcon,
  LaptopIcon,
  MailCheckIcon,
  MailWarningIcon,
  RefreshCwIcon,
  RocketIcon,
  Trash2Icon,
  XIcon,
  UserIcon,
  KeyRoundIcon,
  CheckCircle2Icon,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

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
import { Skeleton } from "~/components/ui/skeleton";
import { Progress } from "~/components/ui/progress";
import { Switch } from "~/components/ui/switch";
import { formatPrice } from "~/lib/plans";
import { EnterpriseSecurityCard } from "~/components/auth/enterprise-security-card";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { getApiOrigin } from "~/lib/api-origin";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { loadRazorpayCheckout } from "~/lib/razorpay";

const paymentVerificationSchema = z.object({
  activated: z.boolean(),
  alreadyPaid: z.boolean(),
});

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

const ABANDONED_PAYMENT_AFTER_MS = 24 * 60 * 60 * 1000;

function isAbandonedPayment(payment: { status: string; createdAt: string }): boolean {
  return (
    payment.status === "pending" &&
    Date.now() - new Date(payment.createdAt).getTime() >= ABANDONED_PAYMENT_AFTER_MS
  );
}

const SETTINGS_TABS = [
  { id: "profile", label: "Profile" },
  { id: "billing", label: "Billing" },
  { id: "security", label: "Security" },
  { id: "sessions", label: "Sessions" },
  { id: "danger-zone", label: "Danger zone" },
] as const;

const PROFILE_TIMEZONES = [
  "UTC",
  "America/Los_Angeles",
  "America/New_York",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Kolkata",
  "Asia/Tokyo",
  "Australia/Sydney",
] as const;

const PROFILE_LANGUAGES = [
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
  { value: "fr", label: "Français" },
  { value: "de", label: "Deutsch" },
  { value: "hi", label: "हिन्दी" },
  { value: "ja", label: "日本語" },
  { value: "pt", label: "Português" },
] as const;

type SettingsTab = (typeof SETTINGS_TABS)[number]["id"];
type ProfileLanguage = (typeof PROFILE_LANGUAGES)[number]["value"];
type ProfileTimezone = (typeof PROFILE_TIMEZONES)[number];

function getSettingsTab(hash: string): SettingsTab | null {
  const tab = hash.slice(1);
  return SETTINGS_TABS.find((item) => item.id === tab)?.id ?? null;
}

export function ProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const utils = trpc.useUtils();
  const [billingPage, setBillingPage] = useState(1);
  const [showUnpaidOrders, setShowUnpaidOrders] = useState(false);
  const session = trpc.auth.getSession.useQuery();
  const config = trpc.auth.getConfig.useQuery();
  const subscription = trpc.subscription.getMySubscription.useQuery();
  const billingPayments = trpc.payment.billingPayments.useQuery({
    page: billingPage,
    pageSize: 10,
  });
  const usage = trpc.usage.getMyUsage.useQuery();
  const notifications = trpc.profile.getNotifications.useQuery();
  const signInMethods = trpc.auth.getSignInMethods.useQuery();
  const deleteSummary = trpc.auth.deleteSummary.useQuery();

  const user = session.data?.user;

  const sessions = trpc.auth.listSessions.useQuery(undefined, {
    enabled: Boolean(user),
  });

  const updateProfile = trpc.subscription.updateProfile.useMutation();
  const cancelSub = trpc.subscription.cancelSubscription.useMutation();
  const syncSub = trpc.subscription.syncSubscription.useMutation();
  const sendVerification = trpc.auth.sendVerificationEmail.useMutation();
  const revokeSession = trpc.auth.deleteSession.useMutation();
  const revokeOthers = trpc.auth.deleteOtherSessions.useMutation();
  const changePassword = trpc.auth.changePassword.useMutation();
  const retryBillingPayment = trpc.payment.retryBillingPayment.useMutation();
  const updateNotifications = trpc.profile.updateNotifications.useMutation();

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [timezone, setTimezone] = useState<ProfileTimezone>("UTC");
  const [language, setLanguage] = useState<ProfileLanguage>("en");
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [verificationCooldown, setVerificationCooldown] = useState(0);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmRevokeOthers, setConfirmRevokeOthers] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const initializedProfileUserRef = useRef<string | null>(null);

  const activeTab = getSettingsTab(location.hash) ?? "profile";
  const profileErrors = {
    name:
      name.trim().length === 0
        ? "Name is required."
        : name.trim().length > 80
          ? "Name must be 80 characters or fewer."
          : "",
    company: company.trim().length > 120 ? "Company must be 120 characters or fewer." : "",
    jobTitle: jobTitle.trim().length > 120 ? "Job title must be 120 characters or fewer." : "",
  };
  const isProfileDirty = Boolean(
    user &&
    (name.trim() !== user.name ||
      company.trim() !== (user.company ?? "") ||
      jobTitle.trim() !== (user.jobTitle ?? "") ||
      timezone !== (user.timezone ?? "UTC") ||
      language !== (user.language ?? "en")),
  );
  const hasProfileErrors = Object.values(profileErrors).some(Boolean);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isProfileDirty &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.hash !== nextLocation.hash),
  );

  useEffect(() => {
    if (user && initializedProfileUserRef.current !== user.id) {
      initializedProfileUserRef.current = user.id;
      setName(user.name);
      setCompany(user.company ?? "");
      setJobTitle(user.jobTitle ?? "");
      setTimezone(PROFILE_TIMEZONES.find((value) => value === user.timezone) ?? "UTC");
      setLanguage(PROFILE_LANGUAGES.find((item) => item.value === user.language)?.value ?? "en");
    }
  }, [user]);

  useEffect(() => {
    if (!getSettingsTab(location.hash)) {
      navigate({ hash: "#profile" }, { replace: true });
    }
  }, [location.hash, navigate]);

  useEffect(() => {
    if (!isProfileDirty) return;

    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [isProfileDirty]);

  useEffect(() => {
    if (verificationCooldown === 0) return;
    const timer = window.setTimeout(
      () => setVerificationCooldown((current) => Math.max(0, current - 1)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [verificationCooldown]);

  const plan = subscription.data?.plan ?? user?.plan ?? "free";
  const activeRecurringSubscription =
    Boolean(subscription.data?.subscriptionId) &&
    ["active", "authenticated"].includes(subscription.data?.subscriptionStatus ?? "");
  const latestPaidPlanPayment = billingPayments.data?.payments.find(
    (payment) => payment.status === "paid" && payment.plan === plan,
  );
  const visibleBillingPayments = (billingPayments.data?.payments ?? []).filter(
    (payment) => showUnpaidOrders || !isAbandonedPayment(payment),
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
    if (hasProfileErrors || !isProfileDirty || !user) return;

    try {
      const updatedProfile = await updateProfile.mutateAsync({
        name: name.trim(),
        company: company.trim() || null,
        jobTitle: jobTitle.trim() || null,
        timezone,
        language,
      });
      setName(updatedProfile.name);
      setCompany(updatedProfile.company ?? "");
      setJobTitle(updatedProfile.jobTitle ?? "");
      setTimezone(PROFILE_TIMEZONES.find((value) => value === updatedProfile.timezone) ?? "UTC");
      setLanguage(
        PROFILE_LANGUAGES.find((item) => item.value === updatedProfile.language)?.value ?? "en",
      );
      toast.success("Profile updated");
      await Promise.all([session.refetch(), subscription.refetch()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save your profile");
    }
  };

  const handleResendVerification = async () => {
    try {
      await sendVerification.mutateAsync();
      setVerificationCooldown(30);
      toast.success("Verification email sent. Check your inbox.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't send the verification email");
    }
  };

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file || !user) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Choose an image smaller than 2 MB");
      return;
    }

    setAvatarBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch(`${getApiOrigin()}/api/profile/avatar`, {
        method: "POST",
        credentials: "include",
        body,
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Couldn't upload your photo";
        throw new Error(message);
      }
      await session.refetch();
      toast.success("Profile photo updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't upload your photo");
    } finally {
      setAvatarBusy(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarBusy(true);
    try {
      const response = await fetch(`${getApiOrigin()}/api/profile/avatar`, {
        method: "DELETE",
        credentials: "include",
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Couldn't remove your photo";
        throw new Error(message);
      }
      await session.refetch();
      toast.success("Profile photo removed");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't remove your photo");
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await revokeSession.mutateAsync({ sessionId });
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
    setDeleteBusy(true);
    try {
      const response = await fetch(`${getApiOrigin()}/api/profile/delete-account`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          password: deletePassword.trim() || undefined,
          confirmation: deleteConfirmation,
        }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const accountDeleted =
          typeof payload === "object" &&
          payload !== null &&
          "accountDeleted" in payload &&
          payload.accountDeleted === true;
        if (!accountDeleted) {
          const message =
            typeof payload === "object" &&
            payload !== null &&
            "error" in payload &&
            typeof payload.error === "string"
              ? payload.error
              : "Couldn't delete your account";
          throw new Error(message);
        }
        toast.error("Your account was deleted, but some uploaded files couldn't be removed.");
      } else {
        toast.success("Your account has been deleted");
      }
      setDeleteOpen(false);
      setDeletePassword("");
      setDeleteConfirmation("");
      navigate("/", { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't delete your account");
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword !== confirmNewPassword) {
      toast.error("The new passwords don't match");
      return;
    }
    try {
      await changePassword.mutateAsync({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      toast.success("Password updated. Other sessions were signed out.");
      await sessions.refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update your password");
    }
  };

  const handleNotificationChange = async (
    key: "newResponse" | "weeklySummary" | "productUpdates",
    value: boolean,
  ) => {
    const query = utils.profile.getNotifications;
    await query.cancel();
    const previous = query.getData();
    if (previous) {
      query.setData(undefined, { ...previous, [key]: value });
    }
    try {
      await updateNotifications.mutateAsync({ [key]: value });
    } catch (error) {
      if (previous) query.setData(undefined, previous);
      toast.error(error instanceof Error ? error.message : "Couldn't save this preference");
    }
  };

  const handleDownloadInvoice = async (id: string) => {
    try {
      const invoice = await utils.payment.billingInvoice.fetch({ id });
      const url = URL.createObjectURL(
        new Blob([invoice.html], { type: "text/html;charset=utf-8" }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = invoice.filename;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't download the invoice");
    }
  };

  const handleRetryPayment = async (paymentId: string) => {
    try {
      const order = await retryBillingPayment.mutateAsync({ id: paymentId });
      const Razorpay = await loadRazorpayCheckout();
      const checkout = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "Formly",
        description: `${PLAN_LABEL[order.plan]} plan (${order.cycle})`,
        prefill: { name: order.name, email: order.email },
        theme: { color: "#6d28d9" },
        handler: (result) => {
          void (async () => {
            try {
              const response = await fetch(`${getApiOrigin()}/api/payments/verify`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                  orderId: result.razorpay_order_id,
                  paymentId: result.razorpay_payment_id,
                  signature: result.razorpay_signature,
                }),
              });
              const payload: unknown = await response.json().catch(() => null);
              if (!response.ok) {
                const message =
                  typeof payload === "object" &&
                  payload !== null &&
                  "error" in payload &&
                  typeof payload.error === "string"
                    ? payload.error
                    : "Payment verification failed";
                throw new Error(message);
              }
              const verified = paymentVerificationSchema.parse(payload);
              if (!verified.activated && !verified.alreadyPaid) {
                throw new Error(
                  "Payment was received but could not be activated. Contact support.",
                );
              }
              toast.success("Payment successful. Your plan is active.");
              await Promise.all([
                session.refetch(),
                subscription.refetch(),
                billingPayments.refetch(),
              ]);
            } catch (error) {
              toast.error(
                error instanceof Error
                  ? `Payment received, but verification failed: ${error.message}`
                  : "Payment received, but verification failed.",
              );
            }
          })();
        },
        modal: { ondismiss: () => toast("Checkout closed. Your plan has not changed.") },
      });
      checkout.on("payment.failed", (result) => {
        toast.error(result.error?.description ?? "Payment failed. Your plan has not changed.");
      });
      checkout.open();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't retry this payment");
    }
  };

  const handleExportData = async () => {
    try {
      const result = await utils.auth.exportMyData.fetch();
      const url = URL.createObjectURL(
        new Blob([result.json], { type: "application/json;charset=utf-8" }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.filename;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't export your data");
    }
  };

  if (subscription.isLoading || session.isLoading) {
    return (
      <div
        className="mx-auto w-full max-w-6xl space-y-6"
        role="status"
        aria-label="Loading settings"
      >
        <div className="space-y-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <LoadingRows rows={5} />
          <div className="rounded-xl border p-6">
            <LoadingRows rows={7} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Manage your profile, billing, security and account preferences.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Profile settings" className="min-w-0">
          <div className="flex gap-1 overflow-x-auto rounded-lg border p-1 lg:flex-col lg:overflow-visible">
            {SETTINGS_TABS.map((tab) => (
              <Link
                key={tab.id}
                to={{ hash: `#${tab.id}` }}
                aria-current={activeTab === tab.id ? "page" : undefined}
                className={`shrink-0 rounded-md px-3 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
                  activeTab === tab.id
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </div>
        </nav>

        <div className="min-w-0 space-y-6">
          {activeTab === "profile" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserIcon className="text-muted-foreground size-4" />
                  Account details
                </CardTitle>
                <CardDescription>Your email is used for sign-in and notifications.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="flex flex-wrap items-center gap-4">
                    <input
                      ref={avatarInputRef}
                      id="profile-avatar-file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      aria-label="Choose a profile photo"
                      onChange={(event) => void handleAvatarUpload(event.target.files?.[0])}
                    />
                    <button
                      type="button"
                      aria-label="Upload a profile photo"
                      className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={avatarBusy}
                    >
                      <Avatar className="size-20">
                        {user?.image ? <AvatarImage src={user.image} alt={user.name} /> : null}
                        <AvatarFallback>{profileInitials(user?.name ?? name)}</AvatarFallback>
                      </Avatar>
                    </button>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => avatarInputRef.current?.click()}
                        disabled={avatarBusy}
                      >
                        {avatarBusy ? <Spinner /> : <CameraIcon />}
                        Upload photo
                      </Button>
                      {user?.image ? (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => void handleRemoveAvatar()}
                          disabled={avatarBusy}
                        >
                          <XIcon />
                          Remove photo
                        </Button>
                      ) : null}
                    </div>
                    <p className="text-muted-foreground w-full text-xs sm:ml-24">
                      JPG, PNG, or WebP. Maximum file size: 2 MB.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-name">Name</Label>
                    <Input
                      id="profile-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="h-10"
                      autoComplete="name"
                      maxLength={80}
                      aria-invalid={Boolean(profileErrors.name)}
                      aria-describedby={profileErrors.name ? "profile-name-error" : undefined}
                    />
                    {profileErrors.name ? (
                      <p id="profile-name-error" className="text-destructive text-xs" role="alert">
                        {profileErrors.name}
                      </p>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profile-email">Email</Label>
                    <Input id="profile-email" value={user?.email ?? ""} disabled className="h-10" />
                    <p className="text-muted-foreground text-xs">
                      Email is read-only here and is used for sign-in and account notices.
                    </p>
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 ${
                        user?.emailVerified
                          ? ""
                          : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                      }`}
                      role={user?.emailVerified ? undefined : "alert"}
                    >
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
                          disabled={sendVerification.isPending || verificationCooldown > 0}
                        >
                          {sendVerification.isPending ? <Spinner /> : null}
                          {verificationCooldown > 0
                            ? `Resend in ${verificationCooldown}s`
                            : "Resend verification"}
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
                          aria-invalid={Boolean(profileErrors.company)}
                          aria-describedby={
                            profileErrors.company ? "profile-company-error" : undefined
                          }
                        />
                      </div>
                      {profileErrors.company ? (
                        <p
                          id="profile-company-error"
                          className="text-destructive text-xs"
                          role="alert"
                        >
                          {profileErrors.company}
                        </p>
                      ) : null}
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
                          aria-invalid={Boolean(profileErrors.jobTitle)}
                          aria-describedby={
                            profileErrors.jobTitle ? "profile-job-title-error" : undefined
                          }
                        />
                      </div>
                      {profileErrors.jobTitle ? (
                        <p
                          id="profile-job-title-error"
                          className="text-destructive text-xs"
                          role="alert"
                        >
                          {profileErrors.jobTitle}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="profile-timezone">Time zone</Label>
                      <Select
                        value={timezone}
                        onValueChange={(value) => {
                          const option = PROFILE_TIMEZONES.find((item) => item === value);
                          if (option) setTimezone(option);
                        }}
                      >
                        <SelectTrigger
                          id="profile-timezone"
                          aria-label="Time zone"
                          className="h-10"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PROFILE_TIMEZONES.map((value) => (
                            <SelectItem key={value} value={value}>
                              {value.replaceAll("_", " ")}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="profile-language">Language</Label>
                      <Select
                        value={language}
                        onValueChange={(value) => {
                          const option = PROFILE_LANGUAGES.find((item) => item.value === value);
                          if (option) setLanguage(option.value);
                        }}
                      >
                        <SelectTrigger id="profile-language" aria-label="Language" className="h-10">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PROFILE_LANGUAGES.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <Button
                      type="submit"
                      disabled={!isProfileDirty || hasProfileErrors || updateProfile.isPending}
                    >
                      {updateProfile.isPending ? <Spinner /> : null}
                      Save changes
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {activeTab === "profile" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Notifications</CardTitle>
                <CardDescription>Choose which account updates Formly sends you.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {notifications.isLoading ? (
                  <LoadingRows rows={3} />
                ) : notifications.isError ? (
                  <p className="text-destructive text-sm" role="alert">
                    Notification preferences are unavailable. Try refreshing this page.
                  </p>
                ) : (
                  (
                    [
                      ["newResponse", "New responses", "When someone submits one of your forms."],
                      [
                        "weeklySummary",
                        "Weekly summary",
                        "A weekly summary of your form activity.",
                      ],
                      ["productUpdates", "Product updates", "Occasional news about Formly."],
                    ] as const
                  ).map(([key, title, description]) => (
                    <div key={key} className="flex items-center justify-between gap-4">
                      <div>
                        <Label htmlFor={`notification-${key}`}>{title}</Label>
                        <p className="text-muted-foreground mt-1 text-xs">{description}</p>
                      </div>
                      <Switch
                        id={`notification-${key}`}
                        checked={notifications.data?.[key] ?? false}
                        onCheckedChange={(checked) => void handleNotificationChange(key, checked)}
                        disabled={updateNotifications.isPending}
                      />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "billing" && (
            <Card>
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

                <div className="space-y-4 rounded-lg border p-4">
                  <h3 className="text-sm font-medium">Plan usage</h3>
                  {usage.isLoading ? (
                    <LoadingRows rows={2} />
                  ) : usage.isError ? (
                    <p className="text-destructive text-xs" role="alert">
                      Usage information is temporarily unavailable.
                    </p>
                  ) : (
                    <>
                      <UsageMeter
                        label="Forms"
                        used={usage.data?.usage.forms ?? 0}
                        limit={usage.data?.limits.maxForms ?? null}
                      />
                      <UsageMeter
                        label="Responses this month"
                        used={usage.data?.usage.responsesThisMonth ?? 0}
                        limit={usage.data?.limits.maxResponsesPerMonth ?? null}
                      />
                    </>
                  )}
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
                          {formatPrice(
                            latestPaidPlanPayment.amount,
                            latestPaidPlanPayment.currency,
                          )}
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
          )}

          {activeTab === "billing" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CreditCardIcon className="text-muted-foreground size-4" />
                  Plan payment history
                </CardTitle>
                <CardDescription>
                  Payments are verified by Razorpay before they are marked paid. Pro can be
                  recurring or fixed-period; Enterprise purchases are fixed-period.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {billingPayments.isLoading ? (
                  <LoadingRows rows={3} />
                ) : billingPayments.isError ? (
                  <p className="text-destructive text-sm" role="alert">
                    Payment history is temporarily unavailable.
                  </p>
                ) : billingPayments.data?.payments.length ? (
                  <>
                    <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
                      <div>
                        <Label htmlFor="show-unpaid-orders">Show unpaid orders</Label>
                        <p className="text-muted-foreground text-xs">
                          Includes checkout orders older than 24 hours.
                        </p>
                      </div>
                      <Switch
                        id="show-unpaid-orders"
                        checked={showUnpaidOrders}
                        onCheckedChange={setShowUnpaidOrders}
                      />
                    </div>
                    {visibleBillingPayments.length ? (
                      <div className="space-y-3">
                        {visibleBillingPayments.map((payment) => {
                          const abandoned = isAbandonedPayment(payment);
                          return (
                            <div
                              key={payment.id}
                              className="flex flex-col gap-3 rounded-lg border px-3 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <p className="font-medium">
                                  {PLAN_LABEL[payment.plan]} · {payment.cycle} ·{" "}
                                  {formatPrice(payment.amount, payment.currency)}
                                </p>
                                <p className="text-muted-foreground text-xs">
                                  {new Date(payment.paidAt ?? payment.createdAt).toLocaleString()}
                                </p>
                                {payment.paymentId ? (
                                  <p className="text-muted-foreground mt-1 flex items-center gap-1 font-mono text-[11px]">
                                    <span className="truncate">
                                      Payment ID: {payment.paymentId}
                                    </span>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="size-7 shrink-0"
                                      aria-label="Copy payment ID"
                                      onClick={() => {
                                        void navigator.clipboard
                                          .writeText(payment.paymentId ?? "")
                                          .then(() => toast.success("Payment ID copied"))
                                          .catch(() => toast.error("Couldn't copy payment ID"));
                                      }}
                                    >
                                      <CopyIcon />
                                    </Button>
                                  </p>
                                ) : null}
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge
                                  variant="outline"
                                  className={
                                    payment.status === "paid"
                                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                      : abandoned
                                        ? "border-muted-foreground/30 text-muted-foreground"
                                        : payment.status === "pending"
                                          ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                                          : payment.status === "refunded"
                                            ? "border-muted-foreground/30"
                                            : "border-destructive/30 bg-destructive/10 text-destructive"
                                  }
                                >
                                  {abandoned
                                    ? "Abandoned"
                                    : payment.status === "pending"
                                      ? "Pending"
                                      : payment.status === "paid"
                                        ? "Paid"
                                        : payment.status === "refunded"
                                          ? "Refunded"
                                          : "Failed"}
                                </Badge>
                                {payment.status === "paid" ? (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => void handleDownloadInvoice(payment.id)}
                                  >
                                    <DownloadIcon />
                                    Invoice
                                  </Button>
                                ) : null}
                                {payment.status === "pending" && !abandoned ? (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={retryBillingPayment.isPending}
                                    onClick={() => void handleRetryPayment(payment.id)}
                                  >
                                    Retry payment
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-sm">
                        No visible payments on this page. Unpaid orders older than 24 hours are
                        hidden.
                      </p>
                    )}
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <p className="text-muted-foreground text-xs">
                        Page {billingPage} of{" "}
                        {Math.max(
                          1,
                          Math.ceil(billingPayments.data.total / billingPayments.data.pageSize),
                        )}
                        .{" "}
                        {showUnpaidOrders
                          ? "Showing all orders, including unpaid ones."
                          : "Unpaid orders older than 24 hours are hidden."}
                      </p>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setBillingPage((page) => Math.max(1, page - 1))}
                          disabled={billingPage <= 1}
                        >
                          Previous
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setBillingPage((page) => page + 1)}
                          disabled={
                            billingPage * billingPayments.data.pageSize >=
                            billingPayments.data.total
                          }
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-muted-foreground text-sm">No plan payments yet.</p>
                )}
              </CardContent>
            </Card>
          )}

          {activeTab === "security" && (
            <>
              {plan === "enterprise" ? <EnterpriseSecurityCard /> : null}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <KeyRoundIcon className="text-muted-foreground size-4" />
                    Sign-in security
                  </CardTitle>
                  <CardDescription>
                    Update your password and review the sign-in methods connected to this account.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  {signInMethods.isLoading ? (
                    <LoadingRows rows={3} />
                  ) : signInMethods.isError ? (
                    <p className="text-destructive text-sm" role="alert">
                      Sign-in methods are temporarily unavailable.
                    </p>
                  ) : signInMethods.data?.hasPassword ? (
                    <form
                      onSubmit={(event) => void handleChangePassword(event)}
                      className="space-y-4"
                    >
                      <div className="space-y-2">
                        <Label htmlFor="current-password">Current password</Label>
                        <Input
                          id="current-password"
                          type="password"
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(event) => setCurrentPassword(event.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="new-password">New password</Label>
                        <Input
                          id="new-password"
                          type="password"
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(event) => setNewPassword(event.target.value)}
                          minLength={12}
                          maxLength={128}
                          required
                          aria-describedby="password-strength-hint"
                        />
                        <p id="password-strength-hint" className="text-muted-foreground text-xs">
                          Use at least 12 characters with uppercase, lowercase and a number.
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="confirm-new-password">Confirm new password</Label>
                        <Input
                          id="confirm-new-password"
                          type="password"
                          autoComplete="new-password"
                          value={confirmNewPassword}
                          onChange={(event) => setConfirmNewPassword(event.target.value)}
                          required
                          aria-invalid={Boolean(
                            confirmNewPassword && newPassword !== confirmNewPassword,
                          )}
                        />
                        {confirmNewPassword && newPassword !== confirmNewPassword ? (
                          <p className="text-destructive text-xs" role="alert">
                            Passwords don&apos;t match.
                          </p>
                        ) : null}
                      </div>
                      <Button
                        type="submit"
                        disabled={
                          changePassword.isPending ||
                          !currentPassword ||
                          newPassword.length < 12 ||
                          newPassword !== confirmNewPassword
                        }
                      >
                        {changePassword.isPending ? <Spinner /> : null}
                        Change password
                      </Button>
                    </form>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-sm font-medium">Password sign-in is not enabled.</p>
                      <p className="text-muted-foreground text-sm">
                        This account uses connected sign-in methods:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {signInMethods.data?.providers.length ? (
                          signInMethods.data.providers.map((provider) => (
                            <Badge key={provider} variant="secondary">
                              <CheckCircle2Icon className="mr-1 size-3" />
                              {provider}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-muted-foreground text-sm">
                            No external provider is currently linked.
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  <Link
                    to={{ hash: "#sessions" }}
                    className="text-primary inline-block text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Review active sessions
                  </Link>
                </CardContent>
              </Card>
            </>
          )}

          {activeTab === "sessions" && (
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
                  <LoadingRows rows={3} />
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
                          {activeSession.ipAddress
                            ? `IP ${activeSession.ipAddress}`
                            : "Location unavailable"}{" "}
                          &middot; Last active{" "}
                          <time
                            dateTime={activeSession.updatedAt}
                            title={new Date(activeSession.updatedAt).toLocaleString()}
                          >
                            {formatRelativeTime(activeSession.updatedAt)}
                          </time>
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
                {sessions.data?.filter((item) => !item.current).length ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setConfirmRevokeOthers(true)}
                    disabled={revokeOthers.isPending}
                  >
                    Sign out other sessions
                  </Button>
                ) : (
                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      disabled
                      title="No other active sessions"
                    >
                      Sign out other sessions
                    </Button>
                    <p className="text-muted-foreground mt-1 text-xs">No other active sessions.</p>
                  </div>
                )}
              </CardFooter>
            </Card>
          )}

          {activeTab === "danger-zone" && (
            <Card className="border-destructive/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trash2Icon className="text-destructive size-4" />
                  Delete account
                </CardTitle>
                <CardDescription>
                  Permanently remove your account, forms and responses. An active Pro subscription
                  is cancelled first.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-muted-foreground text-sm">This action cannot be undone.</p>
                  {deleteSummary.isLoading ? (
                    <p className="text-muted-foreground text-xs">Loading deletion summary…</p>
                  ) : deleteSummary.isError ? (
                    <p className="text-destructive text-xs" role="alert">
                      Could not load the account deletion summary.
                    </p>
                  ) : (
                    <p className="text-muted-foreground text-xs">
                      {deleteSummary.data?.forms ?? 0} forms and{" "}
                      {deleteSummary.data?.responses ?? 0} responses will be removed.
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleExportData()}
                    disabled={deleteBusy}
                  >
                    <DownloadIcon />
                    Export my data
                  </Button>
                  <Button type="button" variant="destructive" onClick={() => setDeleteOpen(true)}>
                    <Trash2Icon />
                    Delete account
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={blocker.state === "blocked"}
        onOpenChange={(open) => {
          if (!open) blocker.reset?.();
        }}
        title="Leave without saving?"
        description="You have unsaved profile changes. Leave this page and discard them?"
        confirmLabel="Leave page"
        destructive
        onConfirm={() => blocker.proceed?.()}
      />

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel Pro subscription?"
        description="This stops recurring Pro billing through Razorpay and removes subscription-based Pro access immediately. Any separately purchased fixed-period plan remains active until it expires."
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
          if (!open) {
            setDeletePassword("");
            setDeleteConfirmation("");
          }
        }}
        title="Delete your account permanently?"
        description={
          <>
            This permanently removes {deleteSummary.data?.forms ?? "all"} forms,{" "}
            {deleteSummary.data?.responses ?? "all"} responses, sessions and billing records. Any
            active subscription is cancelled first.
          </>
        }
        confirmLabel="Delete account"
        destructive
        busy={deleteBusy}
        confirmDisabled={
          !deleteConfirmation.trim() ||
          (signInMethods.data?.hasPassword !== false && !deletePassword.trim())
        }
        onConfirm={() => void handleDeleteAccount()}
      >
        <div className="space-y-2">
          {signInMethods.data?.hasPassword !== false ? (
            <div className="space-y-2">
              <Label htmlFor="delete-password">Re-enter your password</Label>
              <Input
                id="delete-password"
                type="password"
                value={deletePassword}
                onChange={(event) => setDeletePassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
          ) : (
            <p className="text-muted-foreground text-xs">
              This account uses a connected provider. Confirm your identity by entering your email
              below.
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="delete-confirmation">
              Type <span className="font-mono">DELETE</span> or {user?.email} to confirm
            </Label>
            <Input
              id="delete-confirmation"
              value={deleteConfirmation}
              onChange={(event) => setDeleteConfirmation(event.target.value)}
              autoComplete="off"
              required
              aria-describedby="delete-confirmation-hint"
            />
            <p id="delete-confirmation-hint" className="text-muted-foreground text-xs">
              For password accounts, current password verification is also required.
            </p>
          </div>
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

function profileInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "U"
  );
}

function formatRelativeTime(value: string): string {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "Unknown";
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["week", 60 * 60 * 24 * 7],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
  ];
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const unit = units.find(([, duration]) => Math.abs(seconds) >= duration);
  return unit
    ? formatter.format(Math.round(seconds / unit[1]), unit[0])
    : formatter.format(seconds, "second");
}

function UsageMeter({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const value = limit && limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span>{label}</span>
        <span className="text-muted-foreground tabular-nums">
          {used.toLocaleString()}
          {limit === null ? " used · Unlimited" : ` / ${limit.toLocaleString()}`}
        </span>
      </div>
      {limit !== null ? <Progress value={value} aria-label={`${label} usage`} /> : null}
    </div>
  );
}

function LoadingRows({ rows }: { rows: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading section">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-10 w-full" />
      ))}
    </div>
  );
}
