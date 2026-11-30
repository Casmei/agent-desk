ALTER TABLE "agent_runs" DROP CONSTRAINT "agent_runs_conversation_id_conversations_id_fk";
--> statement-breakpoint
ALTER TABLE "agent_runs" DROP CONSTRAINT "agent_runs_agent_id_agents_id_fk";
--> statement-breakpoint
ALTER TABLE "agent_skills" DROP CONSTRAINT "agent_skills_agent_id_agents_id_fk";
--> statement-breakpoint
ALTER TABLE "agent_skills" DROP CONSTRAINT "agent_skills_skill_id_skills_id_fk";
--> statement-breakpoint
ALTER TABLE "agent_tools" DROP CONSTRAINT "agent_tools_agent_id_agents_id_fk";
--> statement-breakpoint
ALTER TABLE "agent_tools" DROP CONSTRAINT "agent_tools_tool_id_tools_id_fk";
--> statement-breakpoint
ALTER TABLE "agents" DROP CONSTRAINT "agents_credential_id_credentials_id_fk";
--> statement-breakpoint
ALTER TABLE "channel_connections" DROP CONSTRAINT "channel_connections_credential_id_credentials_id_fk";
--> statement-breakpoint
ALTER TABLE "contacts" DROP CONSTRAINT "contacts_channel_connection_id_channel_connections_id_fk";
--> statement-breakpoint
ALTER TABLE "conversation_owners" DROP CONSTRAINT "conversation_owners_conversation_id_conversations_id_fk";
--> statement-breakpoint
ALTER TABLE "conversation_owners" DROP CONSTRAINT "conversation_owners_agent_id_agents_id_fk";
--> statement-breakpoint
ALTER TABLE "conversations" DROP CONSTRAINT "conversations_channel_connection_id_channel_connections_id_fk";
--> statement-breakpoint
ALTER TABLE "conversations" DROP CONSTRAINT "conversations_contact_id_contacts_id_fk";
--> statement-breakpoint
ALTER TABLE "messages" DROP CONSTRAINT "messages_channel_connection_id_channel_connections_id_fk";
--> statement-breakpoint
ALTER TABLE "messages" DROP CONSTRAINT "messages_conversation_id_conversations_id_fk";
--> statement-breakpoint
ALTER TABLE "sending_guard_settings" DROP CONSTRAINT "sending_guard_settings_channel_connection_id_channel_connections_id_fk";
--> statement-breakpoint
ALTER TABLE "tool_calls" DROP CONSTRAINT "tool_calls_agent_run_id_agent_runs_id_fk";
--> statement-breakpoint
ALTER TABLE "tools" DROP CONSTRAINT "tools_credential_id_credentials_id_fk";
--> statement-breakpoint
DROP INDEX "skills_name_key";--> statement-breakpoint
DROP INDEX "conversations_last_message_at_id_idx";--> statement-breakpoint
DROP INDEX "tools_name_key";--> statement-breakpoint
ALTER TABLE "agent_runs" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_skills" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_tools" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "skills" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "channel_connections" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "conversation_owners" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "credentials" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "sending_guard_settings" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "tool_calls" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "tools" ADD COLUMN "business_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_skills" ADD CONSTRAINT "agent_skills_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_tools" ADD CONSTRAINT "agent_tools_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents" ADD CONSTRAINT "agents_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skills" ADD CONSTRAINT "skills_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "channel_connections" ADD CONSTRAINT "channel_connections_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation_owners" ADD CONSTRAINT "conversation_owners_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credentials" ADD CONSTRAINT "credentials_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sending_guard_settings" ADD CONSTRAINT "sending_guard_settings_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tool_calls" ADD CONSTRAINT "tool_calls_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tools" ADD CONSTRAINT "tools_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agent_runs_business_id_idx" ON "agent_runs" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "agent_skills_business_id_idx" ON "agent_skills" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "agent_tools_business_id_idx" ON "agent_tools" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "agents_business_id_idx" ON "agents" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "skills_business_id_idx" ON "skills" USING btree ("business_id");--> statement-breakpoint
CREATE UNIQUE INDEX "skills_business_id_name_key" ON "skills" USING btree ("business_id","name");--> statement-breakpoint
CREATE INDEX "channel_connections_business_id_idx" ON "channel_connections" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "contacts_business_id_idx" ON "contacts" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "conversation_owners_business_id_idx" ON "conversation_owners" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "conversations_business_id_last_message_at_id_idx" ON "conversations" USING btree ("business_id","last_message_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "messages_business_id_idx" ON "messages" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "credentials_business_id_idx" ON "credentials" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "sending_guard_settings_business_id_idx" ON "sending_guard_settings" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "tool_calls_business_id_idx" ON "tool_calls" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "tools_business_id_idx" ON "tools" USING btree ("business_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tools_business_id_name_key" ON "tools" USING btree ("business_id","name");--> statement-breakpoint
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_id_business_id_unique" UNIQUE("id","business_id");--> statement-breakpoint
ALTER TABLE "agents" ADD CONSTRAINT "agents_id_business_id_unique" UNIQUE("id","business_id");--> statement-breakpoint
ALTER TABLE "skills" ADD CONSTRAINT "skills_id_business_id_unique" UNIQUE("id","business_id");--> statement-breakpoint
ALTER TABLE "channel_connections" ADD CONSTRAINT "channel_connections_id_business_id_unique" UNIQUE("id","business_id");--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_id_business_id_unique" UNIQUE("id","business_id");--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_id_business_id_unique" UNIQUE("id","business_id");--> statement-breakpoint
ALTER TABLE "credentials" ADD CONSTRAINT "credentials_id_business_id_unique" UNIQUE("id","business_id");--> statement-breakpoint
ALTER TABLE "tools" ADD CONSTRAINT "tools_id_business_id_unique" UNIQUE("id","business_id");