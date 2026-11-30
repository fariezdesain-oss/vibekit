import { buildMcpProjectAttachmentPayload } from "@/core/project-attachments";
import { getProjectStructure } from "@/db/repositories/features-repo";
import {
  compileFullPrdMarkdown,
  listPrdForProject,
} from "@/db/repositories/prd-repo";
import { listProjectAttachmentsForProject } from "@/db/repositories/project-attachments-repo";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { listTasksForProject } from "@/db/repositories/tasks-repo";
import type { AuthenticatedTokenContext } from "@/db/repositories/tokens-repo";
import { isValidUuid } from "@/lib/api-response";

const RESOURCE_URI_REGEX =
  /^vibekit:\/\/project\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/(prd|structure|tasks|attachments)$/i;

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
  ];
}

export async function readVibeKitResource(
  uri: string,
  auth: AuthenticatedTokenContext,
) {
  const match = RESOURCE_URI_REGEX.exec(uri.trim());
  if (!match) {
    throw new Error(`Resource URI tidak dikenali: ${uri}`);
  }

  const projectId = match[1]!.toLowerCase();
  const kind = match[2]!.toLowerCase() as
    | "prd"
    | "structure"
    | "tasks"
    | "attachments";

  if (!isValidUuid(projectId)) {
    throw new Error(`Resource URI tidak valid: ${uri}`);
  }

  if (
    auth.scopedProjectId &&
    auth.scopedProjectId.toLowerCase() !== projectId
  ) {
    throw new Error("Token tidak memiliki akses ke project tersebut.");
  }

  if (kind === "prd") {
    const data = await listPrdForProject(auth.userId, projectId);
    if (!data) {
      throw new Error("Project tidak ditemukan.");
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
      throw new Error("Project tidak ditemukan.");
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
      throw new Error("Project tidak ditemukan.");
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
    throw new Error("Project tidak ditemukan.");
  }
  return {
    contents: [
      {
        uri,
        mimeType: "application/json",
        text: JSON.stringify(
          { counts: tasksData.counts, tasks: tasksData.tasks },
          null,
          2,
        ),
      },
    ],
  };
}

