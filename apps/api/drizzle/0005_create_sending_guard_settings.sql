CREATE TABLE "sending_guard_settings" (
	"id" uuid PRIMARY KEY NOT NULL,
	"channel_connection_id" uuid NOT NULL,
	"automatic_sending_paused" boolean NOT NULL,
	"daily_limit" integer NOT NULL,
	"time_zone" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sending_guard_settings" ADD CONSTRAINT "sending_guard_settings_channel_connection_id_channel_connections_id_fk" FOREIGN KEY ("channel_connection_id") REFERENCES "public"."channel_connections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "sending_guard_settings_channel_connection_id_key" ON "sending_guard_settings" USING btree ("channel_connection_id");