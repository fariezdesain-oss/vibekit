const ID_SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

const WIB_OFFSET_MS = 7 * 3_600_000;

function toWibDate(value: string | Date): Date | null {
  const parsed = value instanceof Date ? value : new Date(value);
  const ms = parsed.getTime();
  if (Number.isNaN(ms)) {
    return null;
  }
  return new Date(ms + WIB_OFFSET_MS);
}

/**
 * Formats a date deterministically in WIB (UTC+7) to prevent Node vs browser ICU hydration mismatches.
 */
export function formatDateId(value: string | Date): string {
  const wib = toWibDate(value);
  if (!wib) {
    return "-";
  }
  const day = wib.getUTCDate();
  const month = ID_SHORT_MONTHS[wib.getUTCMonth()];
  const year = wib.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Formats a date and time deterministically in WIB (UTC+7) to prevent Node vs browser ICU hydration mismatches.
 */
export function formatDateTimeId(value: string | Date): string {
  const wib = toWibDate(value);
  if (!wib) {
    return "-";
  }
  const day = wib.getUTCDate();
  const month = ID_SHORT_MONTHS[wib.getUTCMonth()];
  const year = wib.getUTCFullYear();
  const hours = String(wib.getUTCHours()).padStart(2, "0");
  const minutes = String(wib.getUTCMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hours}.${minutes} WIB`;
}
