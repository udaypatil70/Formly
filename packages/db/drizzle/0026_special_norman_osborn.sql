ALTER TYPE "public"."plan_payment_status" ADD VALUE 'refunded';--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "timezone" varchar(64) DEFAULT 'UTC' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "language" varchar(16) DEFAULT 'en' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "notification_preferences" jsonb DEFAULT '{"newResponse":true,"weeklySummary":true,"productUpdates":false}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "plan_payments" ADD COLUMN "period_start" timestamp;--> statement-breakpoint
ALTER TABLE "plan_payments" ADD COLUMN "period_end" timestamp;