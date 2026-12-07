import Link from "next/link";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  href?: string;
  className?: string;
}

export function BrandLogo({ href = "/", className }: BrandLogoProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-1.5 sm:gap-2.5 text-foreground font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent rounded-md",
        className,
      )}
    >
      <span
        className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-[7px] sm:rounded-[8px] bg-surface border border-border shrink-0"
        aria-hidden="true"
      >
        <svg
          className="h-5 w-5 sm:h-6 sm:w-6"
          viewBox="0 0 32 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M5.5 8 H10.3 L14.5 18.2 L18.7 8 H23.5 L16.8 24 H12.2 Z"
            className="fill-foreground"
          />
          <path
            d="M21.2 16.2 L26.8 24 H22.0 L19.4 20.1 Z"
            className="fill-accent"
          />
        </svg>
      </span>
      <span className="text-sm sm:text-base">VibeKit</span>
    </Link>
  );
}

