import {
  BETTER_AUTH_GUIDE_URI,
  renderBetterAuthBlueprintMarkdown,
} from "@/core/auth-blueprint";
import { buildMcpProjectAttachmentPayload } from "@/core/project-attachments";
import { getProjectStructure } from "@/db/repositories/features-repo";
import {
  compileFullPrdMarkdown,
  listPrdForProject,
} from "@/db/repositories/prd-repo";
import { listProjectAttachmentsForProject } from "@/db/repositories/project-attachments-repo";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { listTasksForProject } from "@/db/repositories/tasks-repo";
import { CRAFT_GUIDE_TOPICS } from "@/design/craft-guides";
import { readDesignKitResource } from "@/mcp/designkit/resources";
import { McpResourceUserError } from "@/mcp/format";
import type { AuthenticatedTokenContext } from "@/db/repositories/tokens-repo";
import { isValidUuid } from "@/lib/api-response";

const RESOURCE_URI_REGEX =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/(prd|structure|tasks|attachments)$/i;
const VIBEKIT_DESIGN_KIT_CSS_RE =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/design\/kit-css$/i;
const VIBEKIT_CRAFT_GUIDE_RE =
  /^vibekit:\/\/designkit\/craft-guides\/([a-z0-9-]+)$/i;

export function listVibeKitResourceTemplates() {
  return [
    {
      uriTemplate: "vibekit://project/{project_id}/prd",
      name: "Project PRD",
      description: "Dokumen PRD 7 bagian dalam format Markdown.",
      mimeType: "text/markdown",
    },
    {
      uriTemplate: "vibekit://project/{project_id}/structure",
      name: "Project Feature Structure",
      description: "Peta fitur dan sub-fitur project dalam format JSON.",
      mimeType: "application/json",
    },
    {
      uriTemplate: "vibekit://project/{project_id}/tasks",
      name: "Project Tasks",
      description: "Daftar seluruh task dan status implementasi project.",
      mimeType: "application/json",
    },
    {
      uriTemplate: "vibekit://project/{project_id}/attachments",
      name: "Project Idea Attachments",
      description: "Daftar dan isi teks file lampiran Ide project dalam format JSON.",
      mimeType: "application/json",
    },
    {
      uriTemplate: "vibekit://project/{project_id}/design/kit-css",
      name: "Style Kit CSS Bundle",
      description:
        "Stylesheet CSS lengkap (.nb-*/.cl-*/.gl-*/.mx-*/.nm-*/.vk-*) untuk implementasi 6 Gaya Resmi DesignKit.",
      mimeType: "text/css",
    },
    {
      uriTemplate: "vibekit://designkit/craft-guides/{topic}",
      name: "DesignKit Craft & Anti-Slop Guide",
      description: `Panduan spesialis on-demand Anti-Slop + Impeccable. Topik valid: ${CRAFT_GUIDE_TOPICS.join(", ")}.`,
      mimeType: "text/markdown",
    },
    {
      uriTemplate: BETTER_AUTH_GUIDE_URI,
      name: "Better Auth Official Blueprint",
      description:
        "Panduan implementasi resmi Better Auth (https://better-auth.com/) untuk proyek dengan fitur register, login, dan manajemen sesi.",
      mimeType: "text/markdown",
    },
  ];
}

export async function readVibeKitResource(
  uri: string,
  auth: AuthenticatedTokenContext,
) {
  const trimmed = uri.trim();
  if (trimmed.toLowerCase() === BETTER_AUTH_GUIDE_URI) {
    return {
      contents: [
        {
          uri: BETTER_AUTH_GUIDE_URI,
          mimeType: "text/markdown",
          text: renderBetterAuthBlueprintMarkdown(),
        },
      ],
    };
  }
  if (
    VIBEKIT_CRAFT_GUIDE_RE.test(trimmed) ||
    VIBEKIT_DESIGN_KIT_CSS_RE.test(trimmed)
  ) {
    return readDesignKitResource(uri, auth);
  }

  const match = RESOURCE_URI_REGEX.exec(trimmed);
  if (!match) {
    throw new McpResourceUserError(`Resource URI tidak dikenali: ${uri}`);
  }

  const projectId = match[1]!.toLowerCase();
  const kind = match[2]!.toLowerCase() as
    | "prd"
    | "structure"
    | "tasks"
    | "attachments";

  if (!isValidUuid(projectId)) {
    throw new McpResourceUserError(`Resource URI tidak valid: ${uri}`);
  }

  if (
    auth.scopedProjectId &&
    auth.scopedProjectId.toLowerCase() !== projectId
  ) {
    throw new McpResourceUserError("Token tidak memiliki akses ke project tersebut.");
  }

  if (kind === "prd") {
    const data = await listPrdForProject(auth.userId, projectId, {
      includeRevisions: false,
    });
    if (!data) {
      throw new McpResourceUserError("Project tidak ditemukan.");
    }
    return {
      contents: [
        {
          uri,
          mimeType: "text/markdown",
          text: compileFullPrdMarkdown(data.project.title, data.sections),
        },
      ],
    };
  }

  if (kind === "structure") {
    const data = await getProjectStructure(auth.userId, projectId);
    if (!data) {
      throw new McpResourceUserError("Project tidak ditemukan.");
    }
    return {
      contents: [
        {
          uri,
          mimeType: "application/json",
          text: JSON.stringify(
            { summary: data.summary, features: data.features },
            null,
            2,
          ),
        },
      ],
    };
  }

  if (kind === "attachments") {
    const project = await getProjectForUser(auth.userId, projectId);
    if (!project) {
      throw new McpResourceUserError("Project tidak ditemukan.");
    }
    const rows = await listProjectAttachmentsForProject(auth.userId, projectId);
    const payload = buildMcpProjectAttachmentPayload(rows, { source: "idea" });
    return {
      contents: [
        {
          uri,
          mimeType: "application/json",
          text: JSON.stringify(
            { count: payload.items.length, attachments: payload.items },
            null,
            2,
          ),
        },
      ],
    };
  }

  const tasksData = await listTasksForProject(auth.userId, projectId);
  if (!tasksData) {
    throw new McpResourceUserError("Project tidak ditemukan.");
  }
  const isLargeTaskList = tasksData.tasks.length > 200;
  const maxDescChars = isLargeTaskList ? 500 : 1_500;
  const serializedTasks = tasksData.tasks.map((t) => ({
    key: t.key,
    title: t.title,
    featureKey: t.featureKey,
    subFeatureKey: t.subFeatureKey ?? null,
    phase: t.phase,
    priority: t.priority,
    status: t.status,
    dependsOn: t.dependsOn,
    designPageKey: t.designPageKey,
    designVersion: t.designVersion ?? null,
    designStale: Boolean(t.designStale),
    outOfScope: t.outOfScope ?? [],
    description:
      t.description.length > maxDescChars
        ? `${t.description.slice(0, maxDescChars)}...`
        : t.description,
    ...(isLargeTaskList
      ? {}
      : {
          acceptanceCriteria: t.acceptanceCriteria ?? [],
          failReason: t.failReason ?? null,
          retryable: t.retryable,
          attempts: t.attempts,
        }),
  }));
  return {
    contents: [
      {
        uri,
        mimeType: "application/json",
        text: JSON.stringify({ counts: tasksData.counts, tasks: serializedTasks }),
      },
    ],
  };
}

