import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";

export default async function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireSession();
  if (!session) {
    redirect("/login");
  }

  return <div className="min-h-screen flex flex-col bg-background">{children}</div>;
}

