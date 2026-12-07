CREATE TABLE IF NOT EXISTS "design_template_packs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "slug" text NOT NULL,
  "name" text NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "category" text DEFAULT 'custom' NOT NULL,
  "payload" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "design_template_packs_user_slug_uq"
  ON "design_template_packs" USING btree ("user_id", "slug");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "design_template_packs_user_created_idx"
  ON "design_template_packs" USING btree ("user_id", "created_at");
