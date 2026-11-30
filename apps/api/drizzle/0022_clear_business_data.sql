-- ADR 0028: the data registered before businesses existed is not moved to one; each business registers its own again.
TRUNCATE TABLE "credentials", "channel_connections", "sending_guard_settings", "contacts", "conversations", "conversation_owners", "messages", "agents", "skills", "agent_skills", "agent_runs", "tools", "agent_tools", "tool_calls" CASCADE;
