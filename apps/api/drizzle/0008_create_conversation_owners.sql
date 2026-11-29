CREATE TABLE "conversation_owners" (
	"id" uuid PRIMARY KEY NOT NULL,
	"conversation_id" uuid NOT NULL,
	"owner_type" text NOT NULL,
	"agent_id" uuid,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "conversation_owners_owner_type_agent_id_check" CHECK (("conversation_owners"."owner_type" = 'agent') = ("conversation_owners"."agent_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "takes_new_conversations" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "conversation_owners" ADD CONSTRAINT "conversation_owners_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation_owners" ADD CONSTRAINT "conversation_owners_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."agents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conversation_owners_conversation_id_key" ON "conversation_owners" USING btree ("conversation_id") WHERE "conversation_owners"."ended_at" is null;--> statement-breakpoint
CREATE INDEX "conversation_owners_conversation_id_idx" ON "conversation_owners" USING btree ("conversation_id");--> statement-breakpoint
CREATE INDEX "conversation_owners_agent_id_idx" ON "conversation_owners" USING btree ("agent_id");