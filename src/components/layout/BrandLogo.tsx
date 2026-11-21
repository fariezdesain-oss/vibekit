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
        className="flex h-6 w-6 sm:h-8 sm:w-8 items-center justify-center rounded-[7px] sm:rounded-[10px] bg-accent/15 border border-accent/40 text-accent"
        aria-hidden="true"
      >
        <svg
          className="h-3.5 w-3.5 sm:h-[18px] sm:w-[18px]"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M4 7.5L12 3L20 7.5V16.5L12 21L4 16.5V7.5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 11.5L11.5 14.5L16 9.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="text-sm sm:text-base">VibeKit</span>
    </Link>
  );
}

