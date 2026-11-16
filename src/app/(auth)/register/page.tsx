import { RegisterForm } from "@/components/auth/RegisterForm";
import { BrandLogo } from "@/components/layout/BrandLogo";

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-12">
      <div className="mb-6">
        <BrandLogo href="/" />
      </div>
      <RegisterForm />
    </div>
  );
}

