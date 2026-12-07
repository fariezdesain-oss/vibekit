CREATE TABLE "design_media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"filename" text NOT NULL,
	"alt_text" text DEFAULT '' NOT NULL,
	"mime_type" text NOT NULL,
	"width" integer DEFAULT 800 NOT NULL,
	"height" integer DEFAULT 600 NOT NULL,
	"size_bytes" integer NOT NULL,
	"data_base64" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "design_media_assets" ADD CONSTRAINT "design_media_assets_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "design_media_assets_project_slug_uq" ON "design_media_assets" USING btree ("project_id","slug");
--> statement-breakpoint
CREATE INDEX "design_media_assets_project_created_idx" ON "design_media_assets" USING btree ("project_id","created_at");
