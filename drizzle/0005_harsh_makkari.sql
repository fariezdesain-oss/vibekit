CREATE TYPE "public"."content_actor" AS ENUM('agent', 'user');--> statement-breakpoint
CREATE TABLE "prd_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"section" text NOT NULL,
	"content" text NOT NULL,
	"version" integer NOT NULL,
	"created_by" "content_actor" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prd_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"section" text NOT NULL,
	"content" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_by" "content_actor" DEFAULT 'agent' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "prd_revisions" ADD CONSTRAINT "prd_revisions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prd_sections" ADD CONSTRAINT "prd_sections_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "prd_revisions_project_section_idx" ON "prd_revisions" USING btree ("project_id","section");--> statement-breakpoint
CREATE UNIQUE INDEX "prd_sections_project_section_uq" ON "prd_sections" USING btree ("project_id","section");