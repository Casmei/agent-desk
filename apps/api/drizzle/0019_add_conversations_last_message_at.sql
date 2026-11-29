CREATE EXTENSION IF NOT EXISTS "unaccent";--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "last_message_at" timestamp with time zone;--> statement-breakpoint
UPDATE "conversations" SET "last_message_at" = coalesce(
	(SELECT max("sent_at") FROM "messages" WHERE "messages"."conversation_id" = "conversations"."id"),
	"conversations"."created_at"
);--> statement-breakpoint
ALTER TABLE "conversations" ALTER COLUMN "last_message_at" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "conversations_last_message_at_id_idx" ON "conversations" USING btree ("last_message_at" DESC NULLS LAST,"id" DESC NULLS LAST);
