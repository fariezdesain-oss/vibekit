import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/layout/AppHeader";
import { MindMapCanvas } from "@/components/mindmap/MindMapCanvas";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { listPrdForProject } from "@/db/repositories/prd-repo";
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

  const [data, prdData] = await Promise.all([
    getProjectStructure(session.user.id, id),
    listPrdForProject(session.user.id, id),
  ]);
  if (!data) {
    notFound();
  }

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
        prdDoneCount={prdData?.completeness.done.length ?? 0}
      />
    </div>
  );
}

