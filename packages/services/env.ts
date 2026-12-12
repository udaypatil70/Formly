import { z } from "zod";

import {
  isValidCookieDomain,
  isValidOriginList,
  normalizeCookieDomain,
  parseOrigins,
  resolveAllowedOrigins,
} from "./origins";

const originList = z
  .string()
  .trim()
  .min(1)
  .default("http://localhost:3000")
  .refine(isValidOriginList, {
    message: "FRONTEND_URL must be a comma-separated list of http(s) origins",
  });

/** Env flags are strings; avoid `z.coerce.boolean()`, where "false" is truthy. */
const booleanFlag = (defaultValue: boolean) =>
  z
    .enum(["true", "false"])
    .default(defaultValue ? "true" : "false")
    .transform((value) => value === "true");

/** Placeholders that must never reach production. */
const WEAK_SECRETS = new Set([
  "your-secret-here-change-in-production",
  "changeme",
  "secret",
  "please-change-me",
]);

const authSecret = z
  .string()
  .min(32, "BETTER_AUTH_SECRET must be at least 32 characters")
  .refine((value) => !WEAK_SECRETS.has(value.trim().toLowerCase()), {
    message: "BETTER_AUTH_SECRET is still the example placeholder — generate a real one",
  });

const envSchema = z.object({
  BETTER_AUTH_SECRET: authSecret,
  BETTER_AUTH_URL: z.string().url().default("http://localhost:8000"),
  FRONTEND_URL: originList,
  CORS_EXTRA_ORIGINS: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined)
    .refine((value) => value === undefined || isValidOriginList(value), {
      message: "CORS_EXTRA_ORIGINS must be a comma-separated list of http(s) origins",
    }),
  AUTH_COOKIE_DOMAIN: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined)
    .refine((value) => value === undefined || isValidCookieDomain(value), {
      message: "AUTH_COOKIE_DOMAIN must be a valid domain such as .example.com",
    }),
  AUTH_COOKIE_SAME_SITE: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.enum(["lax", "strict", "none"]).default("lax"),
  ),
  ADMIN_EMAILS: z
    .string()
    .optional()
    .describe("Comma-separated emails that get admin panel access"),
  GOOGLE_OAUTH_CLIENT_ID: z.string().optional(),
  GOOGLE_OAUTH_CLIENT_SECRET: z.string().optional(),
  TURNSTILE_SECRET_KEY: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  /** Show and enable the forgot-password flow when SMTP is configured. */
  FORGOT_PASSWORD_ENABLED: booleanFlag(true),
  /** Block sign-in until the user clicks the emailed verification link. */
  REQUIRE_EMAIL_VERIFICATION: booleanFlag(false),
  NODE_ENV: z.enum(["development", "production", "prod"]).default("development"),
  /**
   * Set to the proxy header carrying the real client IP (e.g.
   * "x-forwarded-for") when running behind a load balancer. Left unset, the
   * forwarded header is ignored so it cannot be spoofed to dodge rate limits.
   */
  TRUST_PROXY: z.string().optional(),
  /**
   * Hostname owners should CNAME their custom domain to. Optional: when unset
   * only the TXT challenge route is offered.
   */
  DOMAIN_VERIFICATION_DNS_TARGET: z.string().optional(),
  /** Subdomain prefix the TXT challenge is published under. */
  DOMAIN_VERIFICATION_TXT_PREFIX: z.string().default("_formly"),
  /**
   * Key used to sign upload download URLs. Optional: when unset the auth secret
   * is used, so deployments only need this if they sign uploads separately.
   */
  UPLOAD_SIGNING_SECRET: z.string().optional(),
});

function createEnv(env: NodeJS.ProcessEnv) {
  const safeParseResult = envSchema.safeParse(env);
  if (!safeParseResult.success) {
    const details = safeParseResult.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration - ${details}`);
  }

  const data = safeParseResult.data;
  const production = data.NODE_ENV === "production" || data.NODE_ENV === "prod";
  if (production && !env.FRONTEND_URL?.trim()) {
    throw new Error("Invalid environment configuration - FRONTEND_URL is required in production");
  }

  return {
    ...data,
    FRONTEND_URL: data.FRONTEND_URL.trim(),
    AUTH_COOKIE_DOMAIN: data.AUTH_COOKIE_DOMAIN
      ? normalizeCookieDomain(data.AUTH_COOKIE_DOMAIN)
      : undefined,
    allowedOrigins: resolveAllowedOrigins(data.FRONTEND_URL, data.CORS_EXTRA_ORIGINS),
  };
}

export const env = createEnv(process.env);

export { parseOrigins };
