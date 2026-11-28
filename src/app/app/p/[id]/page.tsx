import { notFound, redirect } from "next/navigation";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";

export default async function ProjectStageRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, session] = await Promise.all([params, requireSession()]);
  if (!session) {
    redirect(buildSessionExpiredLoginPath(isValidUuid(id) ? `/app/p/${id}` : "/app"));
  }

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
