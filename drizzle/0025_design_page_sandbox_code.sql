ALTER TABLE "design_pages" ADD COLUMN IF NOT EXISTS "sandbox_code" text;
--> statement-breakpoint
ALTER TABLE "design_page_versions" ADD COLUMN IF NOT EXISTS "sandbox_code" text;
