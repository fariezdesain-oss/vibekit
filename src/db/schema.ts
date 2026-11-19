import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

import type {
  StorageMode,
  TargetPlatform,
  TemplateStorageSupport,
} from "@/core/templates";
import type { DesignTokens } from "@/design/foundations/catalog";
import type {
  DesignCommentStatus,
  DesignPageState,
  DesignPlatform,
  DesignTokensOverride,
} from "@/lib/schemas/design";
export * from "./auth-schema";
import { users } from "./auth-schema";

export const projectStageEnum = pgEnum("project_stage", [
  "idea",
  "questions",
  "structure",
  "prd",
  "tasks",
  "implementation",
  "done",
]);

export const questionTypeEnum = pgEnum("question_type", [
  "text",
  "single_select",
  "multi_select",
]);

export const featurePriorityEnum = pgEnum("feature_priority", [
  "high",
  "medium",
  "low",
]);

export const contentActorEnum = pgEnum("content_actor", ["agent", "user"]);

export const taskStatusEnum = pgEnum("task_status", [
  "todo",
  "in_progress",
  "done",
  "failed",
]);

export const designProjectStatusEnum = pgEnum("design_project_status", [
  "planning",
  "plan_ready",
  "building",
  "done",
]);

export const designPageStatusEnum = pgEnum("design_page_status", [
  "planned",
  "drafted",
  "revising",
  "approved",
]);

export interface TemplateStack {
  frontend?: string;
  backend?: string;
  database?: string;
  deployment?: string;
  platforms?: TargetPlatform[];
  storage?: TemplateStorageSupport;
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

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    idea: text("idea").notNull(),
    language: text("language").notNull().default("id"),
    stage: projectStageEnum("stage").notNull().default("idea"),
    platforms: jsonb("platforms")
      .$type<TargetPlatform[]>()
      .notNull()
      .default([]),
    storageMode: text("storage_mode").$type<StorageMode>(),
    templateSlug: text("template_slug"),
    summary: text("summary"),
    answersSubmittedAt: timestamp("answers_submitted_at", {
      withTimezone: true,
    }),
    structureApprovedAt: timestamp("structure_approved_at", {
      withTimezone: true,
    }),
    prdApprovedAt: timestamp("prd_approved_at", {
      withTimezone: true,
    }),
    executionApprovedAt: timestamp("execution_approved_at", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("projects_user_updated_idx").on(table.userId, table.updatedAt)],
);

export const apiTokens = pgTable(
  "api_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    prefix: text("prefix").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    projectId: uuid("project_id").references(() => projects.id, {
      onDelete: "cascade",
    }),
    scopes: text("scopes")
      .array()
      .notNull()
      .default(sql`ARRAY['vibekit']::text[]`),
    lastUsedByScope: jsonb("last_used_by_scope")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("api_tokens_user_id_idx").on(table.userId)],
);

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    position: integer("position").notNull(),
    text: text("text").notNull(),
    type: questionTypeEnum("type").notNull(),
    options: jsonb("options").$type<string[] | null>(),
    allowOther: boolean("allow_other").notNull().default(true),
    maxSelect: integer("max_select"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("questions_project_key_uq").on(table.projectId, table.key),
  ],
);

export const answers = pgTable("answers", {
  id: uuid("id").defaultRandom().primaryKey(),
  questionId: uuid("question_id")
    .notNull()
    .unique()
    .references(() => questions.id, { onDelete: "cascade" }),
  value: jsonb("value").$type<string | string[] | null>(),
  skipped: boolean("skipped").notNull().default(false),
  answeredAt: timestamp("answered_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const events = pgTable(
  "events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("events_project_id_idx").on(table.projectId, table.id)],
);

export const features = pgTable(
  "features",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => features.id, {
      onDelete: "cascade",
    }),
    key: text("key").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    phase: integer("phase").notNull(),
    priority: featurePriorityEnum("priority").notNull().default("medium"),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("features_project_key_uq").on(table.projectId, table.key),
    index("features_project_parent_idx").on(table.projectId, table.parentId),
  ],
);

export const prdSections = pgTable(
  "prd_sections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    section: text("section").notNull(),
    content: text("content").notNull(),
    version: integer("version").notNull().default(1),
    updatedBy: contentActorEnum("updated_by").notNull().default("agent"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("prd_sections_project_section_uq").on(
      table.projectId,
      table.section,
    ),
  ],
);

export const prdRevisions = pgTable(
  "prd_revisions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    section: text("section").notNull(),
    content: text("content").notNull(),
    version: integer("version").notNull(),
    createdBy: contentActorEnum("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("prd_revisions_project_section_idx").on(
      table.projectId,
      table.section,
    ),
  ],
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    featureKey: text("feature_key").notNull(),
    subFeatureKey: text("sub_feature_key"),
    phase: integer("phase").notNull(),
    priority: featurePriorityEnum("priority").notNull().default("medium"),
    acceptanceCriteria: jsonb("acceptance_criteria")
      .$type<string[]>()
      .notNull(),
    dependsOn: jsonb("depends_on").$type<string[]>().notNull().default([]),
    status: taskStatusEnum("status").notNull().default("todo"),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    resultSummary: text("result_summary"),
    filesChanged: jsonb("files_changed").$type<string[] | null>(),
    failReason: text("fail_reason"),
    retryable: boolean("retryable").notNull().default(true),
    attempts: integer("attempts").notNull().default(0),
    position: integer("position").notNull().default(0),
    designPageKey: text("design_page_key"),
    designVersion: integer("design_version"),
    designStale: boolean("design_stale").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("tasks_project_key_uq").on(table.projectId, table.key),
    index("tasks_project_status_idx").on(table.projectId, table.status),
  ],
);

export interface DesignLintResultJson {
  errors: Array<{ rule: string; message: string; count: number; hint: string }>;
  warnings: Array<{ rule: string; message: string; count: number; hint: string }>;
  info?: Array<{ rule: string; message: string; count: number; hint: string }>;
}

export interface DesignCommentRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const designFoundations = pgTable("design_foundations", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  platform: text("platform").notNull().default("both"),
  tokens: jsonb("tokens").$type<DesignTokens>().notNull(),
  rulesMd: text("rules_md").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const designProjects = pgTable("design_projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id")
    .notNull()
    .unique()
    .references(() => projects.id, { onDelete: "cascade" }),
  platform: text("platform").$type<DesignPlatform>().notNull(),
  foundationSlug: text("foundation_slug")
    .notNull()
    .references(() => designFoundations.slug),
  tokensOverride: jsonb("tokens_override").$type<DesignTokensOverride | null>(),
  status: designProjectStatusEnum("status").notNull().default("planning"),
  planApprovedAt: timestamp("plan_approved_at", { withTimezone: true }),
  designNotes: text("design_notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const designPages = pgTable(
  "design_pages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    title: text("title").notNull(),
    purpose: text("purpose").notNull(),
    route: text("route").notNull(),
    featureKeys: jsonb("feature_keys").$type<string[]>().notNull().default([]),
    sections: jsonb("sections").$type<string[]>().notNull().default([]),
    states: jsonb("states").$type<DesignPageState[]>().notNull().default([]),
    notes: text("notes"),
    position: integer("position").notNull().default(0),
    status: designPageStatusEnum("status").notNull().default("planned"),
    html: text("html"),
    version: integer("version").notNull().default(0),
    lint: jsonb("lint").$type<DesignLintResultJson | null>(),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("design_pages_project_key_uq").on(table.projectId, table.key),
    index("design_pages_project_status_idx").on(table.projectId, table.status),
  ],
);

export const designPageVersions = pgTable(
  "design_page_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => designPages.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    html: text("html").notNull(),
    summary: text("summary").notNull(),
    lint: jsonb("lint").$type<DesignLintResultJson | null>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("design_page_versions_page_ver_uq").on(
      table.pageId,
      table.version,
    ),
  ],
);

export const designComments = pgTable(
  "design_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => designPages.id, { onDelete: "cascade" }),
    vkId: text("vk_id").notNull(),
    tag: text("tag").notNull(),
    textSnippet: text("text_snippet").notNull().default(""),
    rect: jsonb("rect")
      .$type<DesignCommentRect>()
      .notNull()
      .default({ x: 0, y: 0, width: 0, height: 0 }),
    fromVersion: integer("from_version").notNull().default(1),
    text: text("text").notNull(),
    status: text("status")
      .$type<DesignCommentStatus>()
      .notNull()
      .default("open"),
    resolutionNote: text("resolution_note"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("design_comments_page_status_idx").on(table.pageId, table.status),
  ],
);
