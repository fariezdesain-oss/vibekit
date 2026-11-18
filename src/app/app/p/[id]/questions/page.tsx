import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/layout/AppHeader";
import { QuestionForm } from "@/components/questions/QuestionForm";
import {
  computeProjectSyncState,
  findUncoveredFeatureKeys,
} from "@/core/sync-state";
import { getLatestSyncEventIds } from "@/db/repositories/events-repo";
import {
  getProjectStructure,
  listParentFeatureKeys,
} from "@/db/repositories/features-repo";
import { getPrdCompletenessForProject } from "@/db/repositories/prd-repo";
import { listQuestionsWithAnswers } from "@/db/repositories/questions-repo";
import {
  getTaskCountsMap,
  listTaskFeatureKeys,
} from "@/db/repositories/tasks-repo";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export default async function ProjectQuestionsPage({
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
  const [
    data,
    structureData,
    prdCompleteness,
    countsMap,
    parentFeatureKeys,
    taskFeatureKeys,
    syncEvents,
  ] = await Promise.all([
    listQuestionsWithAnswers(session.user.id, id),
    getProjectStructure(session.user.id, id),
    getPrdCompletenessForProject(id),
    getTaskCountsMap([id]),
    listParentFeatureKeys(id),
    listTaskFeatureKeys(id),
    getLatestSyncEventIds(id),
  ]);
  if (!data) {
    notFound();
  }

  const structureReady =
    (structureData?.features.length ?? 0) > 0 ||
    (data.project.stage !== "idea" && data.project.stage !== "questions");

  const counts = countsMap.get(id);
  const totalTasks = counts
    ? counts.todo + counts.in_progress + counts.done + counts.failed
    : 0;
  const syncState = computeProjectSyncState({
    stage: data.project.stage,
    prdDoneCount: prdCompleteness.done.length,
    totalTasks,
    uncoveredFeatures: findUncoveredFeatureKeys(
      parentFeatureKeys,
      taskFeatureKeys,
    ),
    events: syncEvents,
  });

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppHeader
        projectId={data.project.id}
        projectTitle={data.project.title}
        stage={data.project.stage}
        activeStep="questions"
      />
      <QuestionForm
        projectId={data.project.id}
        initialStage={data.project.stage}
        initialSubmittedAt={
          data.project.answersSubmittedAt
            ? data.project.answersSubmittedAt.toISOString()
            : null
        }
        structureReady={structureReady}
        initialAnswersUpdated={syncState.answersUpdated}
        platforms={data.project.platforms ?? []}
        storageMode={data.project.storageMode ?? null}
        questions={data.items}
      />
    </div>
  );
}
