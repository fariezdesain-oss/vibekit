/**
 * Awaits a Drizzle select query with `FOR UPDATE` row locking when supported at
 * runtime, while falling back cleanly for unit-test mocks that omit `.for()`.
 */
export async function awaitForUpdate<T>(
  query: Promise<T[]> & { for?: (mode: "update") => Promise<T[]> },
): Promise<T[]> {
  if (typeof query.for === "function") {
    return query.for("update");
  }
  return query;
}

/**
 * Awaits a Drizzle select query with `FOR KEY SHARE` row locking when supported
 * at runtime, allowing concurrent child-row `SKIP LOCKED` claims without
 * blocking on an exclusive parent lock while still preventing parent deletion.
 */
export async function awaitForKeyShare<T>(
  query: Promise<T[]> & { for?: (mode: "key share") => Promise<T[]> },
): Promise<T[]> {
  if (typeof query.for === "function") {
    return query.for("key share");
  }
  return query;
}

/**
 * Checks whether a thrown error represents a PostgreSQL unique-constraint
 * violation (`23505`), either directly or via Drizzle's `cause`.
 */
export function isPgUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const record = error as { code?: unknown; cause?: unknown };
  if (record.code === "23505") {
    return true;
  }
  if (record.cause && typeof record.cause === "object") {
    return (record.cause as { code?: unknown }).code === "23505";
  }
  return false;
}

