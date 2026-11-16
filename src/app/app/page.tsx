import { redirect } from "next/navigation";
import { AppHeader } from "@/components/layout/AppHeader";
import { IdeaHomeClient } from "@/components/projects/IdeaHomeClient";
import { listProjectsForUser } from "@/db/repositories/projects-repo";
import { requireSession } from "@/lib/auth";

export default async function AppHomePage() {
  const session = await requireSession();
  if (!session) {
    redirect("/login");
  }

  const rows = await listProjectsForUser(session.user.id, 50);
  const initialProjects = rows.map((p) => ({
    id: p.id,
    title: p.title,
    idea: p.idea,
    language: p.language,
    stage: p.stage,
    templateSlug: p.templateSlug,
    updatedAt: p.updatedAt.toISOString(),
  }));

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppHeader stage="idea" activeStep="idea" />
      <IdeaHomeClient initialProjects={initialProjects} />
    </div>
  );
}

