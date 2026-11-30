ALTER TABLE "event_subscriptions" DROP CONSTRAINT "event_subscriptions_credential_business_fk";
--> statement-breakpoint
DROP INDEX "event_subscriptions_credential_id_idx";--> statement-breakpoint
ALTER TABLE "event_subscriptions" DROP COLUMN "url";--> statement-breakpoint
ALTER TABLE "event_subscriptions" DROP COLUMN "credential_id";