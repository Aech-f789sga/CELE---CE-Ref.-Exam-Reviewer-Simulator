import type { Question, QuestionOption, SubjectArea } from '../types/exam';
import { TOPICS, topicCount } from './topicBanks';
import { readCachedTermBook, type TermBook, type TermItem } from '../services/formulaCards';
import type { RoomConfig } from './liveRoom';

/** Topics a room may draw from: keyed, and with something in them. */
export function playableTopics(): typeof TOPICS {
  return TOPICS.filter((t) => !t.keyPending && topicCount(t.id) > 0);
}

/** True when this topic cannot be scored, so a room must not use it. */
export function topicIsUnkeyed(topicId: string): boolean {
  const def = TOPICS.find((t) => t.id === topicId);
  return Boolean(def?.keyPending);
}

/**
 * How many definition decks a surprise term paper covers.
 *
 * The book has six decks, and a paper that drew from all of them would feel
 * like a general knowledge round rather than a study session. Three keeps the
 * paper focused while still being a surprise.
 */
export const SURPRISE_TERM_DECKS = 3;

/** Which board area a definition deck belongs to, for the item's badge. */
const TERM_SUBJECT: Record<string, SubjectArea> = {
  geotech: 'HPGE',
  hydraulics: 'HPGE',
  structural: 'PSAD',
  transport: 'MSTC',
  highway: 'MSTC',
  ports: 'MSTC',
  mstc: 'MSTC',
  hpge: 'HPGE',
  psad: 'PSAD',
};

/** The decks currently available, for the hub's picker. */
export function termDecks(): { id: string; name: string; count: number }[] {
  return readCachedTermBook()?.cats ?? [];
}

/** True once this device holds a term book, so the hub can say why it cannot. */
export function termBookReady(): boolean {
  return readCachedTermBook() !== null;
}

function shuffleItems<T>(items: T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickDistractors(it: TermItem, book: TermBook): string[] {
  const out: string[] = [];
  const seen = new Set([it.t]);

  const push = (candidate: TermItem | undefined) => {
    if (!candidate || out.length >= 3) return;
    if (seen.has(candidate.t)) return;
    seen.add(candidate.t);
    out.push(candidate.t);
  };

  for (const idx of it.near ?? []) push(book.items[idx]);
  if (out.length < 3) {
    for (const other of book.items) {
      if (other.cat === it.cat) push(other);
      if (out.length >= 3) break;
    }
  }
  if (out.length < 3) {
    for (const other of book.items) {
      push(other);
      if (out.length >= 3) break;
    }
  }
  return out;
}

function termQuestion(it: TermItem, book: TermBook): Question | null {
  const wrong = pickDistractors(it, book);
  if (wrong.length < 3) return null;

  const labels = ['A', 'B', 'C', 'D'] as const;
  const at = Math.abs(it.i) % 4;

  const options: QuestionOption[] = [];
  let next = 0;
  for (let i = 0; i < 4; i += 1) {
    options.push({ label: labels[i], text: i === at ? it.t : wrong[next++] });
  }

  const deckName = book.cats.find((c) => c.id === it.cat)?.name ?? it.cat;

  return {
    id: `term-${it.i}`,
    number: 1,
    subject: TERM_SUBJECT[it.cat] ?? 'MSTC',
    year: 0,
    month: 'May',
    category: deckName,
    text: `Which term matches this definition?\n\n“${it.d}”`,
    options,
    correctAnswer: labels[at],
    solution: { summary: '', steps: [], finalAnswer: it.t },
  };
}

export function drawTermQuestions(
  book: TermBook,
  deckIds: string[],
  count: number,
  rng: () => number,
): Question[] {
  const pool = book.items.filter((it) => deckIds.length === 0 || deckIds.includes(it.cat));
  const picked = shuffleItems(pool, rng).slice(0, Math.max(0, count));
  const out: Question[] = [];
  for (const it of picked) {
    const q = termQuestion(it, book);
    if (q) out.push(q);
  }
  return out.map((q, i) => ({ ...q, number: i + 1 }));
}

export function resolveTermQuestions(ids: string[], book: TermBook): Question[] | null {
  const byId = new Map(book.items.map((it) => [`term-${it.i}`, it]));
  const out: Question[] = [];
  for (const id of ids) {
    const it = byId.get(id);
    if (!it) return null;
    const q = termQuestion(it, book);
    if (!q) return null;
    out.push(q);
  }
  return out.map((q, i) => ({ ...q, number: i + 1 }));
}

export function buildTermRoomPaper(config: RoomConfig, rng: () => number = Math.random): Question[] {
  const book = readCachedTermBook();
  if (!book) return [];
  const deckIds = config.surprise
    ? shuffleItems(book.cats.map((c) => c.id), rng).slice(0, SURPRISE_TERM_DECKS)
    : config.termCats ?? [];
  return drawTermQuestions(book, deckIds, config.termCount ?? 0, rng);
}

export function resolveTermRoomQuestions(questionIds: string[]): Question[] | null {
  const book = readCachedTermBook();
  return book ? resolveTermQuestions(questionIds, book) : null;
}

export function expectedTermItemCount(config: RoomConfig): number {
  const book = readCachedTermBook();
  if (!book) return 0;
  const deckIds = config.surprise ? [] : config.termCats ?? [];
  const pool = book.items.filter((it) => deckIds.length === 0 || deckIds.includes(it.cat));
  return Math.min(Math.max(0, config.termCount ?? 0), pool.length);
}
