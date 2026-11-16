import { notFound, redirect } from "next/navigation";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export default async function ProjectStageRedirectPage({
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
  const project = await getProjectForUser(session.user.id, id);
  if (!project) {
    notFound();
  }

  switch (project.stage) {
    case "idea":
    case "questions":
      redirect(`/app/p/${id}/questions`);
    case "structure":
      redirect(`/app/p/${id}/map`);
    case "prd":
      redirect(`/app/p/${id}/prd`);
    case "tasks":
    case "implementation":
    case "done":
      redirect(`/app/p/${id}/tasks`);
  }
}
