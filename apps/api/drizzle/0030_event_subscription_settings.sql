ALTER TABLE "event_subscriptions" ALTER COLUMN "url" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "event_subscriptions" ADD COLUMN "settings" jsonb;--> statement-breakpoint
ALTER TABLE "event_subscriptions" ADD COLUMN "system" boolean NOT NULL DEFAULT false;--> statement-breakpoint
-- The webhook subscriptions created before keep their URL and credential, now in the settings.
UPDATE "event_subscriptions"
SET "settings" = jsonb_build_object(
  'action', 'webhook',
  'url', "url",
  'credentialId', "credential_id"
);--> statement-breakpoint
ALTER TABLE "event_subscriptions" ALTER COLUMN "settings" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "event_subscriptions" ALTER COLUMN "system" DROP DEFAULT;--> statement-breakpoint
CREATE UNIQUE INDEX "event_subscriptions_business_id_system_key" ON "event_subscriptions" USING btree ("business_id") WHERE "event_subscriptions"."system";--> statement-breakpoint
-- Every business that already exists gets its handoff notice (REQ-EV-05), on and without an address.
-- The text is HANDOFF_NOTICE_TEMPLATE of event-subscription.entity.ts.
INSERT INTO "event_subscriptions" ("id", "business_id", "event_type", "action", "settings", "system", "enabled", "created_at", "updated_at")
SELECT
  uuidv7(),
  "id",
  'ConversationHandedOff',
  'send_channel_message',
  jsonb_build_object(
    'action', 'send_channel_message',
    'address', null,
    'textTemplate', E'Uma conversa precisa de você.\nCliente: {{contact.name}} {{contact.phone}}\nResumo: {{data.summary}}'
  ),
  true,
  true,
  now(),
  now()
FROM "businesses";
