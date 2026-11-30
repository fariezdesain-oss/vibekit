import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SessionExpiredModal } from "@/components/layout/SessionExpiredModal";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { requireSession } from "@/lib/auth";
import { buildSessionExpiredLoginPath } from "@/lib/auth-guard";

async function readCurrentPath(fallback: string): Promise<string> {
  try {
    const reqHeaders = await headers();
    return reqHeaders.get("x-vk-pathname") ?? fallback;
  } catch {
    return fallback;
  }
}

export default async function DesignKitLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  if (!session) {
    const currentPath = await readCurrentPath("/designkit");
    redirect(buildSessionExpiredLoginPath(currentPath));
  }

  return (
    <QueryProvider>
      <SessionExpiredModal />
      {children}
    </QueryProvider>
  );
}
