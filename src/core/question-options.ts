export const QUESTION_OPTIONS_MIN = 2;
export const QUESTION_OPTIONS_MAX = 30;
export const QUESTION_OPTION_LABEL_MAX_LENGTH = 40;
export const QUESTION_OPTION_DESCRIPTION_MIN_LENGTH = 10;
export const QUESTION_OPTION_DESCRIPTION_MAX_LENGTH = 280;
export const QUESTION_ANSWER_MAX_ITEMS = 50;

export interface QuestionOptionItem {
  label: string;
  description?: string;
}

export type QuestionOptionStored = string | QuestionOptionItem;

/**
 * Normalizes a legacy string or structured `{ label, description }` option into a clean item.
 */
export function normalizeQuestionOption(
  raw: QuestionOptionStored,
): QuestionOptionItem | null {
  if (typeof raw === "string") {
    const label = raw.trim();
    return label ? { label } : null;
  }

  const label = typeof raw.label === "string" ? raw.label.trim() : "";
  if (!label) {
    return null;
  }

  const description =
    typeof raw.description === "string" ? raw.description.trim() : "";

  return description ? { label, description } : { label };
}

/**
 * Normalizes a nullable list of stored question options, dropping blank entries.
 */
export function normalizeQuestionOptions(
  raw: readonly QuestionOptionStored[] | null | undefined,
): QuestionOptionItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const items: QuestionOptionItem[] = [];
  for (const entry of raw) {
    const normalized = normalizeQuestionOption(entry);
    if (normalized) {
      items.push(normalized);
    }
  }
  return items;
}

/**
 * Extracts normalized label strings from legacy or structured question options.
 */
export function extractQuestionOptionLabels(
  raw: readonly QuestionOptionStored[] | null | undefined,
): string[] {
  return normalizeQuestionOptions(raw).map((item) => item.label);
}

/**
 * Returns `{ label, description }` details in answer order for selected options that have descriptions.
 */
export function findSelectedOptionDetails(
  raw: readonly QuestionOptionStored[] | null | undefined,
  answerValue: string | string[] | null | undefined,
): Array<{ label: string; description: string }> {
  if (answerValue === null || answerValue === undefined) {
    return [];
  }

  const normalized = normalizeQuestionOptions(raw);
  if (normalized.length === 0) {
    return [];
  }

  const descriptionByLabel = new Map<string, string>();
  for (const item of normalized) {
    if (item.description) {
      descriptionByLabel.set(item.label, item.description);
    }
  }
  if (descriptionByLabel.size === 0) {
    return [];
  }

  const chosen = Array.isArray(answerValue) ? answerValue : [answerValue];
  const details: Array<{ label: string; description: string }> = [];
  const seen = new Set<string>();

  for (const entry of chosen) {
    const label = typeof entry === "string" ? entry.trim() : "";
    if (!label || seen.has(label)) {
      continue;
    }
    const description = descriptionByLabel.get(label);
    if (description) {
      seen.add(label);
      details.push({ label, description });
    }
  }

  return details;
}
