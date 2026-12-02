/**
 * Turning a room's configuration into the actual paper.
 *
 * The config stores an *intent* — "a 20-item drill over these topics", or
 * "some paper from PSAD · Besavilla" — and this resolves it to concrete
 * questions exactly once, when the host presses Start. Every player then reads
 * the resulting ids off the room document, so nobody can draw a different paper
 * by starting at a slightly different moment.
 *
 * ## Why unkeyed topics are excluded
 *
 * A Versus match compares two scores, and a Co-op match compares a team's score
 * against a band. Both need a number, and `summariseScore` returns `null` when
 * every item on the paper is unkeyed. Including Physics — which still has no
 * printed key — would let a host open a room that cannot produce a result at
 * all, so unkeyed topics are filtered out of the picker and out of the surprise
 * draw. The bank knows which ones those are; this reads that flag rather than
 * keeping a second list that could drift.
 */
import type { ExamMonth, Question, QuestionOption, ReferenceSource, SubjectArea } from '../types/exam';
import { getQuestionsForExam, hasExamData, ALL_MONTHS, ALL_YEARS } from './questionBankManager';
import { pickTopicQuestions, TOPIC_QUESTIONS, TOPICS, topicCount, type TopicQuota } from './topicBanks';
import { resolveQuestionsById } from './liveSession';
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

/** Every paper that actually has questions, for the sitting picker. */
export function availablePapers(
  subject: SubjectArea,
  source: ReferenceSource
): { year: number; month: ExamMonth }[] {
  const out: { year: number; month: ExamMonth }[] = [];
  for (const year of ALL_YEARS) {
    for (const month of ALL_MONTHS) {
      if (hasExamData(subject, year, month, source)) out.push({ year, month });
    }
  }
  return out;
}

/**
 * How many topics a surprise drill covers.
 *
 * Three is the smallest number that still feels random without being a lottery:
 * one topic is just a normal drill with the choice taken away, and five makes
 * a paper so wide that the co-op majority is spread across too few items per
 * topic to matter.
 */
const SURPRISE_TOPIC_COUNT = 3;

/**
 * How many definition decks a surprise term paper covers.
 *
 * The book has six decks, and a paper that drew from all of them would feel
 * like a general knowledge round rather than a study session. Three keeps the
 * paper focused while still being a surprise.
 */
const SURPRISE_TERM_DECKS = 3;

/* -------------------------------------------------------------------------- */
/* term quiz rooms                                                            */
/* -------------------------------------------------------------------------- */

/** Which board area a definition deck belongs to, for the item's badge. */
const TERM_SUBJECT: Record<string, SubjectArea> = {
  geotech: 'HPGE',
  hydraulics: 'HPGE',
  structural: 'PSAD',
  transport: 'MSTC',
  highway: 'MSTC',
  ports: 'MSTC',
};

/** The decks currently available, for the hub's picker. */
export function termDecks(): { id: string; name: string; count: number }[] {
  return readCachedTermBook()?.cats ?? [];
}

/** True once this device holds a term book, so the hub can say why it cannot. */
export function termBookReady(): boolean {
  return readCachedTermBook() !== null;
}

/**
 * Three wrong terms for one definition.
 *
 * Deliberately deterministic — same item, same three distractors, every time.
 * A room stores only the item ids, and every player rebuilds the paper from
 * them, so anything random here would hand two players different choices for
 * the same item and mis-score the match.
 *
 * `near` is the book's own list of related items in the same deck, which is
 * what makes the distractors plausible rather than absurd. The fallbacks exist
 * because a freshly split deck can leave an item with fewer than three
 * neighbours.
 */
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

/**
 * One definition turned into a multiple-choice item.
 *
 * The correct option's position is derived from the item's own index rather
 * than drawn at random, for the same reason the distractors are fixed: build
 * and resolve must agree without storing anything beyond the id.
 */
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

function drawTermQuestions(book: TermBook, deckIds: string[], count: number, rng: () => number): Question[] {
  const pool = book.items.filter((it) => deckIds.length === 0 || deckIds.includes(it.cat));
  const picked = shuffle(pool, rng).slice(0, Math.max(0, count));
  const out: Question[] = [];
  for (const it of picked) {
    const q = termQuestion(it, book);
    if (q) out.push(q);
  }
  return out.map((q, i) => ({ ...q, number: i + 1 }));
}

function resolveTermQuestions(ids: string[], book: TermBook): Question[] | null {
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

function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Resolve the config into a paper.
 *
 * Returns an empty array when the configuration cannot produce one — an empty
 * subject, a paper that was removed from the bank — so the caller can refuse to
 * start rather than opening a room on nothing.
 */
export function buildLivePaper(config: RoomConfig, rng: () => number = Math.random): Question[] {
  if (config.kind === 'terms') {
    const book = readCachedTermBook();
    if (!book) return [];
    const deckIds = config.surprise
      ? shuffle(book.cats.map((c) => c.id), rng).slice(0, SURPRISE_TERM_DECKS)
      : config.termCats ?? [];
    return drawTermQuestions(book, deckIds, config.termCount ?? 0, rng);
  }

  if (config.kind === 'drill') {
    const pool = playableTopics();
    if (pool.length === 0) return [];

    let chosen: string[];
    if (config.surprise) {
      chosen = shuffle(pool.map((t) => t.id), rng).slice(0, SURPRISE_TOPIC_COUNT);
    } else {
      // Honour the host's order, and drop anything unkeyed that slipped in.
      chosen = config.topicIds.filter((id) => pool.some((t) => t.id === id));
    }
    if (chosen.length === 0) return [];

    const quotas: Record<string, TopicQuota> = {};
    for (const id of chosen) quotas[id] = config.perTopic;

    // No difficulty weighting here: the weight is the *learner's* own rating, and
    // a shared paper has many learners. A uniform draw is the only one that is
    // fair to everyone at the table.
    return pickTopicQuestions(quotas, rng);
  }

  if (config.surprise) {
    const papers = availablePapers(config.subject, config.source);
    if (papers.length === 0) return [];
    const pick = papers[Math.floor(rng() * papers.length)];
    return getQuestionsForExam(config.subject, pick.year, pick.month, config.source);
  }

  return getQuestionsForExam(config.subject, config.year, config.month, config.source);
}

/**
 * Resolve a room's stored ids back into questions.
 *
 * `null` means the bank no longer matches the room — an id that has since been
 * renumbered or removed. That is a real answer, not an error: the caller must
 * refuse to render a *different* paper rather than score answers against one.
 */
export function resolveRoomQuestions(room: {
  questionIds: string[];
  config: Pick<RoomConfig, 'kind' | 'subject' | 'source'>;
}): Question[] | null {
  if (room.config.kind === 'terms') {
    const book = readCachedTermBook();
    return book ? resolveTermQuestions(room.questionIds, book) : null;
  }
  if (room.config.kind === 'drill') {
    return resolveQuestionsById(room.questionIds, TOPIC_QUESTIONS);
  }
  // A sitting's year and month may have been randomised at start, so the pool is
  // every paper for the chosen area and source rather than the one in the config.
  const pool: Question[] = [];
  for (const p of availablePapers(room.config.subject, room.config.source)) {
    pool.push(...getQuestionsForExam(room.config.subject, p.year, p.month, room.config.source));
  }
  return resolveQuestionsById(room.questionIds, pool);
}

/**
 * How many items a configuration would draw, for the lobby's summary line.
 *
 * Deliberately approximate for a surprise paper: the host has not chosen which
 * one yet, so the honest answer is the size of a typical paper rather than a
 * number that would change the moment they press Start.
 */
export function expectedItemCount(config: RoomConfig): number {
  if (config.kind === 'terms') {
    const book = readCachedTermBook();
    if (!book) return 0;
    const deckIds = config.surprise ? [] : config.termCats ?? [];
    const pool = book.items.filter((it) => deckIds.length === 0 || deckIds.includes(it.cat));
    return Math.min(Math.max(0, config.termCount ?? 0), pool.length);
  }
  if (config.kind === 'drill') {
    const topics = config.surprise
      ? playableTopics().slice(0, SURPRISE_TOPIC_COUNT)
      : playableTopics().filter((t) => config.topicIds.includes(t.id));
    return topics.reduce((sum, t) => sum + Math.min(config.perTopic, topicCount(t.id)), 0);
  }
  if (config.surprise) {
    const papers = availablePapers(config.subject, config.source);
    if (papers.length === 0) return 0;
    return getQuestionsForExam(config.subject, papers[0].year, papers[0].month, config.source).length;
  }
  return getQuestionsForExam(config.subject, config.year, config.month, config.source).length;
}
