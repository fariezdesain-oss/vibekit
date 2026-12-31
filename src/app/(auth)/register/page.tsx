import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { getOptionalSession } from "@/lib/auth";
import { sanitizePostLoginRedirect } from "@/lib/auth-guard";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const nextUrl = typeof params.next === "string" ? params.next : "/app";
  const safeNext = sanitizePostLoginRedirect(nextUrl);

  const session = await getOptionalSession({ disableCookieCache: true });
  if (session?.user) {
    redirect(safeNext);
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-background px-4 pt-10 pb-[calc(6rem+env(safe-area-inset-bottom))] md:py-12">
      <div className="mb-5 sm:mb-6">
        <BrandLogo href="/" size="lg" />
      </div>
      <RegisterForm nextUrl={nextUrl} />
    </main>
  );
}

