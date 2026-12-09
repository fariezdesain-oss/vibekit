import { RegisterForm } from "@/components/auth/RegisterForm";
import { BrandLogo } from "@/components/layout/BrandLogo";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const nextUrl = typeof params.next === "string" ? params.next : "/app";

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-12">
      <div className="mb-5 sm:mb-6">
        <BrandLogo href="/" size="lg" />
      </div>
      <RegisterForm nextUrl={nextUrl} />
    </div>
  );
}

