import { z } from "zod";
import { db, eq } from "@repo/db";
import { DEFAULT_NOTIFICATION_PREFERENCES, usersTable } from "@repo/db/schema";
import { TRPCError } from "@trpc/server";

import { router, protectedProcedure } from "../../trpc";
import { enforceRateLimit, rateLimitKey } from "../../utils/rate-limit";
import {
  notificationPatchInputSchema,
  notificationPatchSchema,
  notificationPreferencesSchema,
} from "./notification-schema";

const TAGS = ["Profile"];

export const profileRouter = router({
  getNotifications: protectedProcedure
    .meta({
      openapi: { method: "GET", path: "/profile/notifications", tags: TAGS },
    })
    .input(z.undefined())
    .output(notificationPreferencesSchema)
    .query(async ({ ctx }) => {
      const [user] = await db
        .select({ preferences: usersTable.notificationPreferences })
        .from(usersTable)
        .where(eq(usersTable.id, ctx.user.id))
        .limit(1)
        .execute();
      if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      return user.preferences ?? DEFAULT_NOTIFICATION_PREFERENCES;
    }),

  updateNotifications: protectedProcedure
    .meta({
      openapi: { method: "PATCH", path: "/profile/notifications", tags: TAGS },
    })
    .input(notificationPatchInputSchema)
    .output(notificationPreferencesSchema)
    .mutation(async ({ ctx, input }) => {
      const validatedPatch = notificationPatchSchema.safeParse(input);
      if (!validatedPatch.success) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "At least one notification preference is required.",
        });
      }
      await enforceRateLimit(rateLimitKey("profile-notifications", ctx.user.id), {
        limit: 30,
        windowMs: 60_000,
      });
      const [user] = await db
        .select({ preferences: usersTable.notificationPreferences })
        .from(usersTable)
        .where(eq(usersTable.id, ctx.user.id))
        .limit(1)
        .execute();
      if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });

      const preferences = { ...user.preferences, ...validatedPatch.data };
      const [updated] = await db
        .update(usersTable)
        .set({ notificationPreferences: preferences })
        .where(eq(usersTable.id, ctx.user.id))
        .returning({ preferences: usersTable.notificationPreferences })
        .execute();
      if (!updated) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
      return updated.preferences;
    }),
});
