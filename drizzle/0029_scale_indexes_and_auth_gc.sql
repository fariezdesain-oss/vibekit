CREATE INDEX IF NOT EXISTS "design_comments_page_status_created_idx" ON "design_comments" USING btree ("page_id","status","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "oauth_tokens_access_expires_idx" ON "oauth_tokens" USING btree ("access_expires_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tasks_project_design_page_idx" ON "tasks" USING btree ("project_id","design_page_key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tasks_project_feature_idx" ON "tasks" USING btree ("project_id","feature_key");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sessions_expires_at_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "verifications_expires_at_idx" ON "verifications" USING btree ("expires_at");