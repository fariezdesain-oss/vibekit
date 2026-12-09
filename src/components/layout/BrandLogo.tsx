import Link from "next/link";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
  svgClassName?: string;
}

export function BrandMark({ className, svgClassName }: BrandMarkProps) {
  return (
    <span
      className={cn(
        "flex items-center justify-center bg-surface border border-border shrink-0",
        className,
      )}
      aria-hidden="true"
    >
      <svg
        className={svgClassName}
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
          className="fill-logo-leg"
        />
      </svg>
    </span>
  );
}

interface BrandLogoProps {
  href?: string;
  className?: string;
  size?: "default" | "lg";
}

export function BrandLogo({
  href = "/",
  className,
  size = "default",
}: BrandLogoProps) {
  const isLg = size === "lg";

  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center text-foreground font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent rounded-md",
        isLg ? "gap-2.5 sm:gap-3" : "gap-2 sm:gap-2.5",
        className,
      )}
    >
      <BrandMark
        className={
          isLg
            ? "h-10 w-10 sm:h-11 sm:w-11 rounded-[10px] sm:rounded-[11px]"
            : "h-8 w-8 sm:h-9 sm:w-9 rounded-[8px] sm:rounded-[9px]"
        }
        svgClassName={isLg ? "h-6 w-6 sm:h-7 sm:w-7" : "h-5 w-5 sm:h-6 sm:w-6"}
      />
      <span className={isLg ? "text-xl sm:text-[22px]" : "text-base sm:text-[17px]"}>
        VibeKit
      </span>
    </Link>
  );
}

