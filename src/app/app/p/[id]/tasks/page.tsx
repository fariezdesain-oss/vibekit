import { notFound, redirect } from "next/navigation";
import { KanbanBoard } from "@/components/kanban/KanbanBoard";
import { AppHeader } from "@/components/layout/AppHeader";
import { stageAtLeast } from "@/core/state-machine";
import { resolveProjectAuthPolicyForProject } from "@/db/repositories/auth-policy-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { getLatestEventId } from "@/db/repositories/events-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { getProjectSyncStateForProject } from "@/db/repositories/project-sync-repo";
import { listTasksForProject } from "@/db/repositories/tasks-repo";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";

export default async function ProjectTasksPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, session] = await Promise.all([params, requireSession()]);
  if (!session) {
    redirect(
      buildSessionExpiredLoginPath(
        isValidUuid(id) ? `/app/p/${id}/tasks` : "/app",
      ),
    );
  }

  if (!isValidUuid(id)) {
    notFound();
  }

  const [tasksData, structureData, designProjectSummary, latestEventId, authPolicy] = await Promise.all([
    listTasksForProject(session.user.id, id),
    getProjectStructure(session.user.id, id),
    getDesignProjectSummaryForUser(session.user.id, id, { includeHtml: false }),
    getLatestEventId(session.user.id, id),
    resolveProjectAuthPolicyForProject(session.user.id, id),
  ]);

  if (!tasksData) {
    notFound();
  }

  const syncState = await getProjectSyncStateForProject({
    projectId: tasksData.project.id,
    stage: tasksData.project.stage,
  });

  const serializedTasks = tasksData.tasks.map((t) => ({
    ...t,
    claimedAt: t.claimedAt ? t.claimedAt.toISOString() : null,
    completedAt: t.completedAt ? t.completedAt.toISOString() : null,
  }));

  const features = (structureData?.features ?? []).map((f) => ({
    key: f.key,
    title: f.title,
    constraints: f.constraints ?? [],
    non_goals: f.non_goals ?? [],
  }));

  const designSummary = designProjectSummary?.design
    ? {
        status: designProjectSummary.design.status,
        approvedPages: designProjectSummary.counts.approved,
        totalPages: designProjectSummary.pages.length,
      }
    : null;

  const designPages = (designProjectSummary?.pages ?? []).map((p) => ({
    key: p.key,
    title: p.title,
    status: p.status,
  }));

  return (
    <div className="min-h-screen flex flex-col bg-background pb-12 md:pb-0">
      <AppHeader
        projectId={tasksData.project.id}
        projectTitle={tasksData.project.title}
        stage={tasksData.project.stage}
        activeStep="tasks"
        authBadgeLabel={authPolicy?.enforced ? "Better Auth" : undefined}
      />
      <KanbanBoard
        projectId={tasksData.project.id}
        initialStage={tasksData.project.stage}
        initialExecutionApproved={
          Boolean(tasksData.project.executionApprovedAt) ||
          stageAtLeast(tasksData.project.stage, "implementation")
        }
        syncState={syncState}
        designSummary={designSummary}
        designPages={designPages}
        initialTasks={serializedTasks}
        features={features}
        initialLatestEventId={latestEventId}
      />
    </div>
  );
}

