CREATE TYPE "public"."design_page_status" AS ENUM('planned', 'drafted', 'revising', 'approved');--> statement-breakpoint
CREATE TYPE "public"."design_project_status" AS ENUM('planning', 'plan_ready', 'building', 'done');--> statement-breakpoint
CREATE TABLE "design_comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"page_id" uuid NOT NULL,
	"vk_id" text NOT NULL,
	"tag" text NOT NULL,
	"text_snippet" text DEFAULT '' NOT NULL,
	"rect" jsonb DEFAULT '{"x":0,"y":0,"width":0,"height":0}'::jsonb NOT NULL,
	"from_version" integer DEFAULT 1 NOT NULL,
	"text" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"resolution_note" text,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "design_foundations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"platform" text DEFAULT 'both' NOT NULL,
	"tokens" jsonb NOT NULL,
	"rules_md" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "design_foundations_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "design_page_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"page_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"html" text NOT NULL,
	"summary" text NOT NULL,
	"lint" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "design_pages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"key" text NOT NULL,
	"title" text NOT NULL,
	"purpose" text NOT NULL,
	"route" text NOT NULL,
	"feature_keys" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"sections" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"states" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"notes" text,
	"position" integer DEFAULT 0 NOT NULL,
	"status" "design_page_status" DEFAULT 'planned' NOT NULL,
	"html" text,
	"version" integer DEFAULT 0 NOT NULL,
	"lint" jsonb,
	"claimed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "design_projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"foundation_slug" text NOT NULL,
	"tokens_override" jsonb,
	"status" "design_project_status" DEFAULT 'planning' NOT NULL,
	"plan_approved_at" timestamp with time zone,
	"design_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "design_projects_project_id_unique" UNIQUE("project_id")
);
--> statement-breakpoint
ALTER TABLE "api_tokens" ADD COLUMN "scopes" text[] DEFAULT ARRAY['vibekit']::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "api_tokens" ADD COLUMN "last_used_by_scope" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "design_page_key" text;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "design_version" integer;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "design_stale" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "design_comments" ADD CONSTRAINT "design_comments_page_id_design_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."design_pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "design_page_versions" ADD CONSTRAINT "design_page_versions_page_id_design_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."design_pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "design_pages" ADD CONSTRAINT "design_pages_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "design_projects" ADD CONSTRAINT "design_projects_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "design_projects" ADD CONSTRAINT "design_projects_foundation_slug_design_foundations_slug_fk" FOREIGN KEY ("foundation_slug") REFERENCES "public"."design_foundations"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "design_comments_page_status_idx" ON "design_comments" USING btree ("page_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "design_page_versions_page_ver_uq" ON "design_page_versions" USING btree ("page_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "design_pages_project_key_uq" ON "design_pages" USING btree ("project_id","key");--> statement-breakpoint
CREATE INDEX "design_pages_project_status_idx" ON "design_pages" USING btree ("project_id","status");