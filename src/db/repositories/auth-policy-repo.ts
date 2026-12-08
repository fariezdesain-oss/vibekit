import { and, eq } from "drizzle-orm";
import {
  detectProjectAuthPolicy,
  type ProjectAuthPolicy,
} from "@/core/auth-policy";
import { BETTER_AUTH_GUIDE_URI } from "@/core/auth-blueprint";
import { getDb, type DbTransaction } from "@/db/client";
import { answers, features, projects, questions } from "@/db/schema";

export interface ProjectAuthPolicySource {
  id: string;
  idea: string;
  templateSlug: string | null;
  platforms: string[] | null;
  storageMode: string | null;
}

export function serializeAnswerValueToText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value
      .map((item) => serializeAnswerValueToText(item))
      .filter((item) => item.length > 0)
      .join(" ");
  }
  if (value && typeof value === "object") {
    return Object.values(value as Record<string, unknown>)
      .map((item) => serializeAnswerValueToText(item))
      .filter((item) => item.length > 0)
      .join(" ");
  }
  return "";
}

async function resolveAuthPolicyWithReader(
  reader: Pick<DbTransaction, "select"> | null | undefined,
  project: ProjectAuthPolicySource,
  options?: { swallowErrors?: boolean },
): Promise<ProjectAuthPolicy> {
  const swallowErrors = options?.swallowErrors ?? false;
  let answerRowsRaw: Array<{ value: unknown }> = [];
  let featureRowsRaw: Array<{
    key: string;
    title: string;
    description: string;
  }> = [];

  if (reader && typeof reader.select === "function") {
    const runQueries = async () => {
      const ans = await reader
        .select({ value: answers.value })
        .from(answers)
        .innerJoin(questions, eq(answers.questionId, questions.id))
        .where(eq(questions.projectId, project.id));
      const feat = await reader
        .select({
          key: features.key,
          title: features.title,
          description: features.description,
        })
        .from(features)
        .where(eq(features.projectId, project.id));
      answerRowsRaw = Array.isArray(ans) ? ans : [];
      featureRowsRaw = Array.isArray(feat) ? feat : [];
    };

    if (swallowErrors) {
      try {
        await runQueries();
      } catch {
        answerRowsRaw = [];
        featureRowsRaw = [];
      }
    } else {
      await runQueries();
    }
  }

  return detectProjectAuthPolicy({
    idea: project.idea,
    answers: answerRowsRaw.map((row) => serializeAnswerValueToText(row.value)),
    features: featureRowsRaw.map((f) => ({
      key: f.key,
      title: f.title,
      description: f.description,
    })),
    templateSlug: project.templateSlug,
    platforms: project.platforms,
    storageMode: project.storageMode,
  });
}

export async function resolveProjectAuthPolicyTx(
  tx: DbTransaction,
  project: ProjectAuthPolicySource,
): Promise<ProjectAuthPolicy> {
  return resolveAuthPolicyWithReader(tx, project, { swallowErrors: false });
}

export async function resolveProjectAuthPolicyFromProject(
  project: ProjectAuthPolicySource,
): Promise<ProjectAuthPolicy> {
  let reader: Pick<DbTransaction, "select"> | null = null;
  try {
    reader = getDb();
  } catch {
    reader = null;
  }
  return resolveAuthPolicyWithReader(reader, project, { swallowErrors: true });
}

export async function resolveProjectAuthPolicyForProject(
  userId: string,
  projectId: string,
): Promise<ProjectAuthPolicy | null> {
  const [project] = await getDb()
    .select({
      id: projects.id,
      idea: projects.idea,
      templateSlug: projects.templateSlug,
      platforms: projects.platforms,
      storageMode: projects.storageMode,
    })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);

  if (!project) return null;
  return resolveProjectAuthPolicyFromProject(project);
}

export function toMcpAuthPolicySummary(policy: ProjectAuthPolicy) {
  return {
    requires_auth: policy.requiresAuth,
    enforced: policy.enforced,
    provider: policy.provider,
    ...(policy.explicitProviderName
      ? { explicit_provider: policy.explicitProviderName }
      : {}),
    matched_signals: policy.matchedSignals,
    ...(policy.enforced ? { guide_resource_uri: BETTER_AUTH_GUIDE_URI } : {}),
    ...(policy.adapterHint ? { adapter_hint: policy.adapterHint } : {}),
    ...(policy.advisoryNote ? { advisory_note: policy.advisoryNote } : {}),
  };
}
