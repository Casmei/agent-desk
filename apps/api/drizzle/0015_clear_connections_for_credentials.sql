-- ADR 0026: the connections, their history and the OpenRouter key are not migrated to credentials; the owner registers them again.
TRUNCATE TABLE "channel_connections", "llm_provider_keys" CASCADE;
