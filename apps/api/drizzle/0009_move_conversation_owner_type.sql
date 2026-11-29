-- Every conversation existing before M3.2 was started by a human (there was no agent yet).
INSERT INTO "conversation_owners" ("id", "conversation_id", "owner_type", "agent_id", "started_at", "ended_at", "created_at", "updated_at")
SELECT uuidv7(), "id", "owner_type", NULL, "created_at", NULL, now(), now()
FROM "conversations";
