export const SPAM_TAG = 'Spam';

/**
 * Parses a ticket's `tags` field (array, JSON array string, or comma-separated string)
 * into a deduplicated array of trimmed tag strings.
 */
export const parseTicketTags = (tags: unknown): string[] => {
  if (!tags) return [];

  let rawItems: unknown[] = [];
  if (Array.isArray(tags)) {
    rawItems = tags;
  } else if (typeof tags === 'string') {
    const trimmed = tags.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      rawItems = Array.isArray(parsed) ? parsed : trimmed.split(',');
    } catch {
      rawItems = trimmed.split(',');
    }
  } else {
    return [];
  }

  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of rawItems) {
    const value = String(item ?? '').trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
};

export const isSpamTag = (tag?: string | null): boolean =>
  (tag || '').trim().toLowerCase() === 'spam';

export const hasTicketTag = (tags: unknown, targetTag: string): boolean => {
  const normalizedTarget = (targetTag || '').trim().toLowerCase();
  if (!normalizedTarget) return false;
  return parseTicketTags(tags).some(tag => tag.toLowerCase() === normalizedTarget);
};

export const isSpamTicket = (
  ticket?: { tags?: unknown; is_spam?: boolean; isSpam?: string | null } | null
): boolean =>
  String(ticket?.isSpam || '').trim().toUpperCase() === 'Y' ||
  Boolean(ticket?.is_spam) ||
  hasTicketTag(ticket?.tags, SPAM_TAG);
