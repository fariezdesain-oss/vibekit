import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/layout/AppHeader";
import { PrdViewer } from "@/components/prd/PrdViewer";
import { stageAtLeast } from "@/core/state-machine";
import { resolveProjectAuthPolicyForProject } from "@/db/repositories/auth-policy-repo";
import { getLatestEventId } from "@/db/repositories/events-repo";
import { listPrdForProject } from "@/db/repositories/prd-repo";
import { getProjectSyncStateForProject } from "@/db/repositories/project-sync-repo";
import { listTasksForProject } from "@/db/repositories/tasks-repo";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";

export default async function ProjectPrdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, session] = await Promise.all([params, requireSession()]);
  if (!session) {
    redirect(
      buildSessionExpiredLoginPath(isValidUuid(id) ? `/app/p/${id}/prd` : "/app"),
    );
  }

  if (!isValidUuid(id)) {
    notFound();
  }

  const [data, tasksData, latestEventId, authPolicy] = await Promise.all([
    listPrdForProject(session.user.id, id),
    listTasksForProject(session.user.id, id),
    getLatestEventId(session.user.id, id),
    resolveProjectAuthPolicyForProject(session.user.id, id),
  ]);
  if (!data) {
    notFound();
  }

  const syncState = await getProjectSyncStateForProject({
    projectId: data.project.id,
    stage: data.project.stage,
  });

  return (
    <div className="min-h-screen flex flex-col bg-background pb-12 md:pb-0">
      <AppHeader
        projectId={data.project.id}
        projectTitle={data.project.title}
        stage={data.project.stage}
        activeStep="prd"
        authBadgeLabel={authPolicy?.enforced ? "Better Auth" : undefined}
      />
      <PrdViewer
        projectId={data.project.id}
        stage={data.project.stage}
        tasksCount={tasksData?.allTasks.length ?? 0}
        initialPrdApproved={
          Boolean(data.project.prdApprovedAt) ||
          stageAtLeast(data.project.stage, "tasks")
        }
        syncState={syncState}
        authPolicy={authPolicy}
        initialSections={data.sections.map((s) => ({
          ...s,
          updatedAt: s.updatedAt.toISOString(),
        }))}
        initialRevisions={data.revisions.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
        }))}
        initialLatestEventId={latestEventId}
      />
    </div>
  );
}

