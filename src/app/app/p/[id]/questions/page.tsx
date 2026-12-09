import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/layout/AppHeader";
import { QuestionForm } from "@/components/questions/QuestionForm";
import { resolveProjectAuthPolicyForProject } from "@/db/repositories/auth-policy-repo";
import { getLatestEventId } from "@/db/repositories/events-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { listProjectAttachmentMetaForProject } from "@/db/repositories/project-attachments-repo";
import { getProjectSyncStateForProject } from "@/db/repositories/project-sync-repo";
import { listQuestionsWithAnswers } from "@/db/repositories/questions-repo";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";

export default async function ProjectQuestionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, session] = await Promise.all([params, requireSession()]);
  if (!session) {
    redirect(
      buildSessionExpiredLoginPath(
        isValidUuid(id) ? `/app/p/${id}/questions` : "/app",
      ),
    );
  }

  if (!isValidUuid(id)) {
    notFound();
  }
  const [data, structureData, latestEventId, attachments, authPolicy] =
    await Promise.all([
      listQuestionsWithAnswers(session.user.id, id),
      getProjectStructure(session.user.id, id),
      getLatestEventId(session.user.id, id),
      listProjectAttachmentMetaForProject(session.user.id, id),
      resolveProjectAuthPolicyForProject(session.user.id, id),
    ]);
  if (!data) {
    notFound();
  }

  const syncState = await getProjectSyncStateForProject({
    projectId: data.project.id,
    stage: data.project.stage,
  });

  const structureReady =
    (structureData?.features.length ?? 0) > 0 ||
    (data.project.stage !== "idea" && data.project.stage !== "questions");

  return (
    <div className="min-h-screen flex flex-col bg-background pb-12 md:pb-0">
      <AppHeader
        projectId={data.project.id}
        projectTitle={data.project.title}
        stage={data.project.stage}
        activeStep="questions"
        authBadgeLabel={authPolicy?.enforced ? "Better Auth" : undefined}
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
        initialAttachments={attachments}
        initialLatestEventId={latestEventId}
      />
    </div>
  );
}
