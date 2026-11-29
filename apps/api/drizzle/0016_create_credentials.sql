CREATE TABLE "credentials" (
	"id" uuid PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"name" text NOT NULL,
	"settings" jsonb NOT NULL,
	"secrets_encrypted" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "llm_provider_keys" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "llm_provider_keys" CASCADE;--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "credential_id" uuid;--> statement-breakpoint
ALTER TABLE "channel_connections" ADD COLUMN "credential_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "agents" ADD CONSTRAINT "agents_credential_id_credentials_id_fk" FOREIGN KEY ("credential_id") REFERENCES "public"."credentials"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "channel_connections" ADD CONSTRAINT "channel_connections_credential_id_credentials_id_fk" FOREIGN KEY ("credential_id") REFERENCES "public"."credentials"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agents_credential_id_idx" ON "agents" USING btree ("credential_id");--> statement-breakpoint
CREATE INDEX "channel_connections_credential_id_idx" ON "channel_connections" USING btree ("credential_id");--> statement-breakpoint
ALTER TABLE "channel_connections" DROP COLUMN "connector_secrets_encrypted";