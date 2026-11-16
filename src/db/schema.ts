import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export * from "./auth-schema";

export interface TemplateStack {
  frontend?: string;
  backend?: string;
  database?: string;
  deployment?: string;
  items: string[];
}

export const templates = pgTable("templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  stack: jsonb("stack").$type<TemplateStack>().notNull(),
  repoUrl: text("repo_url").notNull(),
  isFree: boolean("is_free").notNull().default(true),
  version: text("version").notNull().default("0.1.0"),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

