import { redirect } from "next/navigation";
import { ConnectPageClient } from "@/components/connect/ConnectPageClient";
import { AppHeader } from "@/components/layout/AppHeader";
import { listProjectsForUser } from "@/db/repositories/projects-repo";
import { listUserTokens } from "@/db/repositories/tokens-repo";
import { requireSession } from "@/lib/auth";

export default async function ConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string }>;
}) {
  const session = await requireSession();
  if (!session) {
    redirect("/login");
  }

  const params = await searchParams;
  const [tokens, projects] = await Promise.all([
    listUserTokens(session.user.id),
    listProjectsForUser(session.user.id, 50),
  ]);

  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.BETTER_AUTH_URL ??
    "http://localhost:3000";
  const mcpUrl = `${baseUrl.replace(/\/+$/, "")}/api/mcp`;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppHeader stage="idea" activeStep="idea" />
      <ConnectPageClient
        mcpUrl={mcpUrl}
        initialProjectId={params.projectId}
        initialTokens={tokens.map((t) => ({
          id: t.id,
          name: t.name,
          prefix: t.prefix,
          scopes: t.scopes,
          canReveal: t.canReveal,
          lastUsedAt: t.lastUsedAt ? t.lastUsedAt.toISOString() : null,
          revokedAt: t.revokedAt ? t.revokedAt.toISOString() : null,
          createdAt: t.createdAt.toISOString(),
        }))}
        projects={projects.map((p) => ({ id: p.id, title: p.title }))}
      />
    </div>
  );
}

