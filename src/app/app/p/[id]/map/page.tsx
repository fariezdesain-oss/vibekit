import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/layout/AppHeader";
import { MindMapCanvas } from "@/components/mindmap/MindMapCanvas";
import { stageAtLeast } from "@/core/state-machine";
import {
  computeProjectSyncState,
  findUncoveredFeatureKeys,
} from "@/core/sync-state";
import { resolveProjectAuthPolicyForProject } from "@/db/repositories/auth-policy-repo";
import {
  getLatestEventId,
  getLatestSyncEventIds,
} from "@/db/repositories/events-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { listPrdForProject } from "@/db/repositories/prd-repo";
import { listTasksForProject } from "@/db/repositories/tasks-repo";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";

export default async function ProjectMapPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, session] = await Promise.all([params, requireSession()]);
  if (!session) {
    redirect(
      buildSessionExpiredLoginPath(isValidUuid(id) ? `/app/p/${id}/map` : "/app"),
    );
  }

  if (!isValidUuid(id)) {
    notFound();
  }

  const [data, prdData, tasksData, latestEventId, authPolicy] =
    await Promise.all([
      getProjectStructure(session.user.id, id),
      listPrdForProject(session.user.id, id),
      listTasksForProject(session.user.id, id),
      getLatestEventId(session.user.id, id),
      resolveProjectAuthPolicyForProject(session.user.id, id),
    ]);
  if (!data) {
    notFound();
  }
  const syncEvents = await getLatestSyncEventIds(id);

  const prdDoneCount = prdData?.completeness.done.length ?? 0;
  const allTaskRows = tasksData?.allTasks ?? [];
  const uncoveredFeatures =
    allTaskRows.length > 0
      ? findUncoveredFeatureKeys(
          data.features.map((f) => f.key),
          allTaskRows.map((t) => t.featureKey),
        )
      : [];
  const syncState = computeProjectSyncState({
    stage: data.project.stage,
    prdDoneCount,
    totalTasks: allTaskRows.length,
    uncoveredFeatures,
    events: syncEvents,
  });

  const serializedTasks = allTaskRows.map((t) => ({
    id: t.id,
    key: t.key,
    title: t.title,
    description: t.description,
    featureKey: t.featureKey,
    subFeatureKey: t.subFeatureKey,
    phase: t.phase,
    priority: t.priority,
    acceptanceCriteria: t.acceptanceCriteria,
    dependsOn: t.dependsOn,
    status: t.status,
    claimedAt: t.claimedAt ? t.claimedAt.toISOString() : null,
    completedAt: t.completedAt ? t.completedAt.toISOString() : null,
    resultSummary: t.resultSummary,
    filesChanged: t.filesChanged,
    failReason: t.failReason,
    retryable: t.retryable,
    attempts: t.attempts,
    position: t.position,
  }));

  return (
    <div className="min-h-screen flex flex-col bg-background pb-12 md:pb-0">
      <AppHeader
        projectId={data.project.id}
        projectTitle={data.project.title}
        stage={data.project.stage}
        activeStep="structure"
        authBadgeLabel={authPolicy?.enforced ? "Better Auth" : undefined}
      />
      <MindMapCanvas
        projectId={data.project.id}
        projectTitle={data.project.title}
        stage={data.project.stage}
        initialSummary={data.summary}
        initialFeatures={data.features}
        initialTasks={serializedTasks}
        initialStructureApproved={
          Boolean(data.project.structureApprovedAt) ||
          stageAtLeast(data.project.stage, "prd")
        }
        prdDoneCount={prdDoneCount}
        initialStructureUpdated={
          syncState.structureUpdated ||
          syncState.prdNeedsUpdate ||
          syncState.tasksNeedsUpdate
        }
        initialLatestEventId={latestEventId}
      />
    </div>
  );
}
