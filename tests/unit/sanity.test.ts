import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("VibeKit baseline tooling", () => {
  it("merges Tailwind classes cleanly with cn()", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });
});

