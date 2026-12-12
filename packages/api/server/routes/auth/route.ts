import { createHash, randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { APIError } from "better-auth/api";
import { and, count, db, desc, eq } from "@repo/db";
import {
  accountsTable,
  answersTable,
  formsTable,
  planPaymentsTable,
  responsesTable,
  sessionsTable,
  usersTable,
} from "@repo/db/schema";
import { auth, authFeatures } from "@repo/services/auth";
import { env, parseOrigins } from "@repo/services/env";

import { z, zodUndefinedModel } from "../../schema";
import { publicProcedure, protectedProcedure, router } from "../../trpc";
import { getUserRole } from "../../utils/admin";
import { rateLimit } from "../../utils/rate-limit";
import { cancelRazorpaySubscription, razorpayConfigured } from "../../utils/razorpay";
import { getUserPlanKey } from "../../utils/plans";
import { isEndedStatus } from "../../utils/subscriptions";

const TAGS = ["Authentication"];

const frontendUrl = parseOrigins(env.FRONTEND_URL)[0] ?? "http://localhost:3000";

const hashKey = (value: string) =>
  createHash("sha256").update(`formly-auth:${value}`).digest("hex");

async function assertNotLimited(key: string, limit: number, message: string): Promise<void> {
  const result = await rateLimit(key, { limit, windowMs: 15 * 60_000 });
  if (result.limited) {
    throw new TRPCError({ code: "TOO_MANY_REQUESTS", message });
  }
}

export const authRouter = router({
  /** Feature flags that let the client hide flows the server cannot serve. */
  getConfig: publicProcedure
    .meta({ openapi: { method: "GET", path: "/auth/config", tags: TAGS } })
    .input(zodUndefinedModel)
    .output(
      z.object({
        emailVerificationEnabled: z.boolean(),
        forgotPasswordEnabled: z.boolean(),
        requireEmailVerification: z.boolean(),
      }),
    )
    .query(() => authFeatures),

  getSsoConfiguration: protectedProcedure
    .input(zodUndefinedModel)
    .output(
      z.object({
        providerId: z.string().nullable(),
        domain: z.string().nullable(),
        domainVerified: z.boolean(),
        serviceProviderMetadataUrl: z.string().nullable(),
      }),
    )
    .query(async ({ ctx }) => {
      if (ctx.user.plan !== "enterprise") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "SAML single sign-on is available on the Enterprise plan",
        });
      }
      const result = await auth.api.listSSOProviders({ headers: ctx.headers });
      const provider = result.providers[0];
      return {
        providerId: provider?.providerId ?? null,
        domain: provider?.domain ?? null,
        domainVerified: provider?.domainVerified ?? false,
        serviceProviderMetadataUrl: provider
          ? `${env.BETTER_AUTH_URL.replace(/\/+$/, "")}/auth/sso/saml2/sp/metadata?providerId=${encodeURIComponent(provider.providerId)}`
          : null,
      };
    }),

  createSamlProvider: protectedProcedure
    .input(
      z.object({
        domain: z
          .string()
          .trim()
          .toLowerCase()
          .min(3)
          .max(253)
          .regex(/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/),
        idpEntityId: z.string().trim().min(1).max(2048),
        entryPoint: z.string().url().max(2048),
        certificate: z.string().trim().min(100).max(20_000),
      }),
    )
    .output(
      z.object({
        providerId: z.string(),
        domain: z.string(),
        domainVerificationToken: z.string(),
        verificationRecord: z.string(),
        serviceProviderMetadataUrl: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.user.plan !== "enterprise") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "SAML single sign-on is available on the Enterprise plan",
        });
      }
      const existing = await auth.api.listSSOProviders({
        headers: ctx.headers,
      });
      if (existing.providers.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "An SSO provider is already configured for this account",
        });
      }

      const providerId = `f-${ctx.user.id.slice(0, 8)}-${randomBytes(8).toString("hex")}`;
      const issuer = `${env.BETTER_AUTH_URL.replace(/\/+$/, "")}/sso/providers/${providerId}`;
      const created = await auth.api.registerSSOProvider({
        headers: ctx.headers,
        body: {
          providerId,
          issuer,
          domain: input.domain,
          samlConfig: {
            issuer,
            entryPoint: input.entryPoint,
            cert: input.certificate,
            idpMetadata: { entityID: input.idpEntityId },
            wantAssertionsSigned: true,
          },
        },
      });
      if (!created.domainVerificationToken) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "The SSO domain verification token was not created",
        });
      }
      return {
        providerId: created.providerId,
        domain: created.domain,
        domainVerificationToken: created.domainVerificationToken,
        verificationRecord: `_better-auth-token-${created.providerId}`,
        serviceProviderMetadataUrl: `${env.BETTER_AUTH_URL.replace(/\/+$/, "")}/auth/sso/saml2/sp/metadata?providerId=${encodeURIComponent(created.providerId)}`,
      };
    }),

  requestSsoDomainVerification: protectedProcedure
    .input(zodUndefinedModel)
    .output(
      z.object({
        domain: z.string(),
        providerId: z.string(),
        token: z.string(),
        record: z.string(),
      }),
    )
    .mutation(async ({ ctx }) => {
      if (ctx.user.plan !== "enterprise") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "SAML single sign-on is available on the Enterprise plan",
        });
      }
      const result = await auth.api.listSSOProviders({ headers: ctx.headers });
      const provider = result.providers[0];
      if (!provider) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "No SSO provider is configured",
        });
      }
      const verification = await auth.api.requestDomainVerification({
        headers: ctx.headers,
        body: { providerId: provider.providerId },
      });
      return {
        domain: provider.domain,
        providerId: provider.providerId,
        token: verification.domainVerificationToken,
        record: `_better-auth-token-${provider.providerId}`,
      };
    }),

  verifySsoDomain: protectedProcedure
    .input(zodUndefinedModel)
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ ctx }) => {
      if (ctx.user.plan !== "enterprise") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "SAML single sign-on is available on the Enterprise plan",
        });
      }
      const result = await auth.api.listSSOProviders({ headers: ctx.headers });
      const provider = result.providers[0];
      if (!provider) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "No SSO provider is configured",
        });
      }
      await auth.api.verifyDomain({
        headers: ctx.headers,
        body: { providerId: provider.providerId },
      });
      return { success: true };
    }),

  deleteSsoProvider: protectedProcedure
    .input(zodUndefinedModel)
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ ctx }) => {
      if (ctx.user.plan !== "enterprise") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "SAML single sign-on is available on the Enterprise plan",
        });
      }
      const result = await auth.api.listSSOProviders({ headers: ctx.headers });
      const provider = result.providers[0];
      if (provider) {
        await auth.api.deleteSSOProvider({
          headers: ctx.headers,
          body: { providerId: provider.providerId },
        });
      }
      return { success: true };
    }),

  getSession: publicProcedure
    .meta({ openapi: { method: "GET", path: "/auth/session", tags: TAGS } })
    .input(zodUndefinedModel)
    .output(
      z.object({
        user: z
          .object({
            id: z.string(),
            name: z.string(),
            email: z.string(),
            emailVerified: z.boolean(),
            image: z.string().nullable().optional(),
            role: z.enum(["admin", "user"]),
            plan: z.enum(["free", "pro", "enterprise"]).default("free"),
            subscriptionStatus: z.string().nullable().optional(),
            company: z.string().nullable().optional(),
            jobTitle: z.string().nullable().optional(),
            timezone: z.string().optional(),
            language: z.string().optional(),
          })
          .nullable(),
        session: z
          .object({
            id: z.string(),
            expiresAt: z.string(),
          })
          .nullable(),
      }),
    )
    .query(async ({ ctx }) => {
      const session = ctx.session?.session ?? null;
      const user = ctx.user;
      return {
        user: user
          ? {
              id: user.id,
              name: user.name,
              email: user.email,
              emailVerified: user.emailVerified,
              image: user.image ?? null,
              role: getUserRole(user),
              plan: await getUserPlanKey(user.id),
              subscriptionStatus: user.subscriptionStatus ?? null,
              company: user.company ?? null,
              jobTitle: user.jobTitle ?? null,
              timezone: user.timezone ?? "UTC",
              language: user.language ?? "en",
            }
          : null,
        session: session
          ? {
              id: session.id,
              expiresAt: session.expiresAt.toISOString(),
            }
          : null,
      };
    }),

  signOut: protectedProcedure
    .meta({ openapi: { method: "POST", path: "/auth/sign-out", tags: TAGS } })
    .input(zodUndefinedModel)
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ ctx }) => {
      await auth.api.signOut({
        headers: ctx.headers,
      });
      return { success: true };
    }),

  /** Re-send the verification link to the signed-in user's email. */
  sendVerificationEmail: protectedProcedure
    .meta({
      openapi: {
        method: "POST",
        path: "/auth/verification-email",
        tags: TAGS,
      },
    })
    .input(zodUndefinedModel)
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ ctx }) => {
      if (!authFeatures.emailVerificationEnabled) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Email verification is not available on this server.",
        });
      }

      if (ctx.user.emailVerified) {
        return { success: true };
      }

      const verificationLimit = await rateLimit(`auth:verify:${ctx.user.id}`, {
        limit: 3,
        windowMs: 60 * 60_000,
      });
      if (verificationLimit.limited) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many verification emails, please try again later.",
        });
      }

      try {
        await auth.api.sendVerificationEmail({
          body: {
            email: ctx.user.email,
            callbackURL: `${frontendUrl}/login?verified=1`,
          },
          headers: ctx.headers,
        });
      } catch (error) {
        if (error instanceof APIError) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              error.body?.message ?? "Couldn't send the verification email. Please try again.",
          });
        }
        throw error;
      }

      return { success: true };
    }),

  /**
   * Starts the password reset flow. The response is intentionally the same
   * whether or not the email belongs to an account.
   */
  requestPasswordReset: publicProcedure
    .meta({
      openapi: {
        method: "POST",
        path: "/auth/forgot-password",
        tags: TAGS,
      },
    })
    .input(
      z.object({
        email: z.string().trim().email().max(255),
      }),
    )
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      if (!authFeatures.forgotPasswordEnabled) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Password reset is not available on this server.",
        });
      }

      const email = input.email.toLowerCase();
      await assertNotLimited(
        `auth:forgot:ip:${hashKey(ctx.ip ?? "unknown")}`,
        10,
        "Too many password reset requests, please try again later.",
      );
      await assertNotLimited(
        `auth:forgot:email:${hashKey(email)}`,
        5,
        "Too many password reset requests, please try again later.",
      );

      try {
        await auth.api.requestPasswordReset({
          body: {
            email,
            redirectTo: `${frontendUrl}/reset-password`,
          },
          headers: ctx.headers,
        });
      } catch (error) {
        if (error instanceof APIError) {
          throw new TRPCError({
            code: "SERVICE_UNAVAILABLE",
            message: "Password reset is temporarily unavailable. Please try again.",
          });
        }
        throw error;
      }

      return { success: true };
    }),

  /** Completes the password reset using the token from the emailed link. */
  resetPassword: publicProcedure
    .meta({
      openapi: {
        method: "POST",
        path: "/auth/reset-password",
        tags: TAGS,
      },
    })
    .input(
      z.object({
        token: z.string().min(1).max(512),
        newPassword: z.string().min(8).max(128),
      }),
    )
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      if (!authFeatures.forgotPasswordEnabled) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Password reset is not available on this server.",
        });
      }

      await assertNotLimited(
        `auth:reset:ip:${hashKey(ctx.ip ?? "unknown")}`,
        10,
        "Too many reset attempts, please try again later.",
      );
      await assertNotLimited(
        `auth:reset:token:${hashKey(input.token)}`,
        10,
        "Too many reset attempts, please try again later.",
      );

      try {
        await auth.api.resetPassword({
          body: {
            token: input.token,
            newPassword: input.newPassword,
          },
          headers: ctx.headers,
        });
      } catch (error) {
        if (error instanceof APIError) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              error.body?.message ??
              "This reset link is invalid or has expired. Please request a new one.",
          });
        }
        throw error;
      }

      return { success: true };
    }),

  /** Active sessions for the current user, without exposing session tokens. */
  listSessions: protectedProcedure
    .meta({ openapi: { method: "GET", path: "/auth/sessions", tags: TAGS } })
    .input(zodUndefinedModel)
    .output(
      z.array(
        z.object({
          id: z.string(),
          createdAt: z.string(),
          updatedAt: z.string(),
          expiresAt: z.string(),
          ipAddress: z.string().nullable(),
          userAgent: z.string().nullable(),
          current: z.boolean(),
        }),
      ),
    )
    .query(async ({ ctx }) => {
      const rows = await db
        .select({
          id: sessionsTable.id,
          createdAt: sessionsTable.createdAt,
          updatedAt: sessionsTable.updatedAt,
          expiresAt: sessionsTable.expiresAt,
          ipAddress: sessionsTable.ipAddress,
          userAgent: sessionsTable.userAgent,
        })
        .from(sessionsTable)
        .where(eq(sessionsTable.userId, ctx.user.id))
        .orderBy(desc(sessionsTable.updatedAt))
        .execute();

      const now = Date.now();
      const currentId = ctx.session?.session?.id;

      return rows
        .filter((row) => row.expiresAt.getTime() > now)
        .map((row) => ({
          id: row.id,
          createdAt: (row.createdAt ?? row.expiresAt).toISOString(),
          updatedAt: (row.updatedAt ?? row.createdAt ?? row.expiresAt).toISOString(),
          expiresAt: row.expiresAt.toISOString(),
          ipAddress: row.ipAddress ?? null,
          userAgent: row.userAgent ?? null,
          current: row.id === currentId,
        }));
    }),

  getSignInMethods: protectedProcedure
    .input(zodUndefinedModel)
    .output(z.object({ hasPassword: z.boolean(), providers: z.array(z.string()) }))
    .query(async ({ ctx }) => {
      const rows = await db
        .select({ providerId: accountsTable.providerId })
        .from(accountsTable)
        .where(eq(accountsTable.userId, ctx.user.id))
        .execute();
      return {
        hasPassword: rows.some((row) => row.providerId === "credential"),
        providers: [
          ...new Set(
            rows.filter((row) => row.providerId !== "credential").map((row) => row.providerId),
          ),
        ],
      };
    }),

  changePassword: protectedProcedure
    .meta({ openapi: { method: "POST", path: "/auth/change-password", tags: TAGS } })
    .input(
      z.object({
        currentPassword: z.string().min(1).max(128),
        newPassword: z
          .string()
          .min(12)
          .max(128)
          .regex(/[a-z]/, "Include a lowercase letter")
          .regex(/[A-Z]/, "Include an uppercase letter")
          .regex(/[0-9]/, "Include a number")
          .refine((value) => !/\s/.test(value), "Password cannot contain spaces"),
      }),
    )
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await assertNotLimited(
        `auth:password-change:${ctx.user.id}`,
        5,
        "Too many password change attempts. Try again later.",
      );
      const [credential] = await db
        .select({ id: accountsTable.id })
        .from(accountsTable)
        .where(
          and(eq(accountsTable.userId, ctx.user.id), eq(accountsTable.providerId, "credential")),
        )
        .limit(1)
        .execute();
      if (!credential) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "This account does not use password sign-in.",
        });
      }

      try {
        await auth.api.changePassword({
          body: {
            currentPassword: input.currentPassword,
            newPassword: input.newPassword,
            revokeOtherSessions: true,
          },
          headers: ctx.headers,
        });
      } catch (error) {
        if (error instanceof APIError) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Current password is incorrect or the new password was rejected.",
          });
        }
        throw error;
      }
      return { success: true };
    }),

  deleteSummary: protectedProcedure
    .input(zodUndefinedModel)
    .output(z.object({ forms: z.number().int(), responses: z.number().int() }))
    .query(async ({ ctx }) => {
      const [formCount, responseCount] = await Promise.all([
        db
          .select({ total: count() })
          .from(formsTable)
          .where(eq(formsTable.ownerId, ctx.user.id))
          .execute(),
        db
          .select({ total: count() })
          .from(responsesTable)
          .innerJoin(formsTable, eq(formsTable.id, responsesTable.formId))
          .where(eq(formsTable.ownerId, ctx.user.id))
          .execute(),
      ]);
      return {
        forms: Number(formCount[0]?.total ?? 0),
        responses: Number(responseCount[0]?.total ?? 0),
      };
    }),

  exportMyData: protectedProcedure
    .meta({ openapi: { method: "GET", path: "/profile/export", tags: TAGS } })
    .input(zodUndefinedModel)
    .output(z.object({ filename: z.string(), json: z.string() }))
    .query(async ({ ctx }) => {
      await assertNotLimited(
        `auth:export:${ctx.user.id}`,
        3,
        "Too many export requests. Please try again later.",
      );
      const [user, forms, payments] = await Promise.all([
        db
          .select({
            name: usersTable.name,
            email: usersTable.email,
            emailVerified: usersTable.emailVerified,
            image: usersTable.image,
            company: usersTable.company,
            jobTitle: usersTable.jobTitle,
            timezone: usersTable.timezone,
            language: usersTable.language,
            notificationPreferences: usersTable.notificationPreferences,
            createdAt: usersTable.createdAt,
          })
          .from(usersTable)
          .where(eq(usersTable.id, ctx.user.id))
          .limit(1)
          .execute(),
        db
          .select({
            id: formsTable.id,
            title: formsTable.title,
            description: formsTable.description,
            slug: formsTable.slug,
            status: formsTable.status,
            visibility: formsTable.visibility,
            archived: formsTable.archived,
            createdAt: formsTable.createdAt,
            updatedAt: formsTable.updatedAt,
          })
          .from(formsTable)
          .where(eq(formsTable.ownerId, ctx.user.id))
          .execute(),
        db
          .select({
            plan: planPaymentsTable.planId,
            cycle: planPaymentsTable.cycle,
            amount: planPaymentsTable.amount,
            currency: planPaymentsTable.currency,
            status: planPaymentsTable.status,
            paymentId: planPaymentsTable.razorpayPaymentId,
            createdAt: planPaymentsTable.createdAt,
            paidAt: planPaymentsTable.paidAt,
            periodStart: planPaymentsTable.periodStart,
            periodEnd: planPaymentsTable.periodEnd,
          })
          .from(planPaymentsTable)
          .where(eq(planPaymentsTable.userId, ctx.user.id))
          .execute(),
      ]);
      if (!user[0]) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      const responses =
        forms.length === 0
          ? []
          : await db
              .select({
                id: responsesTable.id,
                formId: responsesTable.formId,
                submittedAt: responsesTable.submittedAt,
                device: responsesTable.device,
                browser: responsesTable.browser,
              })
              .from(responsesTable)
              .innerJoin(formsTable, eq(formsTable.id, responsesTable.formId))
              .where(eq(formsTable.ownerId, ctx.user.id))
              .execute();
      const answers =
        responses.length === 0
          ? []
          : await db
              .select({
                responseId: answersTable.responseId,
                fieldId: answersTable.fieldId,
                value: answersTable.value,
              })
              .from(answersTable)
              .innerJoin(responsesTable, eq(responsesTable.id, answersTable.responseId))
              .innerJoin(formsTable, eq(formsTable.id, responsesTable.formId))
              .where(eq(formsTable.ownerId, ctx.user.id))
              .execute();
      return {
        filename: "formly-account-export.json",
        json: JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            profile: user[0],
            forms,
            responses: responses.map((response) => ({
              ...response,
              answers: answers.filter((answer) => answer.responseId === response.id),
            })),
            payments,
          },
          null,
          2,
        ),
      };
    }),

  /** Revoke one of the current user's sessions by id. */
  revokeSession: protectedProcedure
    .meta({
      openapi: {
        method: "POST",
        path: "/auth/sessions/{sessionId}/revoke",
        tags: TAGS,
      },
    })
    .input(z.object({ sessionId: z.string().min(1).max(255) }))
    .output(z.object({ success: z.boolean(), signedOut: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const [target] = await db
        .select({ token: sessionsTable.token })
        .from(sessionsTable)
        .where(and(eq(sessionsTable.id, input.sessionId), eq(sessionsTable.userId, ctx.user.id)))
        .limit(1)
        .execute();

      if (!target) {
        return { success: true, signedOut: false };
      }
      if (input.sessionId === ctx.session?.session?.id) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The current session cannot be revoked here.",
        });
      }

      await auth.api.revokeSession({
        body: { token: target.token },
        headers: ctx.headers,
      });

      return {
        success: true,
        signedOut: input.sessionId === ctx.session?.session?.id,
      };
    }),

  /** Sign out every session except the one making this request. */
  revokeOtherSessions: protectedProcedure
    .meta({
      openapi: {
        method: "POST",
        path: "/auth/sessions/revoke-others",
        tags: TAGS,
      },
    })
    .input(zodUndefinedModel)
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ ctx }) => {
      await auth.api.revokeOtherSessions({ headers: ctx.headers });
      return { success: true };
    }),

  deleteSession: protectedProcedure
    .meta({
      openapi: { method: "DELETE", path: "/sessions/{sessionId}", tags: TAGS },
    })
    .input(z.object({ sessionId: z.string().min(1).max(255) }))
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      if (input.sessionId === ctx.session?.session?.id) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The current session cannot be revoked here.",
        });
      }
      const [target] = await db
        .select({ token: sessionsTable.token })
        .from(sessionsTable)
        .where(and(eq(sessionsTable.id, input.sessionId), eq(sessionsTable.userId, ctx.user.id)))
        .limit(1)
        .execute();
      if (target) {
        await auth.api.revokeSession({ body: { token: target.token }, headers: ctx.headers });
      }
      return { success: true };
    }),

  deleteOtherSessions: protectedProcedure
    .meta({
      openapi: { method: "DELETE", path: "/sessions/others", tags: TAGS },
    })
    .input(zodUndefinedModel)
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ ctx }) => {
      await auth.api.revokeOtherSessions({ headers: ctx.headers });
      return { success: true };
    }),

  /**
   * Permanently delete the signed-in user's account. Active paid
   * subscriptions are cancelled first so deleting an account cannot leave a
   * live charge behind.
   */
  deleteAccount: protectedProcedure
    .meta({
      openapi: {
        method: "POST",
        path: "/auth/delete-account",
        tags: TAGS,
      },
    })
    .input(
      z.object({
        password: z.string().min(1).max(128).optional(),
        confirmation: z.string().trim().min(1).max(255),
      }),
    )
    .output(z.object({ success: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      await assertNotLimited(
        `auth:delete:${ctx.user.id}`,
        5,
        "Too many delete attempts, please try again later.",
      );

      if (
        input.confirmation !== "DELETE" &&
        input.confirmation.trim().toLowerCase() !== ctx.user.email.toLowerCase()
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Type DELETE or your account email to confirm.",
        });
      }

      const [credential] = await db
        .select({ id: accountsTable.id })
        .from(accountsTable)
        .where(
          and(eq(accountsTable.userId, ctx.user.id), eq(accountsTable.providerId, "credential")),
        )
        .limit(1)
        .execute();

      if (credential && !input.password) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Enter your password to delete your account.",
        });
      }

      // Verify the password before touching the subscription: a wrong password
      // must not cancel billing for an account that is going to survive.
      if (credential) {
        try {
          await auth.api.verifyPassword({
            body: { password: input.password! },
            headers: ctx.headers,
          });
        } catch (error) {
          if (error instanceof APIError) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Incorrect password. Your account was not deleted.",
            });
          }
          throw error;
        }
      }

      if (ctx.user.subscriptionId && !isEndedStatus(ctx.user.subscriptionStatus)) {
        if (!razorpayConfigured()) {
          throw new TRPCError({
            code: "SERVICE_UNAVAILABLE",
            message:
              "Your active subscription could not be cancelled. Please try again or contact support.",
          });
        }
        try {
          await cancelRazorpaySubscription(ctx.user.subscriptionId);
        } catch {
          throw new TRPCError({
            code: "SERVICE_UNAVAILABLE",
            message:
              "We couldn't cancel your subscription. Please try again before deleting your account.",
          });
        }
      }

      try {
        await auth.api.deleteUser({
          body: credential ? { password: input.password } : {},
          headers: ctx.headers,
        });
      } catch (error) {
        if (error instanceof APIError) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              error.body?.message ??
              "Couldn't delete your account. Please sign in again and retry.",
          });
        }
        throw error;
      }

      return { success: true };
    }),
});
