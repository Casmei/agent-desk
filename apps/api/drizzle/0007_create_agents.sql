CREATE TABLE "agents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"model" text NOT NULL,
	"instructions" text NOT NULL,
	"history_message_count" integer NOT NULL,
	"max_iterations" integer NOT NULL,
	"max_interruptions" integer NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
