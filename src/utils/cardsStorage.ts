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
const LEGACY_MARKS_KEY = 'ce_fc_marks_v1';
const LEGACY_ENG_KEY = 'ce_eng_card_status_map';
const LEGACY_CLAIMED_KEY = 'ce_board_legacy_claimed_email_v1';

function keyFor(uid?: string): string {
  return uid ? `${KEY_PREFIX}_${uid}` : KEY_PREFIX;
}

function defaultActivity(): CardsActivity {
  return {
    activeTab: 'quiz',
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

function readLegacyMarksOnce(): Record<string, CardMark> {
  const out: Record<string, CardMark> = {};
  try {
    const rawEng = localStorage.getItem(LEGACY_ENG_KEY);
    if (rawEng) {
      const parsed = JSON.parse(rawEng) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        for (const [id, val] of Object.entries(parsed)) {
          if (val === 'known') out[id] = 'known';
          else if (val === 'learning' || val === 'review') out[id] = 'review';
        }
      }
    }
  } catch {
    // ignore
  }
  try {
    const rawMarks = localStorage.getItem(LEGACY_MARKS_KEY);
    if (rawMarks) {
      const parsed = JSON.parse(rawMarks) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        for (const [id, val] of Object.entries(parsed)) {
          if (val === 'known' || val === 'review') out[id] = val;
        }
      }
    }
  } catch {
    // ignore
  }
  return out;
}

export function loadCardsActivity(uid?: string): CardsActivity {
  const def = defaultActivity();
  let primary: Partial<CardsActivity> | null = null;
  try {
    const raw = localStorage.getItem(keyFor(uid));
    if (raw) primary = JSON.parse(raw) as Partial<CardsActivity>;
  } catch {
    primary = null;
  }

  let fallbackUnnamespaced: Partial<CardsActivity> | null = null;
  const claimedByOther = (() => {
    try {
      return Boolean(uid && localStorage.getItem(LEGACY_CLAIMED_KEY));
    } catch {
      return false;
    }
  })();

  if (uid && !claimedByOther) {
    try {
      const rawGlobal = localStorage.getItem(KEY_PREFIX);
      if (rawGlobal) fallbackUnnamespaced = JSON.parse(rawGlobal) as Partial<CardsActivity>;
    } catch {
      fallbackUnnamespaced = null;
    }
  }

  const legacyMarks = !claimedByOther ? readLegacyMarksOnce() : {};
  const mergedMarks: Record<string, CardMark> = {
    ...legacyMarks,
    ...(fallbackUnnamespaced?.marks ?? {}),
    ...(primary?.marks ?? {}),
  };

  const baseDeck = primary?.deckActivity ?? fallbackUnnamespaced?.deckActivity ?? def.deckActivity;

  return {
    ...def,
    ...(fallbackUnnamespaced ?? {}),
    ...(primary ?? {}),
    deckActivity: {
      ...def.deckActivity,
      ...baseDeck,
    },
    marks: mergedMarks,
    mcqActivity: primary?.mcqActivity ?? fallbackUnnamespaced?.mcqActivity ?? null,
    termCardsActivity: primary?.termCardsActivity ?? fallbackUnnamespaced?.termCardsActivity ?? null,
  };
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
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ce-study-data-dirty', { detail: { uid: uid || null } }));
    }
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
