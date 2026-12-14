CREATE TABLE "ai_explanations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"prompt_version" text NOT NULL,
	"model_id" text NOT NULL,
	"provider_name" text NOT NULL,
	"input_type" text NOT NULL,
	"input_ref_ids_json" jsonb NOT NULL,
	"structured_output_json" jsonb,
	"validation_passed" boolean NOT NULL,
	"rejection_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_explanations" ADD CONSTRAINT "ai_explanations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_explanations_user_idx" ON "ai_explanations" USING btree ("user_id");