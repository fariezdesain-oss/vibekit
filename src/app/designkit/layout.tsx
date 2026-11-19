import { redirect } from "next/navigation";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { requireSession } from "@/lib/auth";

export default async function DesignKitLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();
  if (!session) {
    redirect("/login");
  }

  return <QueryProvider>{children}</QueryProvider>;
}

