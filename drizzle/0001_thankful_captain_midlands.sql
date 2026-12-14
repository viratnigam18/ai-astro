CREATE TABLE "astrology_calculations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"birth_profile_id" uuid NOT NULL,
	"engine_name" text NOT NULL,
	"engine_version" text NOT NULL,
	"settings_json" jsonb NOT NULL,
	"input_snapshot_hash" text NOT NULL,
	"output_json" jsonb NOT NULL,
	"warnings_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"calculated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "muhurta_rule_sets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version" text NOT NULL,
	"name" text NOT NULL,
	"rationale" text NOT NULL,
	"rules_json" jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "muhurta_rule_sets_version_unique" UNIQUE("version")
);
--> statement-breakpoint
ALTER TABLE "astrology_calculations" ADD CONSTRAINT "astrology_calculations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "astrology_calculations" ADD CONSTRAINT "astrology_calculations_birth_profile_id_birth_profiles_id_fk" FOREIGN KEY ("birth_profile_id") REFERENCES "public"."birth_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "astrology_calc_user_idx" ON "astrology_calculations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "astrology_calc_hash_idx" ON "astrology_calculations" USING btree ("input_snapshot_hash");