import assert from "node:assert/strict";
import test from "node:test";
import { TRPCError } from "@trpc/server";

import { profileRouter } from "./route";
import { notificationPatchInputSchema, notificationPatchSchema } from "./notification-schema";

test("notification updates accept partial boolean preferences", () => {
  assert.deepEqual(notificationPatchSchema.parse({ weeklySummary: false }), {
    weeklySummary: false,
  });
});

test("notification updates reject empty and non-boolean patches", () => {
  assert.equal(notificationPatchInputSchema.safeParse({}).success, true);
  assert.equal(notificationPatchSchema.safeParse({}).success, false);
  assert.equal(notificationPatchInputSchema.safeParse({ newResponse: "yes" }).success, false);
});

test("notification endpoints reject unauthenticated callers before accessing user data", async () => {
  const caller = profileRouter.createCaller({
    session: null,
    user: null,
    ip: null,
    visitorId: null,
    headers: new Headers(),
  });

  await assert.rejects(caller.getNotifications(undefined), (error: unknown) => {
    return error instanceof TRPCError && error.code === "UNAUTHORIZED";
  });
});
