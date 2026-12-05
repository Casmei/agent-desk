CREATE INDEX "agent_runs_business_id_started_at_idx" ON "agent_runs" USING btree ("business_id","started_at");--> statement-breakpoint
CREATE INDEX "messages_business_id_sent_at_idx" ON "messages" USING btree ("business_id","sent_at");--> statement-breakpoint
CREATE INDEX "usages_business_id_created_at_idx" ON "usages" USING btree ("business_id","created_at");