import assert from "node:assert/strict";
import test from "node:test";

import { getEffectiveUserPlan } from "@repo/db/schema";
import { inferBillingCurrency } from "./billing-currency";
import { getPlanExpiryDate } from "./plan-expiry";
import { isRazorpayInternationalPaymentsError } from "./razorpay";

test("infers billing currency from edge country headers", () => {
  assert.equal(inferBillingCurrency(new Headers({ "cf-ipcountry": "IN" })), "INR");
  assert.equal(inferBillingCurrency(new Headers({ "x-vercel-ip-country": "US" })), "USD");
});

test("defaults unknown or absent country headers to INR", () => {
  assert.equal(inferBillingCurrency(new Headers({ "cf-ipcountry": "XX" })), "INR");
  assert.equal(inferBillingCurrency(new Headers()), "INR");
});

test("adds a calendar month and clamps end-of-month dates", () => {
  assert.equal(
    getPlanExpiryDate(new Date("2026-01-31T12:00:00.000Z"), "monthly").toISOString(),
    "2026-02-28T12:00:00.000Z",
  );
});

test("adds a calendar year and clamps leap-day dates", () => {
  assert.equal(
    getPlanExpiryDate(new Date("2024-02-29T12:00:00.000Z"), "yearly").toISOString(),
    "2025-02-28T12:00:00.000Z",
  );
});

test("treats an expired paid plan as Free in the shared plan helper", () => {
  assert.equal(
    getEffectiveUserPlan(
      {
        plan: "enterprise",
        planStatus: "active",
        planExpiresAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      new Date("2026-01-01T00:00:00.000Z"),
    ),
    "free",
  );
});

test("identifies Razorpay accounts that reject USD international checkout", () => {
  const unsupported = Object.assign(
    new Error("International payments are not enabled"),
    { status: 400 },
  );
  const networkFailure = Object.assign(new Error("Request timed out"), {
    status: 500,
  });
  assert.equal(isRazorpayInternationalPaymentsError(unsupported), true);
  assert.equal(isRazorpayInternationalPaymentsError(networkFailure), false);
});
