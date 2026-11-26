import { describe, expect, it } from "vitest";
import {
  applyRotatedToken,
  getUnrevealableHintText,
  markTokenUnrevealable,
  resolveUnrevealableReason,
  type TokenRowState,
} from "@/lib/token-manager-state";

describe("TokenManager unrevealable state recovery", () => {
  it("maps 409 reveal conflict codes to unrevealable reasons and ignores transient errors", () => {
    expect(resolveUnrevealableReason(409, "LEGACY_TOKEN_UNRECOVERABLE")).toBe(
      "legacy",
    );
    expect(resolveUnrevealableReason(409, "DECRYPTION_FAILED")).toBe(
      "decryption_failed",
    );
    expect(resolveUnrevealableReason(409, "CONFLICT")).toBe(
      "decryption_failed",
    );
    expect(resolveUnrevealableReason(409, null)).toBe("decryption_failed");
    expect(resolveUnrevealableReason(429, "RATE_LIMITED")).toBeNull();
    expect(resolveUnrevealableReason(401, "UNAUTHORIZED")).toBeNull();
    expect(resolveUnrevealableReason(500, "INTERNAL_ERROR")).toBeNull();
  });

  it("marks only the failing token row as unrevealable with its reason", () => {
    const rows: TokenRowState[] = [
      { id: "tok-1", canReveal: true },
      { id: "tok-2", canReveal: true },
    ];
    const next = markTokenUnrevealable(rows, "tok-1", "decryption_failed");
    expect(next).toEqual([
      {
        id: "tok-1",
        canReveal: false,
        unrevealableReason: "decryption_failed",
      },
      { id: "tok-2", canReveal: true },
    ]);
  });

  it("clears unrevealableReason and restores canReveal=true after token rotation", () => {
    const rows: TokenRowState[] = [
      {
        id: "tok-1",
        canReveal: false,
        unrevealableReason: "decryption_failed",
      },
    ];
    const next = applyRotatedToken(rows, "tok-1", {
      id: "tok-1",
      canReveal: true,
    });
    expect(next).toEqual([
      { id: "tok-1", canReveal: true, unrevealableReason: undefined },
    ]);
  });

  it("returns distinct Indonesian hint copy for decryption failure vs legacy hash-only tokens", () => {
    expect(getUnrevealableHintText("decryption_failed")).toContain(
      "kunci server",
    );
    expect(getUnrevealableHintText("legacy")).toContain("versi lama");
    expect(getUnrevealableHintText(undefined)).toContain("versi lama");
  });
});

