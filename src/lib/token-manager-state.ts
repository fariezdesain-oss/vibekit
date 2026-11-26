export type TokenUnrevealableReason = "legacy" | "decryption_failed";

export interface TokenRowState {
  id: string;
  canReveal?: boolean;
  unrevealableReason?: TokenUnrevealableReason;
}

/**
 * Maps an HTTP error response from `/api/app/tokens/[id]/reveal` to a recovery reason,
 * returning null for transient errors so rows are not locked behind rotation.
 */
export function resolveUnrevealableReason(
  status: number,
  errorCode?: string | null,
): TokenUnrevealableReason | null {
  if (status !== 409) {
    return null;
  }
  if (errorCode === "LEGACY_TOKEN_UNRECOVERABLE") {
    return "legacy";
  }
  return "decryption_failed";
}

/**
 * Marks a single token row as non-revealable with the reason why reveal failed.
 */
export function markTokenUnrevealable<T extends TokenRowState>(
  tokens: readonly T[],
  tokenId: string,
  reason: TokenUnrevealableReason,
): T[] {
  return tokens.map((item) =>
    item.id === tokenId
      ? { ...item, canReveal: false, unrevealableReason: reason }
      : item,
  );
}

/**
 * Replaces a rotated token row and clears any previous unrevealable error state.
 */
export function applyRotatedToken<T extends TokenRowState>(
  tokens: readonly T[],
  tokenId: string,
  updatedToken: T,
): T[] {
  return tokens.map((item) =>
    item.id === tokenId
      ? {
          ...updatedToken,
          canReveal: updatedToken.canReveal ?? true,
          unrevealableReason: undefined,
        }
      : item,
  );
}

/**
 * Returns user-facing Indonesian guidance explaining why a token row requires rotation.
 */
export function getUnrevealableHintText(
  reason?: TokenUnrevealableReason,
): string {
  if (reason === "decryption_failed") {
    return "Token terenkripsi tidak cocok dengan kunci server saat ini. Klik Buat Ulang agar token baru dapat dilihat dan disalin lagi kapan saja.";
  }
  return "Token versi lama (hanya hash). Klik Buat Ulang jika ingin token baru yang dapat dilihat dan disalin lagi kapan saja.";
}

