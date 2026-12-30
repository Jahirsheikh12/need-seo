CREATE TABLE "projects" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"url" text NOT NULL,
	"weekly" boolean NOT NULL,
	"next_check_at" timestamp (3) with time zone NOT NULL,
	"job_id" text,
	"ai_answers" json,
	"created_at" timestamp (3) with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_audits" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"score" integer NOT NULL,
	"completed_at" timestamp (3) with time zone NOT NULL,
	"report" json NOT NULL
);
--> statement-breakpoint
ALTER TABLE "scans" ADD COLUMN "url" text;--> statement-breakpoint
ALTER TABLE "scans" ADD COLUMN "score" integer;--> statement-breakpoint
ALTER TABLE "usage_counters" ADD COLUMN "site_audits" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "brand_name" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "brand_color" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "brand_logo_type" text;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_audits" ADD CONSTRAINT "site_audits_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "projects_user_url_idx" ON "projects" USING btree ("user_id","url");--> statement-breakpoint
CREATE INDEX "projects_due_idx" ON "projects" USING btree ("next_check_at") WHERE "projects"."weekly";--> statement-breakpoint
CREATE INDEX "site_audits_project_idx" ON "site_audits" USING btree ("project_id","completed_at");--> statement-breakpoint
CREATE INDEX "scans_page_idx" ON "scans" USING btree ("user_id","url","completed_at");--> statement-breakpoint
-- Gives saved audits a history. Postgres can't read inside a report that contains \u0000, so those stay out,
-- and so do failed audits and addresses too long for an index.
UPDATE "scans" SET "url" = "report"->>'normalizedUrl', "score" = round(("report"->>'overallScore')::numeric)::integer
WHERE CASE WHEN strpos("report"::text, '\u0000') = 0 THEN "report"->>'status' <> 'FAILED' AND length("report"->>'normalizedUrl') <= 2000 ELSE false END;
