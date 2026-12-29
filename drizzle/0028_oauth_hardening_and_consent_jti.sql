CREATE TABLE "oauth_consent_jtis" (
	"jti" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "oauth_consent_jtis_expires_idx" ON "oauth_consent_jtis" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "oauth_clients_reg_created_idx" ON "oauth_clients" USING btree ("registration_type","created_at");