import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/layout/AppHeader";
import { QuestionForm } from "@/components/questions/QuestionForm";
import { listQuestionsWithAnswers } from "@/db/repositories/questions-repo";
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
  const data = await listQuestionsWithAnswers(session.user.id, id);
  if (!data) {
    notFound();
  }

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
        questions={data.items}
      />
    </div>
  );
}
