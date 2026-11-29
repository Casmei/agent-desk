CREATE TABLE "llm_provider_keys" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"api_key_encrypted" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "llm_provider_keys_provider_key" ON "llm_provider_keys" USING btree ("provider");