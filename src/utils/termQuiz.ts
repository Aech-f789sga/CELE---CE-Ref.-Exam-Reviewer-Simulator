import type { TermItem } from '../services/formulaCards';

export type TermFilter = 'all' | 'unseen' | 'review' | 'known';
export type TermStatus = Exclude<TermFilter, 'all'>;

/**
 * Plural-insensitive canonical key for term distractor deduplication.
 * Ensures plural twins (e.g. "Dolphin" / "Dolphins", "Flow Net" / "Flow Nets")
 * never appear together as answer choices.
 */
export function optionKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
      if (w.length > 4 && /(ses|xes|ches|shes)$/.test(w)) return w.slice(0, -2);
      if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
      return w;
    })
    .join(' ');
}

export function shuffleArray<T>(input: readonly T[]): T[] {
  const copy = [...input];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Builds 4 shuffled multiple-choice term labels for `items[currentIdx]`:
 * draws from `near` confusion candidates first, then falls back to the same
 * category, then any category if needed — always deduplicating by `optionKey`
 * so plural/singular twins cannot coexist.
 */
export function buildTermMcqOptions(items: readonly TermItem[], currentIdx: number): string[] {
  const current = items[currentIdx];
  if (!current) return [];

  const pickedTitles: string[] = [current.t];
  const seen = new Set<string>([optionKey(current.t)]);

  const tryAdd = (candidate: TermItem | undefined) => {
    if (!candidate || !candidate.t || pickedTitles.length >= 4) return;
    const key = optionKey(candidate.t);
    if (!key || seen.has(key)) return;
    seen.add(key);
    pickedTitles.push(candidate.t);
  };

  // Resolve `near` indices against either array index or `item.i`
  const byItemId = new Map<number, TermItem>();
  for (const item of items) {
    byItemId.set(item.i, item);
  }

  for (const nearIdx of shuffleArray(current.near ?? [])) {
    if (pickedTitles.length >= 4) break;
    const candidate = items[nearIdx]?.i === nearIdx ? items[nearIdx] : byItemId.get(nearIdx) ?? items[nearIdx];
    tryAdd(candidate);
  }

  if (pickedTitles.length < 4) {
    const sameCat = shuffleArray(items.filter((it, idx) => idx !== currentIdx && it.cat === current.cat));
    for (const candidate of sameCat) {
      if (pickedTitles.length >= 4) break;
      tryAdd(candidate);
    }
  }

  if (pickedTitles.length < 4) {
    const anyOther = shuffleArray(items.filter((_, idx) => idx !== currentIdx));
    for (const candidate of anyOther) {
      if (pickedTitles.length >= 4) break;
      tryAdd(candidate);
    }
  }

  return shuffleArray(pickedTitles);
}

export function getTermStatus(
  idx: number,
  known: ReadonlySet<number>,
  review: ReadonlySet<number>
): TermStatus {
  if (known.has(idx)) return 'known';
  if (review.has(idx)) return 'review';
  return 'unseen';
}

export function filterTermPool(
  items: readonly TermItem[],
  cat: string,
  filter: TermFilter,
  known: ReadonlySet<number>,
  review: ReadonlySet<number>
): number[] {
  const out: number[] = [];
  for (let idx = 0; idx < items.length; idx += 1) {
    const item = items[idx];
    if (cat !== 'all' && item.cat !== cat) continue;
    if (filter !== 'all' && getTermStatus(idx, known, review) !== filter) continue;
    out.push(idx);
  }
  return out;
}

/**
 * Keeps a filtered quiz or flashcard queue aligned with status changes just made
 * (e.g. answering correctly drains items out of `review` or `unseen`).
 */
export function pruneFilteredQueue(
  queue: readonly number[],
  pos: number,
  filter: TermFilter,
  known: ReadonlySet<number>,
  review: ReadonlySet<number>,
  advance: boolean
): { queue: number[]; pos: number } {
  if (filter === 'all') {
    if (!queue.length) return { queue: [], pos: 0 };
    const nextPos = advance ? (pos + 1) % queue.length : Math.min(pos, queue.length - 1);
    return { queue: [...queue], pos: nextPos };
  }

  const cur = queue[pos];
  const keep = queue.filter((idx) => getTermStatus(idx, known, review) === filter);
  if (!keep.length) return { queue: [], pos: 0 };

  const at = keep.indexOf(cur);
  const nextPos =
    at >= 0 ? (advance ? (at + 1) % keep.length : at) : Math.min(Math.max(0, pos), keep.length - 1);
  return { queue: keep, pos: nextPos };
}

export function getTermFilterEmptyMessage(filter: TermFilter): string {
  if (filter === 'review') {
    return "Nothing left in the review pile. Miss a few answers or tap Don't know and they will show up here.";
  }
  if (filter === 'known') {
    return 'No terms marked as known yet. Answer some correctly, or tap Know on a flashcard.';
  }
  if (filter === 'unseen') {
    return 'You have already been through every term in this deck.';
  }
  return 'No terms in this deck.';
}
