CREATE TYPE "public"."billing_currency" AS ENUM('INR', 'USD');--> statement-breakpoint
CREATE TYPE "public"."billing_cycle" AS ENUM('monthly', 'yearly');--> statement-breakpoint
CREATE TYPE "public"."plan_status" AS ENUM('active', 'expired');--> statement-breakpoint
CREATE TYPE "public"."plan_payment_status" AS ENUM('created', 'paid', 'failed');--> statement-breakpoint
CREATE TABLE "plan_prices" (
	"plan_id" "user_plan" NOT NULL,
	"currency" "billing_currency" NOT NULL,
	"monthly_amount" integer NOT NULL,
	"yearly_total_amount" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "plan_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"plan_id" "user_plan" NOT NULL,
	"cycle" "billing_cycle" NOT NULL,
	"amount" integer NOT NULL,
	"currency" "billing_currency" NOT NULL,
	"razorpay_order_id" varchar(255) NOT NULL,
	"razorpay_payment_id" varchar(255),
	"status" "plan_payment_status" DEFAULT 'created' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"paid_at" timestamp,
	CONSTRAINT "plan_payments_razorpay_order_id_unique" UNIQUE("razorpay_order_id")
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "billing_currency" "billing_currency";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "billing_cycle" "billing_cycle";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "plan_status" "plan_status" DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "plan_started_at" timestamp;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "plan_expires_at" timestamp;--> statement-breakpoint
ALTER TABLE "plan_prices" ADD CONSTRAINT "plan_prices_plan_id_plans_key_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_payments" ADD CONSTRAINT "plan_payments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "plan_prices_plan_id_currency_unique" ON "plan_prices" USING btree ("plan_id","currency");--> statement-breakpoint
CREATE UNIQUE INDEX "plan_payments_razorpay_payment_id_unique" ON "plan_payments" USING btree ("razorpay_payment_id");--> statement-breakpoint
CREATE INDEX "plan_payments_user_id_created_at_idx" ON "plan_payments" USING btree ("user_id","created_at");--> statement-breakpoint
INSERT INTO "plan_prices" ("plan_id", "currency", "monthly_amount", "yearly_total_amount") VALUES
  ('pro', 'INR', 49900, 479000),
  ('pro', 'USD', 900, 8600),
  ('enterprise', 'INR', 199900, 1919000),
  ('enterprise', 'USD', 2900, 27800)
ON CONFLICT ("plan_id", "currency") DO UPDATE SET
  "monthly_amount" = EXCLUDED."monthly_amount",
  "yearly_total_amount" = EXCLUDED."yearly_total_amount";