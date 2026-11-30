CREATE TABLE "event_subscriptions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"business_id" uuid NOT NULL,
	"event_type" text NOT NULL,
	"action" text NOT NULL,
	"url" text NOT NULL,
	"credential_id" uuid,
	"enabled" boolean NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "event_subscriptions" ADD CONSTRAINT "event_subscriptions_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_subscriptions" ADD CONSTRAINT "event_subscriptions_credential_business_fk" FOREIGN KEY ("credential_id","business_id") REFERENCES "public"."credentials"("id","business_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "event_subscriptions_business_id_event_type_idx" ON "event_subscriptions" USING btree ("business_id","event_type");--> statement-breakpoint
CREATE INDEX "event_subscriptions_credential_id_idx" ON "event_subscriptions" USING btree ("credential_id");