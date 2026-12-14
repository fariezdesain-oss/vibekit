import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { getOptionalSession } from "@/lib/auth";
import { sanitizePostLoginRedirect } from "@/lib/auth-guard";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const params = await searchParams;
  const nextUrl = typeof params.next === "string" ? params.next : "/app";
  const reason = typeof params.reason === "string" ? params.reason : undefined;
  const safeNext = sanitizePostLoginRedirect(nextUrl);

  if (reason !== "session_expired") {
    const session = await getOptionalSession();
    if (session?.user) {
      redirect(safeNext);
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-background px-4 pt-10 pb-[calc(6rem+env(safe-area-inset-bottom))] md:py-12">
      <div className="mb-5 sm:mb-6">
        <BrandLogo href="/" size="lg" />
      </div>
      <LoginForm nextUrl={nextUrl} reason={reason} />
    </main>
  );
}
