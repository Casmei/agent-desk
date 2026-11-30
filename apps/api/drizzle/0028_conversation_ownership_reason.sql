ALTER TABLE "conversation_owners" ADD COLUMN "reason" text;--> statement-breakpoint
-- Existing ownerships get their reason from the order: the first one started the
-- conversation, a human after an agent took over, an agent after a human was released.
UPDATE "conversation_owners" AS "owner"
SET "reason" = CASE
  WHEN "ordered"."previous_owner_type" IS NULL THEN 'conversation_started'
  WHEN "owner"."owner_type" = 'human' THEN 'human_takeover'
  ELSE 'release'
END
FROM (
  SELECT "id", lag("owner_type") OVER (
    PARTITION BY "conversation_id" ORDER BY "started_at", "id"
  ) AS "previous_owner_type"
  FROM "conversation_owners"
) AS "ordered"
WHERE "ordered"."id" = "owner"."id";--> statement-breakpoint
ALTER TABLE "conversation_owners" ALTER COLUMN "reason" SET NOT NULL;
