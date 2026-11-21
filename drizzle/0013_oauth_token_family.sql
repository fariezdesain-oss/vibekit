ALTER TABLE "oauth_tokens" ADD COLUMN IF NOT EXISTS "family_id" uuid DEFAULT gen_random_uuid() NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "oauth_tokens_family_idx" ON "oauth_tokens" ("family_id");

