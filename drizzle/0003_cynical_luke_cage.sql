CREATE TABLE "experiment_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"experiment_id" uuid NOT NULL,
	"instrument_id" text NOT NULL,
	"split_config_json" jsonb NOT NULL,
	"cost_model_json" jsonb NOT NULL,
	"metrics_json" jsonb NOT NULL,
	"label" text DEFAULT 'EXPERIMENTAL AND NOT VALIDATED' NOT NULL,
	"warnings_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"executed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "research_experiments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"hypothesis" text NOT NULL,
	"dataset_id" text NOT NULL,
	"dataset_version" text NOT NULL,
	"rule_version" text NOT NULL,
	"code_version" text NOT NULL,
	"feature_group" text NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "experiment_runs" ADD CONSTRAINT "experiment_runs_experiment_id_research_experiments_id_fk" FOREIGN KEY ("experiment_id") REFERENCES "public"."research_experiments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "research_experiments" ADD CONSTRAINT "research_experiments_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "experiment_runs_exp_idx" ON "experiment_runs" USING btree ("experiment_id");--> statement-breakpoint
CREATE INDEX "research_exp_creator_idx" ON "research_experiments" USING btree ("created_by_user_id");