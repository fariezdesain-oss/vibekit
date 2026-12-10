CREATE INDEX "api_tokens_project_id_idx" ON "api_tokens" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "features_parent_id_idx" ON "features" USING btree ("parent_id");--> statement-breakpoint
CREATE INDEX "oauth_auth_codes_user_id_idx" ON "oauth_auth_codes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "oauth_tokens_client_id_idx" ON "oauth_tokens" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "oauth_tokens_revoked_at_idx" ON "oauth_tokens" USING btree ("revoked_at");--> statement-breakpoint
CREATE INDEX "oauth_tokens_refresh_expires_idx" ON "oauth_tokens" USING btree ("refresh_expires_at");