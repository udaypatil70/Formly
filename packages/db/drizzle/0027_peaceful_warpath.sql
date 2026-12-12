ALTER TABLE "plan_payments" ALTER COLUMN "razorpay_order_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "plan_payments" ADD COLUMN "razorpay_subscription_id" varchar(64);