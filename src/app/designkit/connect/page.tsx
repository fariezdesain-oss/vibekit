import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DesignConnectClient } from "@/components/design/DesignConnectClient";
import { DesignHeader } from "@/components/design/DesignHeader";
import {
  hasUserConnectedScope,
  listUserTokens,
} from "@/db/repositories/tokens-repo";
import { isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { normalizeAppOrigin } from "@/lib/mcp-harness-guides";

export default async function DesignKitConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ projectId?: string }>;
}) {
  const session = await requireSession();
  if (!session) redirect("/login");

  const [{ projectId: rawProjectId }, reqHeaders, tokens, hasConnected] =
    await Promise.all([
      searchParams,
      headers(),
      listUserTokens(session.user.id),
      hasUserConnectedScope(session.user.id, "designkit"),
    ]);
  const projectId =
    rawProjectId && isValidUuid(rawProjectId) ? rawProjectId : undefined;

  const host = reqHeaders.get("host") ?? "localhost:3000";
  const proto = reqHeaders.get("x-forwarded-proto") ?? "http";
  const appOrigin = normalizeAppOrigin(
    process.env.NEXT_PUBLIC_APP_URL ??
      process.env.BETTER_AUTH_URL ??
      `${proto}://${host}`,
  );

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <DesignHeader projectId={projectId} />
      <DesignConnectClient
        appOrigin={appOrigin}
        projectId={projectId}
        hasDesignKitConnected={hasConnected}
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
      />
    </div>
  );
}

