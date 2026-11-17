import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/layout/AppHeader";
import { MindMapCanvas } from "@/components/mindmap/MindMapCanvas";
import { stageAtLeast } from "@/core/state-machine";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { listPrdForProject } from "@/db/repositories/prd-repo";
import { listTasksForProject } from "@/db/repositories/tasks-repo";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export default async function ProjectMapPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSession();
  if (!session) {
    redirect("/login");
  }

  const { id } = await params;
  if (!isValidUuid(id)) {
    notFound();
  }

  const [data, prdData, tasksData] = await Promise.all([
    getProjectStructure(session.user.id, id),
    listPrdForProject(session.user.id, id),
    listTasksForProject(session.user.id, id),
  ]);
  if (!data) {
    notFound();
  }

  const serializedTasks = (tasksData?.allTasks ?? []).map((t) => ({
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
    <div className="min-h-screen flex flex-col bg-background">
      <AppHeader
        projectId={data.project.id}
        projectTitle={data.project.title}
        stage={data.project.stage}
        activeStep="structure"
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
        prdDoneCount={prdData?.completeness.done.length ?? 0}
      />
    </div>
  );
}
