import {
  pgTable,
  pgEnum,
  uuid,
  varchar,
  timestamp,
  boolean,
  jsonb,
  text,
} from "drizzle-orm/pg-core";

export const userPlanEnum = pgEnum("user_plan", ["free", "pro", "enterprise"]);

export const userRoleEnum = pgEnum("user_role", ["user", "admin"]);

export const billingCurrencyEnum = pgEnum("billing_currency", ["INR", "USD"]);
export const billingCycleEnum = pgEnum("billing_cycle", ["monthly", "yearly"]);
export const planStatusEnum = pgEnum("plan_status", ["active", "expired"]);

export type NotificationPreferences = {
  newResponse: boolean;
  weeklySummary: boolean;
  productUpdates: boolean;
};

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  newResponse: true,
  weeklySummary: true,
  productUpdates: false,
};

export const usersTable = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),

  name: varchar("name", { length: 80 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  emailVerified: boolean("email_verified").default(false),
  image: text("image"),

  plan: userPlanEnum("plan").default("free").notNull(),
  billingCurrency: billingCurrencyEnum("billing_currency"),
  billingCycle: billingCycleEnum("billing_cycle"),
  planStatus: planStatusEnum("plan_status").default("active").notNull(),
  planStartedAt: timestamp("plan_started_at"),
  planExpiresAt: timestamp("plan_expires_at"),
  /**
   * Persisted so admin grants survive a redeploy and show up in the audit
   * trail. `ADMIN_EMAILS` still acts as a bootstrap: see `utils/admin.ts`.
   */
  role: userRoleEnum("role").default("user").notNull(),
  /** Set while an operator has blocked the account; null means active. */
  suspendedAt: timestamp("suspended_at"),
  subscriptionId: varchar("subscription_id", { length: 64 }),
  subscriptionStatus: varchar("subscription_status", { length: 32 }),
  planUpdatedAt: timestamp("plan_updated_at"),
  /** Last time the subscription was reconciled against Razorpay. */
  subscriptionSyncedAt: timestamp("subscription_synced_at"),

  company: varchar("company", { length: 120 }),
  jobTitle: varchar("job_title", { length: 120 }),
  timezone: varchar("timezone", { length: 64 }).default("UTC").notNull(),
  language: varchar("language", { length: 16 }).default("en").notNull(),
  notificationPreferences: jsonb("notification_preferences")
    .$type<NotificationPreferences>()
    .default(DEFAULT_NOTIFICATION_PREFERENCES)
    .notNull(),

  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").$onUpdate(() => new Date()),
});

export type SelectUser = typeof usersTable.$inferSelect;
export type InsertUser = typeof usersTable.$inferInsert;

/** Effective plan shared by API and auth entitlement checks. */
export function getEffectiveUserPlan(
  user: Pick<SelectUser, "plan" | "planStatus" | "planExpiresAt">,
  now: Date = new Date(),
): SelectUser["plan"] {
  if (user.planStatus === "expired") return "free";
  if (user.planExpiresAt && user.planExpiresAt.getTime() <= now.getTime()) {
    return "free";
  }
  return user.plan;
}
