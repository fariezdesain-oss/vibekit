ALTER TABLE "features" ADD COLUMN IF NOT EXISTS "constraints" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "features" ADD COLUMN IF NOT EXISTS "non_goals" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "out_of_scope" jsonb DEFAULT '[]'::jsonb NOT NULL;
