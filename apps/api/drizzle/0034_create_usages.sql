CREATE TABLE "usages" (
	"id" uuid PRIMARY KEY NOT NULL,
	"business_id" uuid NOT NULL,
	"agent_run_id" uuid NOT NULL,
	"conversation_id" uuid NOT NULL,
	"agent_id" uuid NOT NULL,
	"model" text NOT NULL,
	"prompt_tokens" integer NOT NULL,
	"completion_tokens" integer NOT NULL,
	"cost_micro_usd" bigint NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "usages" ADD CONSTRAINT "usages_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usages" ADD CONSTRAINT "usages_agent_run_business_fk" FOREIGN KEY ("agent_run_id","business_id") REFERENCES "public"."agent_runs"("id","business_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usages" ADD CONSTRAINT "usages_conversation_business_fk" FOREIGN KEY ("conversation_id","business_id") REFERENCES "public"."conversations"("id","business_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usages" ADD CONSTRAINT "usages_agent_business_fk" FOREIGN KEY ("agent_id","business_id") REFERENCES "public"."agents"("id","business_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "usages_business_id_idx" ON "usages" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "usages_agent_run_id_idx" ON "usages" USING btree ("agent_run_id");--> statement-breakpoint
CREATE INDEX "usages_conversation_id_idx" ON "usages" USING btree ("conversation_id");--> statement-breakpoint
CREATE INDEX "usages_agent_id_created_at_idx" ON "usages" USING btree ("agent_id","created_at");