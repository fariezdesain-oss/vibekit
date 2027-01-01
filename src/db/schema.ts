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

import type { DesignAttachmentKind } from "@/core/design-comment-attachments";
import type { DesignMediaMimeType } from "@/core/design-media";
import type { DesignReferenceKind } from "@/core/design-references";
import type { ProjectAttachmentKind } from "@/core/project-attachments";
import type { QuestionOptionStored } from "@/core/question-options";
import type {
  StorageMode,
  TargetPlatform,
  TemplateStorageSupport,
} from "@/core/templates";
import type { DesignTokens } from "@/design/foundations/catalog";
import type {
  DesignCommentRect,
  DesignLintResultJson,
} from "@/design/types";
import type {
  DesignCommentStatus,
  DesignPagePlatform,
  DesignPageState,
  DesignPlatform,
  DesignTemplatePackPayload,
  DesignTokensOverride,
} from "@/lib/schemas/design";
export * from "./auth-schema";
import { users } from "./auth-schema";

export type { DesignCommentRect, DesignLintResultJson };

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
    encryptedToken: text("encrypted_token"),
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
  (table) => [
    index("api_tokens_user_id_idx").on(table.userId),
    index("api_tokens_project_id_idx").on(table.projectId),
  ],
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
    options: jsonb("options").$type<QuestionOptionStored[] | null>(),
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
    constraints: jsonb("constraints").$type<string[]>().notNull().default([]),
    nonGoals: jsonb("non_goals").$type<string[]>().notNull().default([]),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("features_project_key_uq").on(table.projectId, table.key),
    index("features_project_parent_idx").on(table.projectId, table.parentId),
    index("features_parent_id_idx").on(table.parentId),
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
    outOfScope: jsonb("out_of_scope").$type<string[]>().notNull().default([]),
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
    index("tasks_project_design_page_idx").on(
      table.projectId,
      table.designPageKey,
    ),
    index("tasks_project_feature_idx").on(table.projectId, table.featureKey),
  ],
);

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
  foundationSlug: text("foundation_slug").references(
    () => designFoundations.slug,
  ),
  uiStyle: text("ui_style")
    .$type<import("@/design/styles/catalog").DesignUiStyleSelection>()
    .notNull()
    .default("custom"),
  tokensOverride: jsonb("tokens_override").$type<DesignTokensOverride | null>(),
  status: designProjectStatusEnum("status").notNull().default("planning"),
  planApprovedAt: timestamp("plan_approved_at", { withTimezone: true }),
  userBrief: text("user_brief"),
  designNotes: text("design_notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const projectAttachments = pgTable(
  "project_attachments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    kind: text("kind").$type<ProjectAttachmentKind>().notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    dataBase64: text("data_base64"),
    textContent: text("text_content"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("project_attachments_project_created_idx").on(
      table.projectId,
      table.createdAt,
    ),
  ],
);

export const designReferences = pgTable(
  "design_references",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    kind: text("kind").$type<DesignReferenceKind>().notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    dataBase64: text("data_base64"),
    textContent: text("text_content"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("design_references_project_created_idx").on(
      table.projectId,
      table.createdAt,
    ),
  ],
);

export const designMediaAssets = pgTable(
  "design_media_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    filename: text("filename").notNull(),
    altText: text("alt_text").notNull().default(""),
    mimeType: text("mime_type").$type<DesignMediaMimeType>().notNull(),
    width: integer("width").notNull().default(800),
    height: integer("height").notNull().default(600),
    sizeBytes: integer("size_bytes").notNull(),
    dataBase64: text("data_base64").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("design_media_assets_project_slug_uq").on(
      table.projectId,
      table.slug,
    ),
    index("design_media_assets_project_created_idx").on(
      table.projectId,
      table.createdAt,
    ),
  ],
);

export const designTemplatePacks = pgTable(
  "design_template_packs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull().default("custom"),
    payload: jsonb("payload").$type<DesignTemplatePackPayload>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("design_template_packs_user_slug_uq").on(
      table.userId,
      table.slug,
    ),
    index("design_template_packs_user_created_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);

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
    platform: text("platform").$type<DesignPagePlatform | null>(),
    featureKeys: jsonb("feature_keys").$type<string[]>().notNull().default([]),
    sections: jsonb("sections").$type<string[]>().notNull().default([]),
    states: jsonb("states").$type<DesignPageState[]>().notNull().default([]),
    notes: text("notes"),
    position: integer("position").notNull().default(0),
    status: designPageStatusEnum("status").notNull().default("planned"),
    html: text("html"),
    sandboxCode: text("sandbox_code"),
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
    sandboxCode: text("sandbox_code"),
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
    batchId: uuid("batch_id"),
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
    index("design_comments_page_status_created_idx").on(
      table.pageId,
      table.status,
      table.createdAt,
    ),
    index("design_comments_batch_id_idx").on(table.batchId),
  ],
);

export const designCommentAttachments = pgTable(
  "design_comment_attachments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    commentId: uuid("comment_id")
      .notNull()
      .references(() => designComments.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    filename: text("filename").notNull(),
    mimeType: text("mime_type").notNull(),
    kind: text("kind").$type<DesignAttachmentKind>().notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    dataBase64: text("data_base64"),
    textContent: text("text_content"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("design_comment_attachments_comment_idx").on(
      table.commentId,
      table.createdAt,
    ),
    index("design_comment_attachments_project_idx").on(table.projectId),
  ],
);

export const oauthClients = pgTable(
  "oauth_clients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clientId: text("client_id").notNull().unique(),
    registrationType: text("registration_type")
      .$type<"dcr" | "cimd">()
      .notNull()
      .default("dcr"),
    clientName: text("client_name").notNull(),
    clientSecretHash: text("client_secret_hash"),
    redirectUris: jsonb("redirect_uris").$type<string[]>().notNull().default([]),
    grantTypes: jsonb("grant_types")
      .$type<string[]>()
      .notNull()
      .default(["authorization_code", "refresh_token"]),
    tokenEndpointAuthMethod: text("token_endpoint_auth_method")
      .notNull()
      .default("none"),
    metadataFetchedAt: timestamp("metadata_fetched_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("oauth_clients_reg_created_idx").on(
      table.registrationType,
      table.createdAt,
    ),
  ],
);

export const oauthConsentJtis = pgTable(
  "oauth_consent_jtis",
  {
    jti: text("jti").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("oauth_consent_jtis_expires_idx").on(table.expiresAt)],
);

export const oauthAuthCodes = pgTable(
  "oauth_auth_codes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    codeHash: text("code_hash").notNull().unique(),
    familyId: uuid("family_id"),
    clientId: text("client_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    redirectUri: text("redirect_uri").notNull(),
    scopes: jsonb("scopes").$type<string[]>().notNull().default([]),
    resource: text("resource"),
    codeChallenge: text("code_challenge").notNull(),
    codeChallengeMethod: text("code_challenge_method").notNull().default("S256"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("oauth_auth_codes_expires_idx").on(table.expiresAt),
    index("oauth_auth_codes_user_id_idx").on(table.userId),
  ],
);

export const oauthTokens = pgTable(
  "oauth_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    familyId: uuid("family_id").defaultRandom().notNull(),
    clientId: text("client_id").notNull(),
    clientName: text("client_name").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessTokenHash: text("access_token_hash").notNull().unique(),
    refreshTokenHash: text("refresh_token_hash").unique(),
    scopes: jsonb("scopes").$type<string[]>().notNull().default([]),
    resource: text("resource"),
    accessExpiresAt: timestamp("access_expires_at", {
      withTimezone: true,
    }).notNull(),
    refreshExpiresAt: timestamp("refresh_expires_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("oauth_tokens_user_revoked_idx").on(table.userId, table.revokedAt),
    index("oauth_tokens_family_idx").on(table.familyId),
    index("oauth_tokens_client_id_idx").on(table.clientId),
    index("oauth_tokens_revoked_at_idx").on(table.revokedAt),
    index("oauth_tokens_refresh_expires_idx").on(table.refreshExpiresAt),
    index("oauth_tokens_access_expires_idx").on(table.accessExpiresAt),
  ],
);
