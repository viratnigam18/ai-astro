CREATE TABLE "indicator_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"instrument_id" text NOT NULL,
	"provider" text NOT NULL,
	"data_status" text NOT NULL,
	"parameters_json" jsonb NOT NULL,
	"values_json" jsonb NOT NULL,
	"data_timestamp" timestamp with time zone NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "market_instruments" (
	"id" text PRIMARY KEY NOT NULL,
	"symbol" text NOT NULL,
	"name" text NOT NULL,
	"exchange" text NOT NULL,
	"sector" text NOT NULL,
	"currency" text DEFAULT 'INR' NOT NULL,
	"is_synthetic" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_instruments_symbol_unique" UNIQUE("symbol")
);
--> statement-breakpoint
ALTER TABLE "indicator_snapshots" ADD CONSTRAINT "indicator_snapshots_instrument_id_market_instruments_id_fk" FOREIGN KEY ("instrument_id") REFERENCES "public"."market_instruments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "indicator_snapshots_inst_idx" ON "indicator_snapshots" USING btree ("instrument_id");--> statement-breakpoint
CREATE INDEX "market_instruments_symbol_idx" ON "market_instruments" USING btree ("symbol");