export type CardMark = 'known' | 'review';
export type DeckFilter = 'all' | 'unseen' | 'review' | 'known';

export interface McqQuizState {
  cat: string;
  order: number[];
  pos: number;
  score: { right: number; wrong: number };
  missed: number[];
  completed?: boolean;
  updatedAt?: string;
}

export interface TermCardsState {
  cat: string;
  queue: number[];
  qpos: number;
  known: number[];
  review: number[];
  dir: 'term' | 'def';
  updatedAt?: string;
}

export interface CardsActivity {
  activeTab: 'deck' | 'quiz' | 'glossary';
  quizMode: 'mcq' | 'cards';
  deckActivity: {
    cat: string;
    filter: DeckFilter;
    index: number;
    cardId?: string;
  };
  marks: Record<string, CardMark>;
  mcqActivity: McqQuizState | null;
  termCardsActivity: TermCardsState | null;
}

const KEY_PREFIX = 'ce_board_cards_activity_v1';

function keyFor(uid?: string): string {
  return uid ? `${KEY_PREFIX}_${uid}` : KEY_PREFIX;
}

function defaultActivity(): CardsActivity {
  return {
    activeTab: 'deck',
    quizMode: 'mcq',
    deckActivity: {
      cat: 'all',
      filter: 'all',
      index: 0,
    },
    marks: {},
    mcqActivity: null,
    termCardsActivity: null,
  };
}

export function loadCardsActivity(uid?: string): CardsActivity {
  try {
    const raw = localStorage.getItem(keyFor(uid));
    if (!raw) return defaultActivity();
    const parsed = JSON.parse(raw) as Partial<CardsActivity>;
    return {
      ...defaultActivity(),
      ...parsed,
      deckActivity: {
        ...defaultActivity().deckActivity,
        ...(parsed.deckActivity ?? {}),
      },
      marks: parsed.marks ?? {},
    };
  } catch {
    return defaultActivity();
  }
}

export function saveCardsActivity(partial: Partial<CardsActivity>, uid?: string): CardsActivity {
  const current = loadCardsActivity(uid);
  const next: CardsActivity = {
    ...current,
    ...partial,
    deckActivity: partial.deckActivity
      ? { ...current.deckActivity, ...partial.deckActivity }
      : current.deckActivity,
    marks: partial.marks ? { ...current.marks, ...partial.marks } : current.marks,
  };
  try {
    localStorage.setItem(keyFor(uid), JSON.stringify(next));
  } catch {
    // ignore storage limits
  }
  return next;
}

export function saveCardMark(cardId: string, mark: CardMark, uid?: string): void {
  const current = loadCardsActivity(uid);
  saveCardsActivity({ marks: { ...current.marks, [cardId]: mark } }, uid);
}

export function saveDeckPosition(
  cat: string,
  filter: DeckFilter,
  index: number,
  cardId?: string,
  uid?: string
): void {
  saveCardsActivity(
    {
      deckActivity: {
        cat,
        filter,
        index,
        cardId,
      },
    },
    uid
  );
}

export function saveMcqQuizState(state: McqQuizState, uid?: string): void {
  saveCardsActivity({ quizMode: 'mcq', mcqActivity: state }, uid);
}

export function resetMcqQuizSession(uid?: string): void {
  saveCardsActivity({ mcqActivity: null }, uid);
}

export function saveTermCardsState(state: TermCardsState, uid?: string): void {
  saveCardsActivity({ quizMode: 'cards', termCardsActivity: state }, uid);
}

export function resetTermCardsSession(uid?: string): void {
  saveCardsActivity({ termCardsActivity: null }, uid);
}
