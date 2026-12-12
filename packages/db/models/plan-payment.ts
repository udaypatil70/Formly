import {
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { billingCurrencyEnum, billingCycleEnum, userPlanEnum, usersTable } from "./user";

export const planPaymentStatusEnum = pgEnum("plan_payment_status", [
  "created",
  "paid",
  "failed",
  "refunded",
]);

export const planPaymentsTable = pgTable(
  "plan_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    planId: userPlanEnum("plan_id").notNull(),
    cycle: billingCycleEnum("cycle").notNull(),
    amount: integer("amount").notNull(),
    currency: billingCurrencyEnum("currency").notNull(),
    razorpayOrderId: varchar("razorpay_order_id", { length: 255 }).unique(),
    razorpaySubscriptionId: varchar("razorpay_subscription_id", { length: 64 }),
    razorpayPaymentId: varchar("razorpay_payment_id", { length: 255 }),
    status: planPaymentStatusEnum("status").default("created").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    paidAt: timestamp("paid_at"),
    periodStart: timestamp("period_start"),
    periodEnd: timestamp("period_end"),
  },
  (table) => [
    uniqueIndex("plan_payments_razorpay_payment_id_unique").on(table.razorpayPaymentId),
    index("plan_payments_user_id_created_at_idx").on(table.userId, table.createdAt),
  ],
);

export type SelectPlanPayment = typeof planPaymentsTable.$inferSelect;
export type InsertPlanPayment = typeof planPaymentsTable.$inferInsert;
