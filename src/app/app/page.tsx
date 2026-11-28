import { redirect } from "next/navigation";
import { AppHeader } from "@/components/layout/AppHeader";
import { IdeaHomeClient } from "@/components/projects/IdeaHomeClient";
import { listProjectsForUser } from "@/db/repositories/projects-repo";
import { getTaskCountsMap } from "@/db/repositories/tasks-repo";
import { listActiveTemplates } from "@/db/repositories/templates-repo";
import { requireSession } from "@/lib/auth";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";
import { computeProjectTaskProgress } from "@/lib/live-sync";

export default async function AppHomePage() {
  const session = await requireSession();
  if (!session) {
    redirect(buildSessionExpiredLoginPath("/app"));
  }

  const [rows, templates] = await Promise.all([
    listProjectsForUser(session.user.id, 50),
    listActiveTemplates(),
  ]);
  const countsMap = await getTaskCountsMap(rows.map((r) => r.id));

  const IDEA_CARD_PREVIEW_MAX_CHARS = 300;
  const initialProjects = rows.map((p) => ({
    id: p.id,
    title: p.title,
    idea:
      p.idea.length > IDEA_CARD_PREVIEW_MAX_CHARS
        ? `${p.idea.slice(0, IDEA_CARD_PREVIEW_MAX_CHARS)}…`
        : p.idea,
    language: p.language,
    stage: p.stage,
    platforms: p.platforms ?? [],
    storageMode: p.storageMode ?? null,
    templateSlug: p.templateSlug,
    updatedAt: p.updatedAt.toISOString(),
    taskProgress: computeProjectTaskProgress(countsMap.get(p.id)),
  }));

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppHeader stage="idea" activeStep="idea" />
      <IdeaHomeClient
        initialProjects={initialProjects}
        templates={templates}
      />
    </div>
  );
}
