import type { DiscussionPost } from '../types';

/**
 * Extracts a numeric epoch timestamp from a discussion post's date and ID.
 * Supports `YYYY-MM-DD`, full ISO timestamps, and `d-<epochMs>` IDs so
 * multiple updates posted on the same day always sort newest-first.
 */
export function getDiscussionSortRank(post: Pick<DiscussionPost, 'id' | 'date'>): {
  dayMs: number;
  exactMs: number;
} {
  const rawDate = (post.date || '').trim();
  let dayMs = 0;
  let exactMs = 0;

  if (rawDate) {
    const parsed = Date.parse(rawDate);
    if (!Number.isNaN(parsed)) {
      const hasTime = rawDate.includes('T') || rawDate.includes(':');
      if (hasTime) {
        const d = new Date(parsed);
        dayMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
        exactMs = parsed;
      } else {
        dayMs = parsed;
      }
    }
  }

  const idMatch = /^d-(\d{10,})/.exec((post.id || '').trim());
  if (idMatch) {
    const idMs = Number(idMatch[1]);
    if (Number.isFinite(idMs)) {
      if (idMs > exactMs) {
        exactMs = idMs;
      }
      if (dayMs === 0) {
        const d = new Date(idMs);
        dayMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
      }
    }
  }

  return { dayMs, exactMs };
}

/**
 * Returns a new array of discussion posts ordered newest-at-top.
 */
export function sortDiscussionsNewestFirst<T extends Pick<DiscussionPost, 'id' | 'date'>>(
  posts: readonly T[]
): T[] {
  return [...posts].sort((a, b) => {
    const ra = getDiscussionSortRank(a);
    const rb = getDiscussionSortRank(b);

    if (rb.dayMs !== ra.dayMs) {
      return rb.dayMs - ra.dayMs;
    }
    if (rb.exactMs !== ra.exactMs) {
      return rb.exactMs - ra.exactMs;
    }
    return (b.id || '').localeCompare(a.id || '');
  });
}
