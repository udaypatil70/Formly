import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeftIcon,
  ChartNoAxesCombinedIcon,
  ClipboardPenIcon,
  Code2Icon,
  EyeIcon,
  EyeOffIcon,
  GitBranchIcon,
  LockKeyholeIcon,
  MailIcon,
} from "lucide-react";
import { toast } from "sonner";

import { getAuthEndpoints } from "~/lib/api-origin";
import { trpc } from "~/trpc/client";
import { TurnstileWidget } from "~/components/public/turnstile-widget";
import { Card, CardContent, CardDescription, CardHeader } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Spinner } from "~/components/ui/spinner";

type Mode = "sign-in" | "sign-up";

function getSafeReturnTo(searchParams: URLSearchParams): string | null {
  const candidate = searchParams.get("returnTo");
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return null;
  }
  try {
    const target = new URL(candidate, window.location.origin);
    if (target.origin !== window.location.origin) return null;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return null;
  }
}

const TURNSTILE_SITE_KEY: string = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? "";

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const session = trpc.auth.getSession.useQuery();
  const config = trpc.auth.getConfig.useQuery();

  const [mode, setMode] = useState<Mode>("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [ssoLoading, setSsoLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const handledQuery = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const canSubmit =
    Boolean(email.trim()) &&
    Boolean(password) &&
    (mode !== "sign-up" || Boolean(name.trim())) &&
    (!TURNSTILE_SITE_KEY || Boolean(turnstileToken)) &&
    !loading;

  const homeFor = (user?: { role?: "admin" | "user" } | null) =>
    user?.role === "admin" ? "/admin" : "/dashboard";
  const returnTo = getSafeReturnTo(searchParams);

  useEffect(() => {
    if (session.data?.user) {
      navigate(returnTo ?? homeFor(session.data.user), { replace: true });
    }
  }, [session.data?.user, navigate, returnTo]);

  useEffect(() => {
    if (handledQuery.current) return;
    handledQuery.current = true;

    if (searchParams.get("verified") === "1") {
      toast.success("Email verified. Welcome to Formly!");
    } else if (searchParams.get("error")) {
      setError("This verification link is invalid or has expired.");
    }
  }, [searchParams]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError("");
  };

  const handleGoogleSignIn = () => {
    setGoogleLoading(true);
    const callbackURL = new URL("/login", window.location.origin);
    if (returnTo) callbackURL.searchParams.set("returnTo", returnTo);
    window.location.href = getAuthEndpoints().social("google", callbackURL.toString());
  };

  const handleSsoSignIn = async () => {
    if (!email.trim()) {
      setError("Enter your organization email to continue with SAML SSO.");
      return;
    }
    setSsoLoading(true);
    setError("");
    try {
      const response = await fetch(`${getAuthEndpoints().origin}/auth/sign-in/sso`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: email.trim(),
          providerType: "saml",
          callbackURL: (() => {
            const callback = new URL("/login?sso=1", window.location.origin);
            if (returnTo) callback.searchParams.set("returnTo", returnTo);
            return callback.toString();
          })(),
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        url?: string;
        message?: string;
        error?: { message?: string };
      } | null;
      if (!response.ok || !body?.url) {
        setError(
          body?.error?.message ??
            body?.message ??
            "SAML sign-in is not configured for this email domain.",
        );
        setSsoLoading(false);
        return;
      }
      window.location.assign(body.url);
    } catch {
      setError("Couldn't reach the API server. Is it running?");
      setSsoLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!formRef.current?.reportValidity()) return;
    if (!email.trim() || !password) {
      setError("Email and password are required");
      return;
    }
    if (mode === "sign-up" && !name.trim()) {
      setError("Please enter your name");
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setError("Please complete the verification.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { signIn, signUp } = getAuthEndpoints();
      const url = mode === "sign-in" ? signIn : signUp;
      const payload =
        mode === "sign-in"
          ? { email: email.trim(), password }
          : {
              name: name.trim(),
              email: email.trim(),
              password,
              callbackURL: (() => {
                const callback = new URL("/login?verified=1", window.location.origin);
                if (returnTo) callback.searchParams.set("returnTo", returnTo);
                return callback.toString();
              })(),
            };

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(turnstileToken ? { "x-turnstile-token": turnstileToken } : {}),
        },
        body: JSON.stringify(payload),
        credentials: "include",
      });

      const body = (await response.json().catch(() => null)) as {
        code?: string;
        message?: string;
        error?: { code?: string; message?: string };
      } | null;

      if (!response.ok) {
        const code = body?.error?.code ?? body?.code;
        const message =
          code === "EMAIL_NOT_VERIFIED"
            ? "Verify your email before signing in. We just sent a fresh link to your inbox."
            : (body?.error?.message ?? body?.message ?? "Authentication failed");
        setError(message);
        setTurnstileToken("");
        setTurnstileResetKey((key) => key + 1);
        setLoading(false);
        return;
      }

      if (mode === "sign-up") {
        if (config.data?.requireEmailVerification) {
          toast.success("Account created. Check your inbox to verify your email.");
          setMode("sign-in");
          setPassword("");
          setTurnstileToken("");
          setTurnstileResetKey((key) => key + 1);
          setLoading(false);
          return;
        }
        toast.success(
          config.data?.emailVerificationEnabled
            ? "Account created. Check your inbox to verify your email."
            : "Account created",
        );
      } else {
        toast.success("Welcome back!");
      }

      const next = await session.refetch();
      navigate(returnTo ?? homeFor(next.data?.user), { replace: true });
    } catch {
      setError("Couldn't reach the API server. Is it running?");
      setTurnstileToken("");
      setTurnstileResetKey((key) => key + 1);
      setLoading(false);
    }
  };

  return (
    <div className="relative grid min-h-svh bg-background lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
      <Link
        to="/"
        className="absolute left-5 top-5 z-20 inline-flex items-center gap-2 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:left-8 sm:top-7"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Back to home
      </Link>

      <aside className="relative hidden min-h-svh flex-col overflow-hidden border-r border-white/10 bg-[radial-gradient(ellipse_at_18%_16%,rgba(124,58,237,0.28),transparent_42%),linear-gradient(145deg,#110d20_0%,#1d1036_55%,#0a0912_100%)] px-10 pb-8 pt-24 text-white lg:flex xl:px-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-32 top-24 size-96 rounded-full bg-violet-600/20 blur-[100px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 right-0 size-96 rounded-full bg-fuchsia-600/10 blur-[110px]"
        />

        <Link to="/" className="relative flex w-fit items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/30 [&>svg]:size-5">
            <ClipboardPenIcon aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold tracking-tight">Formly</span>
        </Link>

        <section className="relative my-auto max-w-xl py-16">
          <p className="mb-5 text-xs font-semibold uppercase tracking-[0.2em] text-violet-200/80">
            Form building, reimagined
          </p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
            Build forms.
            <span className="block bg-gradient-to-r from-violet-300 via-fuchsia-300 to-violet-200 bg-clip-text text-transparent">
              Collect answers.
            </span>
            Repeat.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-6 text-white/65">
            Everything you need to create thoughtful forms and turn responses into your next move.
          </p>

          <ul className="mt-10 space-y-5">
            {[
              {
                icon: GitBranchIcon,
                title: "Conditional logic and multi-page forms",
                description: "Make every question feel relevant.",
              },
              {
                icon: ChartNoAxesCombinedIcon,
                title: "Real-time analytics",
                description: "See answers and trends as they arrive.",
              },
              {
                icon: Code2Icon,
                title: "Embed anywhere",
                description: "Bring your form to the tools you already use.",
              },
            ].map(({ icon: FeatureIcon, title, description }) => (
              <li key={title} className="flex items-center gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-violet-300/20 bg-white/[0.06] text-violet-200 shadow-inner shadow-white/[0.03]">
                  <FeatureIcon className="size-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-white">{title}</span>
                  <span className="mt-1 block text-xs text-white/55">{description}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <p className="relative text-xs text-white/55">Free forever for side projects.</p>
      </aside>

      <main className="relative flex min-h-svh items-center justify-center overflow-hidden px-4 pb-8 pt-20 sm:px-8 lg:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-36 top-0 size-[28rem] rounded-full bg-violet-600/[0.06] blur-[110px]"
        />

        <div className="relative w-full max-w-[430px]">
          <Link to="/" className="mb-7 flex flex-col items-center gap-2 text-center lg:hidden">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-600/25 [&>svg]:size-6">
              <ClipboardPenIcon aria-hidden="true" />
            </span>
            <span className="text-xl font-semibold tracking-tight">Formly</span>
          </Link>

          <Card className="w-full gap-0 border-border/70 bg-card/90 py-0 shadow-xl shadow-black/[0.04] backdrop-blur-xl dark:shadow-black/20">
            <CardHeader className="px-6 pb-5 pt-6 sm:px-8 sm:pt-8">
              <h2 className="text-2xl font-semibold tracking-tight">
                {mode === "sign-in" ? "Welcome back" : "Create your account"}
              </h2>
              <CardDescription className="mt-2">
                {mode === "sign-in"
                  ? "Sign in to manage your forms."
                  : "Start building forms in seconds."}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || loading}
                className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-border/80 bg-background/70 px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 dark:bg-white/[0.03] dark:hover:bg-white/[0.07]"
              >
                {googleLoading ? <Spinner /> : <GoogleIcon />}
                Continue with Google
              </button>

              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                <span>or continue with email</span>
                <span className="h-px flex-1 bg-border" />
              </div>

              <form
                ref={formRef}
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleSubmit();
                }}
                className="space-y-4"
              >
                {mode === "sign-up" && (
                  <div className="space-y-2">
                    <Label htmlFor="name">Name</Label>
                    <Input
                      id="name"
                      placeholder="Jane Doe"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      disabled={loading}
                      autoComplete="name"
                      required
                      className="auth-input h-11 rounded-lg bg-background/70 dark:bg-white/[0.03]"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <MailIcon
                      className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      disabled={loading}
                      autoComplete="email"
                      required
                      className="auth-input h-11 rounded-lg bg-background/70 pl-10 pr-3 focus-visible:border-violet-500 focus-visible:ring-violet-500/30 dark:bg-white/[0.03]"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="password">Password</Label>
                    {mode === "sign-in" && config.data?.forgotPasswordEnabled ? (
                      <Link
                        to="/forgot-password"
                        className="rounded-sm text-xs font-medium text-violet-600 transition-colors hover:text-violet-500 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300 dark:hover:text-violet-200"
                      >
                        Forgot password?
                      </Link>
                    ) : null}
                  </div>
                  <div className="relative">
                    <LockKeyholeIcon
                      className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      disabled={loading}
                      autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                      required
                      className="auth-input h-11 rounded-lg bg-background/70 pl-10 pr-12 focus-visible:border-violet-500 focus-visible:ring-violet-500/30 dark:bg-white/[0.03]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                    >
                      {showPassword ? (
                        <EyeOffIcon className="size-4" aria-hidden="true" />
                      ) : (
                        <EyeIcon className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {TURNSTILE_SITE_KEY ? (
                  <div className="w-full [&>div]:mx-auto">
                    <TurnstileWidget
                      siteKey={TURNSTILE_SITE_KEY}
                      onToken={setTurnstileToken}
                      onExpire={() => setTurnstileToken("")}
                      resetKey={turnstileResetKey}
                    />
                  </div>
                ) : null}

                {error && (
                  <div
                    id="auth-error"
                    role="alert"
                    aria-live="polite"
                    aria-atomic="true"
                    className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition-all hover:bg-violet-500 hover:shadow-violet-600/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Spinner className="text-white" />
                      {mode === "sign-in" ? "Signing in…" : "Creating account…"}
                    </>
                  ) : mode === "sign-in" ? (
                    "Sign in"
                  ) : (
                    "Create account"
                  )}
                </button>
              </form>

              {mode === "sign-in" && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => void handleSsoSignIn()}
                    disabled={ssoLoading || googleLoading || loading}
                    className="inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:hover:text-violet-300"
                  >
                    {ssoLoading && <Spinner className="size-3.5" />}
                    Sign in with SSO
                  </button>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="mt-6 space-y-3 text-center">
            <p className="text-sm text-muted-foreground">
              {mode === "sign-in" ? "New to Formly? " : "Already have an account? "}
              <button
                type="button"
                onClick={() => switchMode(mode === "sign-in" ? "sign-up" : "sign-in")}
                className="rounded-sm font-medium text-violet-600 transition-colors hover:text-violet-500 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300 dark:hover:text-violet-200"
              >
                {mode === "sign-in" ? "Create an account" : "Sign in"}
              </button>
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground/80">
              By continuing you agree to the Terms and Privacy Policy.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="size-4">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
  );
}
