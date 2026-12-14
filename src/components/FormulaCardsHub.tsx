import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Layers,
  BookOpen,
  Search,
  X,
  Check,
  ArrowLeft,
  ArrowRight,
  Shuffle,
  RotateCcw,
  Maximize2,
  ExternalLink,
  RefreshCw,
  CloudOff,
  CloudDownload,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertTriangle,
  Copy,
  ChevronRight,
  PanelRightOpen,
  MousePointerClick,
  HelpCircle,
  Sparkles,
  ListFilter,
  BookMarked,
  Lock,
  Heart,
  Award,
  Bookmark,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { ThemeConfig } from '../types/theme';
import {
  CARD_SITE,
  SOURCES,
  FormulaCard,
  FormulaDeck,
  TermBook,
  TermItem,
  fallbackImageUrl,
  formatSyncedAt,
  imageUrl,
  loadFormulaDeck,
  loadTermBook,
} from '../services/formulaCards';
import {
  loadCardsActivity,
  saveCardsActivity,
  saveCardMark,
  saveDeckPosition,
  saveMcqQuizState,
  resetMcqQuizSession,
  saveTermCardsState,
  resetTermCardsSession,
} from '../utils/cardsStorage';
import {
  buildTermMcqOptions,
  filterTermPool,
  getTermFilterEmptyMessage,
  getTermStatus,
  pruneFilteredQueue,
  shuffleArray,
  TermFilter,
} from '../utils/termQuiz';

type CardMark = 'known' | 'review';
const STUDY_RESTORED_EVENT = 'ce-study-records-restored';

/* -------------------------------------------------------------------------- */
/* theme helpers                                                              */
/* -------------------------------------------------------------------------- */

/** `#0e1334` -> `rgba(14, 19, 52, 0.72)` so panels can be frosted glass. */
function withAlpha(hex: string, alpha: number): string {
  const h = (hex || '').replace('#', '');
  if (h.length !== 6) return hex;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function glass(t: ThemeConfig, alpha = 0.72): React.CSSProperties {
  return {
    backgroundColor: withAlpha(t.bgCard, alpha),
    borderColor: t.border,
    backdropFilter: 'blur(22px) saturate(140%)',
    WebkitBackdropFilter: 'blur(22px) saturate(140%)',
    boxShadow: `0 18px 50px -28px ${withAlpha('#000000', 0.55)}, inset 0 1px 0 0 ${withAlpha('#ffffff', 0.06)}`,
  };
}

function softPanel(t: ThemeConfig): React.CSSProperties {
  return {
    backgroundColor: withAlpha(t.bgCardSubtle, 0.55),
    borderColor: withAlpha(t.border, 0.6),
  };
}

function chip(t: ThemeConfig, active: boolean): React.CSSProperties {
  return active
    ? { backgroundColor: t.accent, borderColor: t.accent, color: t.accentText }
    : { backgroundColor: 'transparent', borderColor: withAlpha(t.border, 0.75), color: t.textSecondary };
}

const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-0';

/* -------------------------------------------------------------------------- */
/* small shared pieces                                                        */
/* -------------------------------------------------------------------------- */

const Chip: React.FC<{
  active: boolean;
  onClick: () => void;
  t: ThemeConfig;
  children: React.ReactNode;
  count?: number;
  title?: string;
}> = ({ active, onClick, t, children, count, title }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    style={chip(t, active)}
    className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-all duration-200 hover:-translate-y-px ${focusRing}`}
  >
    <span className="whitespace-nowrap">{children}</span>
    {typeof count === 'number' && (
      <span
        className="ml-1.5 text-[10px] tabular-nums"
        style={{ opacity: active ? 0.75 : 0.6 }}
      >
        {count}
      </span>
    )}
  </button>
);

const GhostButton: React.FC<{
  onClick: () => void;
  t: ThemeConfig;
  children: React.ReactNode;
  title?: string;
  disabled?: boolean;
  active?: boolean;
}> = ({ onClick, t, children, title, disabled, active }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    disabled={disabled}
    style={
      active
        ? { backgroundColor: withAlpha(t.accent, 0.18), borderColor: t.accent, color: t.accent }
        : { backgroundColor: 'transparent', borderColor: withAlpha(t.border, 0.75), color: t.textSecondary }
    }
    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[12px] font-medium transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
  >
    {children}
  </button>
);

/* -------------------------------------------------------------------------- */
/* formula deck                                                               */
/* -------------------------------------------------------------------------- */

type DeckFilter = 'all' | 'unseen' | 'review' | 'known';

const DeckView: React.FC<{ deck: FormulaDeck; base: string; t: ThemeConfig }> = ({ deck, base, t }) => {
  const { user, profile, openAuthModal } = useAuth();
  const activeUser = profile || user;

  const requireAuth = (msg = 'Please sign in or create an account first to interact with formula cards.') => {
    if (!activeUser) {
      openAuthModal(msg);
      return false;
    }
    return true;
  };

  const initialSaved = useMemo(() => loadCardsActivity(activeUser?.uid), [activeUser?.uid]);

  const [cat, setCat] = useState<string>(() => initialSaved.deckActivity.cat || 'all');
  const [filter, setFilter] = useState<DeckFilter>(() => initialSaved.deckActivity.filter || 'all');
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(() => initialSaved.deckActivity.index || 0);
  const [flipped, setFlipped] = useState(false);
  const [marks, setMarks] = useState<Record<string, CardMark>>(() => initialSaved.marks || {});
  const [shuffled, setShuffled] = useState<FormulaCard[] | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [browseQuery, setBrowseQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const hasRestoredCard = useRef(false);
  const hydratedUidRef = useRef<string | undefined>(activeUser?.uid);
  const skipNextPosSaveRef = useRef(true);

  useEffect(() => {
    const hydrate = () => {
      const fresh = loadCardsActivity(activeUser?.uid);
      skipNextPosSaveRef.current = true;
      hasRestoredCard.current = false;
      setCat(fresh.deckActivity.cat || 'all');
      setFilter(fresh.deckActivity.filter || 'all');
      setIndex(fresh.deckActivity.index || 0);
      setMarks((prev) => ({ ...fresh.marks, ...(hydratedUidRef.current === activeUser?.uid ? prev : {}), ...fresh.marks }));
    };

    if (hydratedUidRef.current !== activeUser?.uid) {
      hydratedUidRef.current = activeUser?.uid;
      hydrate();
    }

    const onRestored = () => hydrate();
    window.addEventListener(STUDY_RESTORED_EVENT, onRestored);
    return () => window.removeEventListener(STUDY_RESTORED_EVENT, onRestored);
  }, [activeUser?.uid]);

  const catCards = useMemo(
    () => (cat === 'all' ? deck.cards : deck.cards.filter((c) => c.cat === cat)),
    [deck, cat],
  );

  const pool = useMemo(() => {
    const source = shuffled ?? catCards;
    const q = query.trim().toLowerCase();
    return source.filter((c) => {
      if (q && !(`${c.title} ${c.section}`.toLowerCase().includes(q))) return false;
      const mark = marks[c.id];
      if (filter === 'unseen') return !mark;
      if (filter === 'known') return mark === 'known';
      if (filter === 'review') return mark === 'review';
      return true;
    });
  }, [catCards, shuffled, query, filter, marks]);

  // Restore exact card position by ID on initial mount if saved
  useEffect(() => {
    if (!hasRestoredCard.current && pool.length > 0) {
      hasRestoredCard.current = true;
      const latest = loadCardsActivity(activeUser?.uid);
      if (latest.deckActivity.cardId) {
        const found = pool.findIndex((c) => c.id === latest.deckActivity.cardId);
        if (found >= 0) {
          setIndex(found);
          return;
        }
      }
      if (typeof latest.deckActivity.index === 'number' && latest.deckActivity.index < pool.length) {
        setIndex(latest.deckActivity.index);
      }
    }
  }, [pool, activeUser?.uid]);

  // Keep the cursor inside the pool whenever the filters change under it.
  useEffect(() => {
    setIndex((i) => (pool.length === 0 ? 0 : Math.min(i, pool.length - 1)));
  }, [pool.length]);

  useEffect(() => {
    setFlipped(false);
  }, [index, cat, filter, query]);

  // Warm the next crop so the flip never waits on the network.
  useEffect(() => {
    const upcoming = pool[(index + 1) % Math.max(1, pool.length)];
    if (!upcoming) return;
    const pre = new Image();
    pre.src = imageUrl(upcoming.img, base);
  }, [index, pool, base]);

  const card = pool[index] ?? null;

  // Persist current card position, category and filter
  useEffect(() => {
    if (skipNextPosSaveRef.current) {
      skipNextPosSaveRef.current = false;
      return;
    }
    if (pool.length === 0 && index === 0 && cat === 'all' && filter === 'all') return;
    saveDeckPosition(cat, filter, index, card?.id, activeUser?.uid);
  }, [cat, filter, index, card?.id, pool.length, activeUser?.uid]);

  const progress = useMemo(() => {
    let known = 0;
    let review = 0;
    catCards.forEach((c) => {
      if (marks[c.id] === 'known') known += 1;
      else if (marks[c.id] === 'review') review += 1;
    });
    return { total: catCards.length, known, review, unseen: catCards.length - known - review };
  }, [catCards, marks]);

  const goNext = useCallback(() => {
    if (!requireAuth()) return;
    if (pool.length === 0) return;
    setIndex((i) => (i + 1) % pool.length);
  }, [pool.length, activeUser]);

  const goPrev = useCallback(() => {
    if (!requireAuth()) return;
    if (pool.length === 0) return;
    setIndex((i) => (i - 1 + pool.length) % pool.length);
  }, [pool.length, activeUser]);

  const markCurrent = useCallback(
    (value: CardMark) => {
      if (!requireAuth('Please sign in or create an account first to mark card mastery.')) return;
      if (!card) return;
      setMarks((prev) => {
        const next = { ...prev, [card.id]: value };
        saveCardMark(card.id, value, activeUser?.uid);
        return next;
      });
      goNext();
    },
    [card, goNext, activeUser],
  );

  const toggleShuffle = useCallback(() => {
    if (!requireAuth()) return;
    if (shuffled) {
      setShuffled(null);
      setIndex(0);
      return;
    }
    const copy = [...catCards];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setShuffled(copy);
    setIndex(0);
  }, [catCards, shuffled, activeUser]);

  const jumpTo = useCallback(
    (target: FormulaCard) => {
      if (!requireAuth()) return;
      const list = cat === target.cat ? catCards : deck.cards.filter((c) => c.cat === target.cat);
      setCat(target.cat);
      setShuffled(null);
      setQuery('');
      setFilter('all');
      setBrowseOpen(false);
      setFlipped(false);
      // Defer so the category switch lands first, then point at the row.
      window.setTimeout(() => {
        const at = list.findIndex((c) => c.id === target.id);
        setIndex(at >= 0 ? at : 0);
      }, 0);
    },
    [cat, catCards, deck.cards, activeUser],
  );

  const copyLink = useCallback(async () => {
    if (!card) return;
    const url = `${CARD_SITE}/index.html#${card.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      window.prompt('Copy this link', url);
    }
  }, [card]);

  /* keyboard ------------------------------------------------------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;

      if (!activeUser) {
        if (['Space', 'ArrowRight', 'ArrowLeft', 'KeyK', 'KeyR', 'KeyS', 'KeyB'].includes(e.code)) {
          e.preventDefault();
          openAuthModal('Please sign in or create an account first to interact with formula cards.');
          return;
        }
      }

      if (zoomOpen) {
        if (e.key === 'Escape') setZoomOpen(false);
        return;
      }
      if (browseOpen && e.key === 'Escape') {
        setBrowseOpen(false);
        return;
      }

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          setFlipped((f) => !f);
          break;
        case 'ArrowRight':
          e.preventDefault();
          goNext();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          goPrev();
          break;
        case 'KeyK':
          markCurrent('known');
          break;
        case 'KeyR':
          markCurrent('review');
          break;
        case 'KeyS':
          toggleShuffle();
          break;
        case 'KeyB':
          setBrowseOpen((b) => !b);
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, markCurrent, toggleShuffle, zoomOpen, browseOpen, activeUser, openAuthModal]);

  /* browse drawer data --------------------------------------------------- */
  const browseGroups = useMemo(() => {
    const q = browseQuery.trim().toLowerCase();
    const rows = q
      ? deck.cards.filter((c) => `${c.title} ${c.section}`.toLowerCase().includes(q))
      : deck.cards;
    const byCat = new Map<string, Map<string, FormulaCard[]>>();
    rows.forEach((c) => {
      if (!byCat.has(c.cat)) byCat.set(c.cat, new Map());
      const sections = byCat.get(c.cat)!;
      if (!sections.has(c.section)) sections.set(c.section, []);
      sections.get(c.section)!.push(c);
    });
    return Array.from(byCat.entries()).map(([catId, sections]) => ({
      catId,
      name: deck.categories[catId]?.name ?? catId,
      sections: Array.from(sections.entries()),
    }));
  }, [deck, browseQuery]);

  const onImgError = (e: React.SyntheticEvent<HTMLImageElement>, path: string) => {
    const img = e.currentTarget;
    const current = img.dataset.base || base;
    const next = fallbackImageUrl(path, current);
    if (!next) return;
    img.dataset.base = SOURCES[SOURCES.indexOf(current) + 1] ?? current;
    img.src = next;
  };

  return (
    <div className="space-y-3">
      {/* Auth Requirement Notice Banner */}
      {!activeUser && (
        <div className="mx-auto w-full max-w-4xl rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg animate-in fade-in">
          <div className="flex items-center space-x-2.5">
            <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 shrink-0">
              <Lock className="w-4 h-4" />
            </span>
            <div>
              <span className="font-bold text-white block">Sign In to Interact with Formula Cards</span>
              <span className="text-[11px] text-slate-300">
                You must sign up or log in first to reveal formulas, flip cards, zoom, and track your study mastery.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openAuthModal('Please sign in or create an account first to interact with formula cards.')}
            className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shrink-0 cursor-pointer shadow-md transition-all"
          >
            Sign In / Register
          </button>
        </div>
      )}

      {/* reference indicator */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-[12px] shadow-sm"
        style={{
          backgroundColor: withAlpha(t.accent, 0.08),
          borderColor: withAlpha(t.accent, 0.28),
        }}
      >
        <div className="flex items-center gap-2">
          <div
            className="flex h-6 w-6 items-center justify-center rounded-lg"
            style={{ backgroundColor: withAlpha(t.accent, 0.2), color: t.accent }}
          >
            <Award className="h-3.5 w-3.5" />
          </div>
          <span className="text-slate-400 font-medium">Reference for Formula Cards:</span>
          <span className="font-bold tracking-tight" style={{ color: t.accent }}>
            ENGR. ALEAH PEARL JAVIER ONCE, RCE 2024
          </span>
        </div>
        <span className="text-[11px] text-slate-400 hidden sm:inline">
          Civil Engineering Licensure Examination Deck
        </span>
      </div>

      {/* deck switcher ---------------------------------------------------- */}
      <div className="flex flex-wrap items-center gap-2">
        <Chip active={cat === 'all'} onClick={() => { setCat('all'); setShuffled(null); setIndex(0); }} t={t} count={deck.cards.length}>
          All decks
        </Chip>
        {Object.entries(deck.categories).map(([id, meta]) => (
          <Chip
            key={id}
            active={cat === id}
            onClick={() => { setCat(id); setShuffled(null); setIndex(0); }}
            t={t}
            count={deck.cards.filter((c) => c.cat === id).length}
            title={meta.blurb}
          >
            {meta.short}
          </Chip>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <GhostButton onClick={() => {
            if (!requireAuth()) return;
            setBrowseOpen(true);
          }} t={t} title="Browse sections (B)">
            <PanelRightOpen className="h-3.5 w-3.5" />
            Browse
          </GhostButton>
          <GhostButton onClick={toggleShuffle} t={t} active={Boolean(shuffled)} title="Shuffle (S)">
            <Shuffle className="h-3.5 w-3.5" />
            {shuffled ? 'Shuffled' : 'Shuffle'}
          </GhostButton>
        </div>
      </div>

      {/* filters + search -------------------------------------------------- */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 rounded-full border p-1" style={{ borderColor: withAlpha(t.border, 0.6) }}>
          {([
            ['all', 'All', progress.total],
            ['unseen', 'Unseen', progress.unseen],
            ['review', 'Review', progress.review],
            ['known', 'Known', progress.known],
          ] as [DeckFilter, string, number][]).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              style={filter === id ? { backgroundColor: t.accent, color: t.accentText } : { color: t.textMuted }}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${focusRing}`}
            >
              {label}
              <span className="ml-1 opacity-60 tabular-nums">{count}</span>
            </button>
          ))}
        </div>

        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: t.textMuted }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search topics and sections…"
            className={`w-full rounded-full border py-2 pl-9 pr-8 text-[12px] outline-none transition-colors ${focusRing}`}
            style={{ backgroundColor: withAlpha(t.bgCardSubtle, 0.5), borderColor: withAlpha(t.border, 0.6), color: t.textPrimary }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1"
              style={{ color: t.textMuted }}
              aria-label="Clear search"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* progress rail ----------------------------------------------------- */}
      <div className="flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: withAlpha(t.border, 0.35) }}>
          <div className="flex h-full">
            <div className="h-full transition-all duration-500" style={{ width: `${(progress.known / (progress.total || 1)) * 100}%`, backgroundColor: '#34d399' }} />
            <div className="h-full transition-all duration-500" style={{ width: `${(progress.review / (progress.total || 1)) * 100}%`, backgroundColor: '#fb7185' }} />
          </div>
        </div>
        <span className="shrink-0 text-[11px] tabular-nums" style={{ color: t.textMuted }}>
          {progress.known + progress.review}/{progress.total} marked
        </span>
      </div>

      {/* the card ---------------------------------------------------------- */}
      {pool.length === 0 || !card ? (
        <div className="rounded-3xl border p-14 text-center" style={glass(t)}>
          <BookOpen className="mx-auto mb-3 h-10 w-10" style={{ color: t.textMuted }} />
          <h3 className="text-base font-semibold" style={{ color: t.textPrimary }}>
            Nothing in this view
          </h3>
          <p className="mt-1 text-[12px]" style={{ color: t.textMuted }}>
            {query ? 'No card matches that search.' : 'Every card here is already marked. Nice work.'}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <GhostButton onClick={() => { setFilter('all'); setQuery(''); }} t={t}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filters
            </GhostButton>
          </div>
        </div>
      ) : (
        <>
          <div className="mx-auto w-full max-w-4xl">
            <div style={{ perspective: '1800px' }}>
              <div
                className="relative w-full transition-transform duration-500 ease-out"
                style={{
                  aspectRatio: '16 / 10',
                  maxHeight: 'calc(100vh - 465px)',
                  minHeight: '280px',
                  transformStyle: 'preserve-3d',
                  transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                }}
              >
                {/* FRONT — topic title */}
                <button
                  type="button"
                  onClick={() => {
                    if (!activeUser) {
                      openAuthModal('Please sign in or create an account first to interact with formula cards and reveal formulas.');
                      return;
                    }
                    setFlipped(true);
                  }}
                  className={`absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[28px] border p-7 text-left transition-shadow ${focusRing}`}
                  style={{ ...glass(t, 0.82), backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
                >
                  <div
                    className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full opacity-40 blur-3xl"
                    style={{ backgroundColor: withAlpha(t.accent, 0.55) }}
                  />
                  <div className="relative flex items-start justify-between gap-4">
                    <span
                      className="rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]"
                      style={{ borderColor: withAlpha(t.border, 0.8), color: t.textMuted }}
                    >
                      {deck.categories[card.cat]?.short ?? card.cat}
                    </span>
                    <span className="text-[11px] tabular-nums" style={{ color: t.textMuted }}>
                      {index + 1} / {pool.length}
                    </span>
                  </div>

                  <div className="relative flex flex-1 flex-col items-center justify-center px-2 text-center">
                    <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.22em]" style={{ color: withAlpha(t.accent, 0.9) }}>
                      {card.section}
                    </div>
                    <h2
                      className="max-w-2xl text-balance text-2xl font-semibold leading-tight sm:text-3xl md:text-[34px]"
                      style={{ color: t.textPrimary, letterSpacing: '-0.02em' }}
                    >
                      {card.title}
                    </h2>
                  </div>

                  {activeUser ? (
                    <div className="relative flex flex-col items-center gap-1.5">
                      <div className="flex items-center justify-center gap-2 text-[11px]" style={{ color: t.textMuted }}>
                        <MousePointerClick className="h-3.5 w-3.5" />
                        Click or press <kbd className="rounded border px-1.5 py-0.5 text-[10px]" style={{ borderColor: withAlpha(t.border, 0.7) }}>Space</kbd> to reveal the formula
                      </div>
                      <div className="text-[10px] text-slate-400 font-medium">
                        Reference: <span className="text-slate-300 font-semibold">ENGR. ALEAH PEARL JAVIER ONCE, RCE 2024</span>
                      </div>
                    </div>
                  ) : (
                    <div className="relative mx-auto flex flex-col items-center gap-1.5">
                      <div className="flex items-center justify-center gap-2 text-[11px] font-semibold text-amber-300 bg-amber-500/15 py-1.5 px-4 rounded-full border border-amber-500/40 shadow-sm">
                        <Lock className="h-3.5 w-3.5" />
                        Click to sign in and reveal formula
                      </div>
                      <div className="text-[10px] text-slate-400 font-medium">
                        Reference: <span className="text-slate-300 font-semibold">ENGR. ALEAH PEARL JAVIER ONCE, RCE 2024</span>
                      </div>
                    </div>
                  )}
                </button>

                {/* BACK — the cropped formula */}
                <div
                  className="absolute inset-0 flex flex-col overflow-hidden rounded-[28px] border"
                  style={{
                    ...glass(t, 0.9),
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5" style={{ borderColor: withAlpha(t.border, 0.45) }}>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate text-[11px] font-semibold" style={{ color: t.textPrimary }}>
                        {card.title}
                      </span>
                      <span className="hidden md:inline rounded border px-1.5 py-0.5 text-[9px] font-medium text-slate-400" style={{ borderColor: withAlpha(t.border, 0.5) }}>
                        Ref: ENGR. ALEAH PEARL JAVIER ONCE, RCE 2024
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setZoomOpen(true)}
                        title="Zoom"
                        className="rounded-lg p-1.5 transition-colors hover:opacity-70"
                        style={{ color: t.textSecondary, backgroundColor: withAlpha(t.border, 0.22) }}
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlipped(false)}
                        title="Back to title"
                        className="rounded-lg p-1.5 transition-colors hover:opacity-70"
                        style={{ color: t.textSecondary, backgroundColor: withAlpha(t.border, 0.22) }}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    className="relative min-h-0 flex-1 overflow-hidden"
                    title="Click to zoom"
                  >
                    <img
                      src={imageUrl(card.img, base)}
                      alt={`${card.title} — ${card.section}`}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => onImgError(e, card.img)}
                      className="absolute inset-0 h-full w-full rounded-lg object-contain p-2 shadow-lg"
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* controls -------------------------------------------------------- */}
          <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <GhostButton onClick={goPrev} t={t} title="Previous (←)">
                <ArrowLeft className="h-3.5 w-3.5" />
              </GhostButton>
              <GhostButton onClick={goNext} t={t} title="Next (→)">
                <ArrowRight className="h-3.5 w-3.5" />
              </GhostButton>
              <GhostButton onClick={copyLink} t={t} title="Copy a shareable link to this card">
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Link'}
              </GhostButton>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => markCurrent('review')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[12px] font-semibold transition-all hover:-translate-y-px ${focusRing}`}
                style={{ borderColor: 'rgba(251,113,133,0.5)', backgroundColor: 'rgba(251,113,133,0.12)', color: '#fb7185' }}
                title="Still learning (R)"
              >
                <XCircle className="h-3.5 w-3.5" />
                Still learning
              </button>
              <button
                type="button"
                onClick={() => markCurrent('known')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[12px] font-semibold transition-all hover:-translate-y-px ${focusRing}`}
                style={{ borderColor: 'rgba(52,211,153,0.5)', backgroundColor: 'rgba(52,211,153,0.14)', color: '#34d399' }}
                title="Got it (K)"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Got it
              </button>
            </div>
          </div>
        </>
      )}

      {/* zoom lightbox ------------------------------------------------------ */}
      {zoomOpen && card && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(3,5,12,0.88)', backdropFilter: 'blur(10px)' }}
          onClick={() => setZoomOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            className="absolute right-5 top-5 rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/20"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="max-h-full w-full max-w-6xl text-center" onClick={(e) => e.stopPropagation()}>
            <img
              src={imageUrl(card.img, base)}
              alt={`${card.title} — ${card.section}`}
              onError={(e) => onImgError(e, card.img)}
              className="mx-auto max-h-[86vh] w-auto max-w-full rounded-2xl bg-white object-contain shadow-2xl"
            />
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[12px] text-white/70">
              <span>{deck.categories[card.cat]?.name ?? card.cat} · {card.section} · {card.title}</span>
              <span className="rounded border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white/90">
                Ref: ENGR. ALEAH PEARL JAVIER ONCE, RCE 2024
              </span>
            </div>
          </div>
        </div>
      )}

      {/* browse drawer ------------------------------------------------------ */}
      {browseOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/45" onClick={() => setBrowseOpen(false)} />
          <div
            className="relative flex h-full w-full max-w-md flex-col border-l"
            style={{ backgroundColor: withAlpha(t.bgCard, 0.96), borderColor: t.border, backdropFilter: 'blur(24px)' }}
          >
            <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: withAlpha(t.border, 0.45) }}>
              <div className="flex items-center gap-2">
                <BookMarked className="h-4 w-4" style={{ color: t.accent }} />
                <div>
                  <span className="text-sm font-semibold block leading-tight" style={{ color: t.textPrimary }}>
                    Browse sections
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    Ref: ENGR. ALEAH PEARL JAVIER ONCE, RCE 2024
                  </span>
                </div>
              </div>
              <button type="button" onClick={() => setBrowseOpen(false)} className="rounded-lg p-1.5 hover:opacity-70" style={{ color: t.textMuted }} aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: t.textMuted }} />
                <input
                  value={browseQuery}
                  onChange={(e) => setBrowseQuery(e.target.value)}
                  placeholder={`Filter all ${deck.cards.length.toLocaleString()} cards…`}
                  className={`w-full rounded-xl border py-2 pl-9 pr-3 text-[12px] outline-none ${focusRing}`}
                  style={{ backgroundColor: withAlpha(t.bgCardSubtle, 0.6), borderColor: withAlpha(t.border, 0.6), color: t.textPrimary }}
                />
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
              {browseGroups.length === 0 && (
                <p className="px-1 py-8 text-center text-[12px]" style={{ color: t.textMuted }}>
                  No card matches “{browseQuery}”.
                </p>
              )}
              {browseGroups.map((group) => (
                <div key={group.catId} className="mb-4">
                  <div className="sticky top-0 z-10 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: t.accent, backgroundColor: withAlpha(t.bgCard, 0.96) }}>
                    {group.name}
                  </div>
                  {group.sections.map(([section, rows]) => (
                    <div key={section} className="mb-2">
                      <div className="px-1 py-1 text-[11px] font-semibold" style={{ color: t.textSecondary }}>
                        {section}
                        <span className="ml-1.5 font-normal" style={{ color: t.textMuted }}>
                          {rows.length}
                        </span>
                      </div>
                      {rows.map((row) => (
                        <button
                          key={row.id}
                          type="button"
                          onClick={() => jumpTo(row)}
                          className="group flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] transition-colors"
                          style={{ color: t.textSecondary }}
                          onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = withAlpha(t.accent, 0.12); }}
                          onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                        >
                          <ChevronRight className="h-3 w-3 shrink-0 opacity-40" />
                          <span className="truncate">{row.title}</span>
                          {marks[row.id] === 'known' && <Check className="ml-auto h-3 w-3 shrink-0" style={{ color: '#34d399' }} />}
                          {marks[row.id] === 'review' && <X className="ml-auto h-3 w-3 shrink-0" style={{ color: '#fb7185' }} />}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* term quiz                                                                  */
/* -------------------------------------------------------------------------- */

type QuizMode = 'mcq' | 'cards';

const TERM_FILTER_OPTIONS: { id: TermFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unseen', label: 'Unseen' },
  { id: 'review', label: 'Review' },
  { id: 'known', label: 'Known' },
];

const QuizView: React.FC<{ book: TermBook; t: ThemeConfig }> = ({ book, t }) => {
  const { user, profile, openAuthModal } = useAuth();
  const activeUser = profile || user;

  const requireAuth = useCallback(
    (msg = 'Please sign in or create an account first to interact with the term quiz.') => {
      if (!activeUser) {
        openAuthModal(msg);
        return false;
      }
      return true;
    },
    [activeUser, openAuthModal]
  );

  const initialSaved = useMemo(() => loadCardsActivity(activeUser?.uid), [activeUser?.uid]);

  const [mode, setMode] = useState<QuizMode>(() => initialSaved.quizMode || 'mcq');
  const [cat, setCat] = useState<string>(
    () => initialSaved.mcqActivity?.cat || initialSaved.termCardsActivity?.cat || 'all'
  );
  const [termFilter, setTermFilter] = useState<TermFilter>(() => initialSaved.termFilter || 'all');
  const [seed, setSeed] = useState(0);
  const [confirmResetMarks, setConfirmResetMarks] = useState(false);

  // Unified persistent status sets across Multiple Choice & Flashcards
  const [known, setKnown] = useState<Set<number>>(() => new Set(initialSaved.termKnown || []));
  const [review, setReview] = useState<Set<number>>(() => new Set(initialSaved.termReview || []));
  const knownRef = useRef(known);
  knownRef.current = known;
  const reviewRef = useRef(review);
  reviewRef.current = review;

  /* ---------------- multiple choice ---------------- */
  const hasRestoredMcq = useRef(false);
  const quizHydratedUidRef = useRef<string | undefined>(activeUser?.uid);
  const skipNextMcqSaveRef = useRef(true);
  const skipNextTermCardsSaveRef = useRef(true);
  const skipNextStatusSaveRef = useRef(true);

  const [order, setOrder] = useState<number[]>(() => {
    if (initialSaved.mcqActivity && Array.isArray(initialSaved.mcqActivity.order)) {
      return initialSaved.mcqActivity.order;
    }
    return [];
  });
  const [pos, setPos] = useState<number>(() => initialSaved.mcqActivity?.pos ?? 0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState<{ right: number; wrong: number }>(
    () => initialSaved.mcqActivity?.score ?? { right: 0, wrong: 0 }
  );
  const advanceTimer = useRef<number | null>(null);

  /* ---------------- flashcards ---------------- */
  const hasRestoredCards = useRef(false);
  const [queue, setQueue] = useState<number[]>(() => {
    if (initialSaved.termCardsActivity && Array.isArray(initialSaved.termCardsActivity.queue)) {
      return initialSaved.termCardsActivity.queue;
    }
    return [];
  });
  const [qpos, setQpos] = useState<number>(() => initialSaved.termCardsActivity?.qpos ?? 0);
  const [dir, setDir] = useState<'term' | 'def'>(() => initialSaved.termCardsActivity?.dir || 'term');
  const [flipped, setFlipped] = useState(false);

  // Category indices & filtered pool counts
  const catPoolIdx = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < book.items.length; i += 1) {
      if (cat === 'all' || book.items[i].cat === cat) out.push(i);
    }
    return out;
  }, [book.items, cat]);

  const poolIdx = useMemo(
    () => filterTermPool(book.items, cat, termFilter, known, review),
    [book.items, cat, termFilter, known, review]
  );

  const filterCounts = useMemo(() => {
    let unseenCount = 0;
    let reviewCount = 0;
    let knownCount = 0;
    for (const idx of catPoolIdx) {
      const status = getTermStatus(idx, known, review);
      if (status === 'known') knownCount += 1;
      else if (status === 'review') reviewCount += 1;
      else unseenCount += 1;
    }
    return {
      all: catPoolIdx.length,
      unseen: unseenCount,
      review: reviewCount,
      known: knownCount,
    };
  }, [catPoolIdx, known, review]);

  const bookItemsRef = useRef(book.items);
  bookItemsRef.current = book.items;

  // Rebuild MCQ queue when deck, filter, or restart seed changes (not when marking answers mid-run)
  useEffect(() => {
    if (!hasRestoredMcq.current) {
      hasRestoredMcq.current = true;
      const latest = loadCardsActivity(activeUser?.uid);
      const savedFilter = latest.mcqActivity?.filter ?? latest.termFilter ?? 'all';
      if (
        latest.mcqActivity &&
        latest.mcqActivity.cat === cat &&
        savedFilter === termFilter &&
        Array.isArray(latest.mcqActivity.order) &&
        latest.mcqActivity.order.length > 0
      ) {
        skipNextMcqSaveRef.current = true;
        setOrder(latest.mcqActivity.order);
        setPos(Math.min(latest.mcqActivity.pos ?? 0, latest.mcqActivity.order.length - 1));
        setScore(latest.mcqActivity.score ?? { right: 0, wrong: 0 });
        setPicked(null);
        return;
      }
    }

    const nextPool = filterTermPool(
      bookItemsRef.current,
      cat,
      termFilter,
      knownRef.current,
      reviewRef.current
    );
    setOrder(shuffleArray(nextPool));
    setPos(0);
    setPicked(null);
  }, [cat, termFilter, seed, book.items, activeUser?.uid]);

  // Rebuild Flashcards queue when deck, filter, or restart seed changes
  useEffect(() => {
    if (!hasRestoredCards.current) {
      hasRestoredCards.current = true;
      const latest = loadCardsActivity(activeUser?.uid);
      const savedFilter = latest.termCardsActivity?.filter ?? latest.termFilter ?? 'all';
      if (
        latest.termCardsActivity &&
        latest.termCardsActivity.cat === cat &&
        savedFilter === termFilter &&
        Array.isArray(latest.termCardsActivity.queue) &&
        latest.termCardsActivity.queue.length > 0
      ) {
        skipNextTermCardsSaveRef.current = true;
        setQueue(latest.termCardsActivity.queue);
        setQpos(Math.min(latest.termCardsActivity.qpos ?? 0, latest.termCardsActivity.queue.length - 1));
        setDir(latest.termCardsActivity.dir || 'term');
        setFlipped(false);
        return;
      }
    }

    const nextPool = filterTermPool(
      bookItemsRef.current,
      cat,
      termFilter,
      knownRef.current,
      reviewRef.current
    );
    setQueue(shuffleArray(nextPool));
    setQpos(0);
    setFlipped(false);
  }, [cat, termFilter, seed, book.items, activeUser?.uid]);

  // Hydrate on user change or cloud restore
  useEffect(() => {
    const hydrateQuiz = () => {
      const fresh = loadCardsActivity(activeUser?.uid);
      skipNextMcqSaveRef.current = true;
      skipNextTermCardsSaveRef.current = true;
      skipNextStatusSaveRef.current = true;
      hasRestoredMcq.current = false;
      hasRestoredCards.current = false;
      setMode(fresh.quizMode || 'mcq');
      const nextCat = fresh.mcqActivity?.cat || fresh.termCardsActivity?.cat || 'all';
      setCat(nextCat);
      setTermFilter(fresh.termFilter || 'all');
      setKnown(new Set(fresh.termKnown || []));
      setReview(new Set(fresh.termReview || []));
      if (fresh.mcqActivity && Array.isArray(fresh.mcqActivity.order)) {
        setOrder(fresh.mcqActivity.order);
        setPos(Math.min(fresh.mcqActivity.pos ?? 0, Math.max(0, fresh.mcqActivity.order.length - 1)));
        setScore(fresh.mcqActivity.score ?? { right: 0, wrong: 0 });
      }
      if (fresh.termCardsActivity && Array.isArray(fresh.termCardsActivity.queue)) {
        setQueue(fresh.termCardsActivity.queue);
        setQpos(
          Math.min(fresh.termCardsActivity.qpos ?? 0, Math.max(0, fresh.termCardsActivity.queue.length - 1))
        );
        setDir(fresh.termCardsActivity.dir || 'term');
      }
    };

    if (quizHydratedUidRef.current !== activeUser?.uid) {
      quizHydratedUidRef.current = activeUser?.uid;
      hydrateQuiz();
    }

    const onRestored = () => hydrateQuiz();
    window.addEventListener(STUDY_RESTORED_EVENT, onRestored);
    return () => window.removeEventListener(STUDY_RESTORED_EVENT, onRestored);
  }, [activeUser?.uid]);

  // Persist unified known / review / filter sets
  useEffect(() => {
    if (skipNextStatusSaveRef.current) {
      skipNextStatusSaveRef.current = false;
      return;
    }
    saveCardsActivity(
      {
        termFilter,
        termKnown: Array.from(known),
        termReview: Array.from(review),
      },
      activeUser?.uid
    );
  }, [termFilter, known, review, activeUser?.uid]);

  // Persist MCQ state
  useEffect(() => {
    if (skipNextMcqSaveRef.current) {
      skipNextMcqSaveRef.current = false;
      return;
    }
    saveMcqQuizState(
      {
        cat,
        filter: termFilter,
        order,
        pos,
        score,
        missed: Array.from(review),
        known: Array.from(known),
        completed: order.length === 0 || pos >= order.length,
        updatedAt: new Date().toISOString(),
      },
      activeUser?.uid
    );
  }, [order, pos, score, review, known, cat, termFilter, activeUser?.uid]);

  // Persist flashcards state
  useEffect(() => {
    if (skipNextTermCardsSaveRef.current) {
      skipNextTermCardsSaveRef.current = false;
      return;
    }
    saveTermCardsState(
      {
        cat,
        filter: termFilter,
        queue,
        qpos,
        known: Array.from(known),
        review: Array.from(review),
        dir,
        updatedAt: new Date().toISOString(),
      },
      activeUser?.uid
    );
  }, [queue, qpos, known, review, dir, cat, termFilter, activeUser?.uid]);

  const currentIdx = order[pos];
  const current: TermItem | undefined = currentIdx !== undefined ? book.items[currentIdx] : undefined;

  // Plural-insensitive option builder (prevents plural twins like Dolphin / Dolphins)
  const options = useMemo(
    () => (currentIdx !== undefined ? buildTermMcqOptions(book.items, currentIdx) : []),
    [book.items, currentIdx]
  );

  const nextMcqQuestion = useCallback(
    (nextKnown = knownRef.current, nextReview = reviewRef.current) => {
      if (advanceTimer.current) {
        window.clearTimeout(advanceTimer.current);
        advanceTimer.current = null;
      }
      setPicked(null);

      if (termFilter !== 'all') {
        const pruned = pruneFilteredQueue(order, pos, termFilter, nextKnown, nextReview, true);
        setOrder(pruned.queue);
        setPos(pruned.pos);
        return;
      }

      setPos((p) => (p + 1 <= order.length ? p + 1 : order.length));
    },
    [order, pos, termFilter]
  );

  const answer = useCallback(
    (choice: string) => {
      if (!requireAuth('Please sign in or create an account first to answer term quiz questions.')) return;
      if (!current || picked !== null) return;
      setPicked(options.indexOf(choice));

      const isRight = choice === current.t;
      const nextKnown = new Set(knownRef.current);
      const nextReview = new Set(reviewRef.current);
      if (isRight) {
        nextReview.delete(currentIdx);
        nextKnown.add(currentIdx);
        setScore((s) => ({ ...s, right: s.right + 1 }));
      } else {
        nextKnown.delete(currentIdx);
        nextReview.add(currentIdx);
        setScore((s) => ({ ...s, wrong: s.wrong + 1 }));
      }
      setKnown(nextKnown);
      setReview(nextReview);

      if (isRight) {
        advanceTimer.current = window.setTimeout(() => {
          nextMcqQuestion(nextKnown, nextReview);
        }, 620);
      }
    },
    [requireAuth, current, picked, options, currentIdx, nextMcqQuestion]
  );

  useEffect(
    () => () => {
      if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
    },
    []
  );

  const qIdx = queue[qpos];
  const qItem: TermItem | undefined = qIdx !== undefined ? book.items[qIdx] : undefined;

  const nextCard = useCallback(() => {
    if (!requireAuth('Please sign in or create an account first to practice term flashcards.')) return;
    setFlipped(false);
    setQpos((p) => (queue.length === 0 ? 0 : (p + 1) % queue.length));
  }, [queue.length, requireAuth]);

  const prevCard = useCallback(() => {
    if (!requireAuth('Please sign in or create an account first to practice term flashcards.')) return;
    setFlipped(false);
    setQpos((p) => (queue.length === 0 ? 0 : (p - 1 + queue.length) % queue.length));
  }, [queue.length, requireAuth]);

  const cardKnow = useCallback(() => {
    if (!requireAuth('Please sign in or create an account first to practice term flashcards.')) return;
    if (qIdx === undefined) return;
    const nextKnown = new Set(knownRef.current);
    const nextReview = new Set(reviewRef.current);
    nextKnown.add(qIdx);
    nextReview.delete(qIdx);
    setKnown(nextKnown);
    setReview(nextReview);
    setFlipped(false);

    if (termFilter !== 'all') {
      const pruned = pruneFilteredQueue(queue, qpos, termFilter, nextKnown, nextReview, true);
      setQueue(pruned.queue);
      setQpos(pruned.pos);
      return;
    }

    setQueue((q) => q.filter((_, i) => i !== qpos));
    setQpos((p) => (p >= queue.length - 1 ? 0 : p));
  }, [qIdx, qpos, queue, termFilter, requireAuth]);

  const cardDontKnow = useCallback(() => {
    if (!requireAuth('Please sign in or create an account first to practice term flashcards.')) return;
    if (qIdx === undefined) return;
    const nextKnown = new Set(knownRef.current);
    const nextReview = new Set(reviewRef.current);
    nextReview.add(qIdx);
    nextKnown.delete(qIdx);
    setKnown(nextKnown);
    setReview(nextReview);
    setFlipped(false);

    if (termFilter !== 'all') {
      const pruned = pruneFilteredQueue(queue, qpos, termFilter, nextKnown, nextReview, true);
      setQueue(pruned.queue);
      setQpos(pruned.pos);
      return;
    }

    setQueue((q) => {
      const copy = [...q];
      const [moved] = copy.splice(qpos, 1);
      const target = Math.min(copy.length, qpos + 4);
      copy.splice(target, 0, moved);
      return copy;
    });
    setQpos((p) => (p + 1 < queue.length ? p + 1 : 0));
  }, [qIdx, qpos, queue, termFilter, requireAuth]);

  const handleRestartQuiz = () => {
    if (advanceTimer.current) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
    if (mode === 'mcq') {
      setScore({ right: 0, wrong: 0 });
      resetMcqQuizSession(activeUser?.uid);
    } else {
      resetTermCardsSession(activeUser?.uid);
    }
    setPicked(null);
    setFlipped(false);
    setSeed((s) => s + 1);
  };

  const handleResetMarks = () => {
    if (!confirmResetMarks) {
      setConfirmResetMarks(true);
      window.setTimeout(() => setConfirmResetMarks(false), 3500);
      return;
    }
    setConfirmResetMarks(false);
    setKnown(new Set());
    setReview(new Set());
    setTermFilter('all');
    setScore({ right: 0, wrong: 0 });
    resetMcqQuizSession(activeUser?.uid);
    resetTermCardsSession(activeUser?.uid);
    saveCardsActivity({ termFilter: 'all', termKnown: [], termReview: [] }, activeUser?.uid);
    setSeed((s) => s + 1);
  };

  const handleModeChange = useCallback(
    (newMode: QuizMode) => {
      setMode(newMode);
      saveCardsActivity({ quizMode: newMode }, activeUser?.uid);
    },
    [activeUser?.uid]
  );

  const handleCatChange = (newCat: string) => {
    if (newCat === cat) return;
    if (advanceTimer.current) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
    setCat(newCat);
    hasRestoredMcq.current = false;
    hasRestoredCards.current = false;
  };

  const handleFilterChange = (nextFilter: TermFilter) => {
    if (nextFilter === termFilter) return;
    if (advanceTimer.current) {
      window.clearTimeout(advanceTimer.current);
      advanceTimer.current = null;
    }
    setTermFilter(nextFilter);
    hasRestoredMcq.current = true;
    hasRestoredCards.current = true;
  };

  /* ---------------- keyboard ---------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;

      if (!activeUser) {
        if (
          ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Space', 'ArrowRight', 'ArrowLeft', 'KeyK', 'KeyX'].includes(
            e.code
          )
        ) {
          e.preventDefault();
          openAuthModal('Please sign in or create an account first to interact with the term quiz.');
          return;
        }
      }

      if (mode === 'mcq') {
        if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
          const i = Number(e.code.slice(-1)) - 1;
          if (options[i]) answer(options[i]);
        } else if ((e.code === 'Enter' || e.code === 'ArrowRight') && order.length > 0 && current) {
          e.preventDefault();
          nextMcqQuestion();
        } else if (e.code === 'KeyM') {
          handleModeChange('cards');
        }
        return;
      }

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          setFlipped((f) => !f);
          break;
        case 'ArrowRight':
          nextCard();
          break;
        case 'ArrowLeft':
          prevCard();
          break;
        case 'KeyK':
          cardKnow();
          break;
        case 'KeyX':
          cardDontKnow();
          break;
        case 'KeyM':
          handleModeChange('mcq');
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    mode,
    options,
    answer,
    order.length,
    current,
    nextMcqQuestion,
    nextCard,
    prevCard,
    cardKnow,
    cardDontKnow,
    handleModeChange,
    activeUser,
    openAuthModal,
  ]);

  const totalCatTerms = catPoolIdx.length;
  const activeCatKnown = catPoolIdx.filter((idx) => known.has(idx)).length;

  return (
    <div className="space-y-3">
      {/* Auth Requirement Notice Banner */}
      {!activeUser && (
        <div className="mx-auto w-full max-w-3xl rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg animate-in fade-in">
          <div className="flex items-center space-x-2.5">
            <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 shrink-0">
              <Lock className="w-4 h-4" />
            </span>
            <div>
              <span className="font-bold text-white block">Sign In to Take Term Quiz</span>
              <span className="text-[11px] text-slate-300">
                You must sign up or sign in first to answer multiple-choice questions, flip cards, and track your engineering term scores.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openAuthModal('Please sign in or create an account first to interact with the term quiz.')}
            className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shrink-0 cursor-pointer shadow-md transition-all"
          >
            Sign In / Register
          </button>
        </div>
      )}

      {/* reference indicator */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-[12px] shadow-sm"
        style={{
          backgroundColor: 'rgba(245, 158, 11, 0.08)',
          borderColor: 'rgba(245, 158, 11, 0.28)',
        }}
      >
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400">
            <Bookmark className="h-3.5 w-3.5" />
          </div>
          <span className="text-slate-400 font-medium">Reference for Terms:</span>
          <span className="font-bold tracking-tight text-amber-300">ENGINEEREYA&apos;S VLOG</span>
        </div>
        <span className="text-[11px] text-slate-400 hidden sm:inline">
          Civil Engineering Terms &amp; Definitions
        </span>
      </div>

      {/* mode + score + restart -------------------------------------------- */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-full border p-1" style={{ borderColor: withAlpha(t.border, 0.6) }}>
          {([['mcq', 'Multiple choice'], ['cards', 'Flashcards']] as [QuizMode, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleModeChange(id)}
              style={mode === id ? { backgroundColor: t.accent, color: t.accentText } : { color: t.textMuted }}
              className={`rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition-colors ${focusRing}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {mode === 'mcq' ? (
            <div className="flex items-center gap-2 text-[11px] tabular-nums" style={{ color: t.textMuted }}>
              <span
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium border"
                style={{ borderColor: withAlpha(t.border, 0.6), backgroundColor: withAlpha(t.bgCardSubtle, 0.4) }}
                title="Your quiz progress, known terms, and review pile are automatically saved"
              >
                <Check className="w-2.5 h-2.5 text-emerald-400" />
                <span>Auto-saved</span>
              </span>
              <span style={{ color: '#34d399' }}>{score.right}</span> right ·{' '}
              <span style={{ color: '#fb7185' }}>{score.wrong}</span> wrong ·{' '}
              <span>{review.size} review</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[11px] tabular-nums" style={{ color: t.textMuted }}>
              <span
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium border"
                style={{ borderColor: withAlpha(t.border, 0.6), backgroundColor: withAlpha(t.bgCardSubtle, 0.4) }}
                title="Your flashcard progress and known terms are automatically saved"
              >
                <Check className="w-2.5 h-2.5 text-emerald-400" />
                <span>Auto-saved</span>
              </span>
              <span>
                {activeCatKnown}/{totalCatTerms} known
              </span>
            </div>
          )}
          {(known.size > 0 || review.size > 0) && (
            <GhostButton
              onClick={handleResetMarks}
              t={t}
              title="Clear all saved Known and Review marks"
              active={confirmResetMarks}
            >
              {confirmResetMarks ? 'Confirm clear marks?' : 'Clear marks'}
            </GhostButton>
          )}
          <GhostButton onClick={handleRestartQuiz} t={t} title="Reshuffle current filtered pool">
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </GhostButton>
        </div>
      </div>

      {/* deck category chips ----------------------------------------------- */}
      <div className="flex flex-wrap gap-1.5">
        <Chip active={cat === 'all'} onClick={() => handleCatChange('all')} t={t} count={book.items.length}>
          All decks
        </Chip>
        {book.cats.map((c) => (
          <Chip key={c.id} active={cat === c.id} onClick={() => handleCatChange(c.id)} t={t} count={c.count}>
            {c.name}
          </Chip>
        ))}
      </div>

      {/* status filter pills (All / Unseen / Review / Known) --------------- */}
      <div className="flex flex-wrap items-center justify-between gap-2" data-testid="term-quiz-filter-bar">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-full border p-1"
          style={{ borderColor: withAlpha(t.border, 0.6) }}
          role="group"
          aria-label="Filter terms by status"
        >
          {TERM_FILTER_OPTIONS.map(({ id, label }) => {
            const count = filterCounts[id];
            const active = termFilter === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`term-filter-${id}`}
                aria-pressed={active}
                onClick={() => handleFilterChange(id)}
                style={active ? { backgroundColor: t.accent, color: t.accentText } : { color: t.textMuted }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${focusRing}`}
              >
                <span>{label}</span>
                <span className="text-[10px] tabular-nums" style={{ opacity: active ? 0.82 : 0.62 }}>
                  {count.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
        <span className="text-[11px] tabular-nums" style={{ color: t.textMuted }} data-testid="term-quiz-pool-count">
          <strong style={{ color: t.textPrimary }}>{poolIdx.length.toLocaleString()}</strong> of{' '}
          {book.items.length.toLocaleString()}
        </span>
      </div>

      {/* MCQ --------------------------------------------------------------- */}
      {mode === 'mcq' && (
        <div className="mx-auto w-full max-w-3xl space-y-3">
          {!current ? (
            <div className="rounded-3xl border p-10 text-center" style={glass(t)} data-testid="term-mcq-empty">
              <Sparkles className="mx-auto mb-3 h-9 w-9" style={{ color: t.accent }} />
              <h3 className="text-base font-semibold" style={{ color: t.textPrimary }}>
                {termFilter === 'all' && order.length > 0 ? 'Session complete' : 'Pool complete'}
              </h3>
              <p className="mx-auto mt-1 max-w-md text-[12px]" style={{ color: t.textMuted }}>
                {termFilter === 'all' && order.length > 0
                  ? `${score.right} right · ${score.wrong} wrong · Score: ${Math.round(
                      (score.right / Math.max(1, score.right + score.wrong)) * 100
                    )}%`
                  : getTermFilterEmptyMessage(termFilter)}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {termFilter !== 'all' && (
                  <GhostButton onClick={() => handleFilterChange('all')} t={t}>
                    Show All Terms
                  </GhostButton>
                )}
                <GhostButton onClick={handleRestartQuiz} t={t}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  {termFilter === 'all' ? 'Start a new set' : 'Refresh pool'}
                </GhostButton>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-[11px]" style={{ color: t.textMuted }}>
                <span className="rounded-full border px-2 py-0.5" style={{ borderColor: withAlpha(t.border, 0.7) }}>
                  {book.cats.find((c) => c.id === current.cat)?.name ?? current.cat} · {current.sec}
                </span>
                <span className="hidden sm:inline text-[10px] text-amber-400 font-semibold">
                  Ref: ENGINEEREYA&apos;S VLOG
                </span>
                <span className="tabular-nums">
                  {pos + 1} / {order.length}
                </span>
              </div>

              <div className="rounded-3xl border p-6 sm:p-8" style={glass(t, 0.8)}>
                <div
                  className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em]"
                  style={{ color: withAlpha(t.accent, 0.9) }}
                >
                  Which term matches this definition?
                </div>
                <p className="text-[15px] leading-relaxed sm:text-base" style={{ color: t.textPrimary }}>
                  {current.d}
                </p>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {options.map((opt, i) => {
                  const isCorrect = opt === current.t;
                  const isPicked = picked !== null && options[picked] === opt;
                  const revealed = picked !== null;
                  const bg =
                    revealed && isCorrect
                      ? 'rgba(52,211,153,0.16)'
                      : isPicked
                      ? 'rgba(251,113,133,0.16)'
                      : withAlpha(t.bgCard, 0.7);
                  const border =
                    revealed && isCorrect
                      ? 'rgba(52,211,153,0.65)'
                      : isPicked
                      ? 'rgba(251,113,133,0.65)'
                      : withAlpha(t.border, 0.65);
                  return (
                    <button
                      key={`${opt}-${i}`}
                      type="button"
                      onClick={() => answer(opt)}
                      disabled={revealed}
                      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left text-[13px] font-medium transition-all duration-200 disabled:cursor-default ${
                        revealed ? '' : 'hover:-translate-y-0.5'
                      } ${focusRing}`}
                      style={{ backgroundColor: bg, borderColor: border, color: t.textPrimary }}
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold"
                        style={{ backgroundColor: withAlpha(t.border, 0.3), color: t.textSecondary }}
                      >
                        {i + 1}
                      </span>
                      <span className="flex-1">{opt}</span>
                      {revealed && isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: '#34d399' }} />}
                      {isPicked && !isCorrect && <XCircle className="h-4 w-4 shrink-0" style={{ color: '#fb7185' }} />}
                    </button>
                  );
                })}
              </div>

              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5"
                style={softPanel(t)}
              >
                <span
                  className="text-[12px] font-medium"
                  style={{
                    color:
                      picked === null
                        ? t.textMuted
                        : options[picked] === current.t
                        ? '#34d399'
                        : '#fb7185',
                  }}
                >
                  {picked === null
                    ? 'Pick 1–4 to answer or skip'
                    : options[picked] === current.t
                    ? 'Correct — moving to next card…'
                    : `Answer: “${current.t}”`}
                </span>
                <div className="flex items-center gap-2 ml-auto">
                  {picked === null && (
                    <GhostButton onClick={() => nextMcqQuestion()} t={t} title="Skip to next term">
                      Skip
                    </GhostButton>
                  )}
                  <GhostButton onClick={() => nextMcqQuestion()} t={t}>
                    {pos >= order.length - 1 ? 'Finish' : 'Next'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </GhostButton>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* flashcards -------------------------------------------------------- */}
      {mode === 'cards' && (
        <div className="mx-auto w-full max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-full border p-1" style={{ borderColor: withAlpha(t.border, 0.6) }}>
              {([['term', 'Term → Definition'], ['def', 'Definition → Term']] as ['term' | 'def', string][]).map(
                ([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setDir(id);
                      setFlipped(false);
                    }}
                    style={dir === id ? { backgroundColor: t.accent, color: t.accentText } : { color: t.textMuted }}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${focusRing}`}
                  >
                    {label}
                  </button>
                )
              )}
            </div>
            <span className="text-[11px] tabular-nums" style={{ color: t.textMuted }}>
              {queue.length === 0 ? 0 : qpos + 1} / {queue.length} in deck
            </span>
          </div>

          {!qItem ? (
            <div className="rounded-3xl border p-12 text-center" style={glass(t)} data-testid="term-cards-empty">
              <CheckCircle2 className="mx-auto mb-3 h-10 w-10" style={{ color: '#34d399' }} />
              <h3 className="text-base font-semibold" style={{ color: t.textPrimary }}>
                {termFilter === 'all' ? 'Deck cleared' : 'Nothing left in this filter'}
              </h3>
              <p className="mx-auto mt-1 max-w-md text-[12px]" style={{ color: t.textMuted }}>
                {termFilter === 'all'
                  ? `You marked ${activeCatKnown} card${activeCatKnown === 1 ? '' : 's'} as known.`
                  : getTermFilterEmptyMessage(termFilter)}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {termFilter !== 'all' && (
                  <GhostButton onClick={() => handleFilterChange('all')} t={t}>
                    Show All Terms
                  </GhostButton>
                )}
                <GhostButton onClick={handleRestartQuiz} t={t}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reload deck
                </GhostButton>
              </div>
            </div>
          ) : (
            <>
              <div style={{ perspective: '1800px' }}>
                <div
                  className="relative w-full transition-transform duration-500 ease-out"
                  style={{
                    aspectRatio: '16 / 9',
                    maxHeight: 'calc(100vh - 465px)',
                    minHeight: '280px',
                    transformStyle: 'preserve-3d',
                    transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  }}
                >
                  {([0, 1] as const).map((face) => {
                    const front = dir === 'term' ? qItem.t : qItem.d;
                    const back = dir === 'term' ? qItem.d : qItem.t;
                    const text = face === 0 ? front : back;
                    const label =
                      face === 0
                        ? dir === 'term'
                          ? 'Term'
                          : 'Definition'
                        : dir === 'term'
                        ? 'Definition'
                        : 'Term';
                    return (
                      <button
                        key={face}
                        type="button"
                        onClick={() => {
                          if (!requireAuth('Please sign in or create an account first to flip term flashcards.'))
                            return;
                          setFlipped((f) => !f);
                        }}
                        className={`absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[28px] border p-7 text-left ${focusRing}`}
                        style={{
                          ...glass(t, face === 0 ? 0.8 : 0.9),
                          backfaceVisibility: 'hidden',
                          WebkitBackfaceVisibility: 'hidden',
                          transform: face === 1 ? 'rotateY(180deg)' : undefined,
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]"
                            style={{ borderColor: withAlpha(t.border, 0.8), color: t.textMuted }}
                          >
                            {label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {review.has(qIdx) && (
                              <span
                                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                style={{ backgroundColor: 'rgba(251,113,133,0.16)', color: '#fb7185' }}
                              >
                                needs review
                              </span>
                            )}
                            {known.has(qIdx) && (
                              <span
                                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                style={{ backgroundColor: 'rgba(52,211,153,0.16)', color: '#34d399' }}
                              >
                                known
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-1 items-center justify-center px-2 text-center overflow-y-auto">
                          <p
                            className={`text-balance ${
                              face === 0 && dir === 'term'
                                ? 'text-2xl font-semibold sm:text-3xl'
                                : 'text-[15px] leading-relaxed sm:text-lg'
                            }`}
                            style={{
                              color: t.textPrimary,
                              letterSpacing: face === 0 && dir === 'term' ? '-0.02em' : undefined,
                            }}
                          >
                            {text}
                          </p>
                        </div>
                        <div
                          className="flex items-center justify-between text-[11px] border-t pt-2"
                          style={{ borderColor: withAlpha(t.border, 0.3), color: t.textMuted }}
                        >
                          <span className="text-[10px] text-amber-400 font-medium">Ref: ENGINEEREYA&apos;S VLOG</span>
                          <span>{face === 0 ? 'Click or Space to flip' : qItem.sec}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GhostButton onClick={prevCard} t={t} title="Previous (←)">
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </GhostButton>
                  <GhostButton onClick={nextCard} t={t} title="Next (→)">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </GhostButton>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={cardDontKnow}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[12px] font-semibold transition-all hover:-translate-y-px ${focusRing}`}
                    style={{
                      borderColor: 'rgba(251,113,133,0.5)',
                      backgroundColor: 'rgba(251,113,133,0.12)',
                      color: '#fb7185',
                    }}
                    title="Don't know (X)"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Don&apos;t know
                  </button>
                  <button
                    type="button"
                    onClick={cardKnow}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[12px] font-semibold transition-all hover:-translate-y-px ${focusRing}`}
                    style={{
                      borderColor: 'rgba(52,211,153,0.5)',
                      backgroundColor: 'rgba(52,211,153,0.14)',
                      color: '#34d399',
                    }}
                    title="Know (K)"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Know
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* glossary                                                                   */
/* -------------------------------------------------------------------------- */

const PAGE_SIZE = 150;

const GlossaryView: React.FC<{ book: TermBook; t: ThemeConfig }> = ({ book, t }) => {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('all');
  const [limit, setLimit] = useState(PAGE_SIZE);

  useEffect(() => { setLimit(PAGE_SIZE); }, [query, cat]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return book.items.filter((item) => {
      if (cat !== 'all' && item.cat !== cat) return false;
      if (!q) return true;
      return `${item.t} ${item.d} ${item.sec}`.toLowerCase().includes(q);
    });
  }, [book, query, cat]);

  const shown = rows.slice(0, limit);

  return (
    <div className="space-y-3">
      {/* reference indicator */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-[12px] shadow-sm"
        style={{
          backgroundColor: 'rgba(245, 158, 11, 0.08)',
          borderColor: 'rgba(245, 158, 11, 0.28)',
        }}
      >
        <div className="flex items-center gap-2">
          <div
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400"
          >
            <Bookmark className="h-3.5 w-3.5" />
          </div>
          <span className="text-slate-400 font-medium">Reference for Terms:</span>
          <span className="font-bold tracking-tight text-amber-300">
            ENGINEEREYA&apos;S VLOG
          </span>
        </div>
        <span className="text-[11px] text-slate-400 hidden sm:inline">
          Civil Engineering Comprehensive Glossary
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: t.textMuted }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${book.items.length} terms and definitions…`}
            className={`w-full rounded-full border py-2 pl-9 pr-8 text-[12px] outline-none ${focusRing}`}
            style={{ backgroundColor: withAlpha(t.bgCardSubtle, 0.5), borderColor: withAlpha(t.border, 0.6), color: t.textPrimary }}
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1" style={{ color: t.textMuted }} aria-label="Clear search">
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        <span className="text-[11px] tabular-nums" style={{ color: t.textMuted }}>
          {rows.length} result{rows.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Chip active={cat === 'all'} onClick={() => setCat('all')} t={t} count={book.items.length}>All</Chip>
        {book.cats.map((c) => (
          <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)} t={t} count={c.count}>{c.name}</Chip>
        ))}
      </div>

      <div className="divide-y overflow-hidden rounded-2xl border" style={{ borderColor: withAlpha(t.border, 0.5), backgroundColor: withAlpha(t.bgCard, 0.55) }}>
        {shown.map((item) => (
          <div key={item.i} className="px-4 py-3" style={{ borderColor: withAlpha(t.border, 0.3) }}>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-[13px] font-semibold" style={{ color: t.textPrimary }}>{item.t}</span>
              <span className="rounded-full px-2 py-0.5 text-[10px]" style={{ backgroundColor: withAlpha(t.border, 0.25), color: t.textMuted }}>
                {book.cats.find((c) => c.id === item.cat)?.name ?? item.cat} · {item.sec}
              </span>
            </div>
            <p className="mt-1 text-[12px] leading-relaxed" style={{ color: t.textSecondary }}>{item.d}</p>
          </div>
        ))}
        {rows.length === 0 && (
          <p className="px-4 py-10 text-center text-[12px]" style={{ color: t.textMuted }}>No term matches “{query}”.</p>
        )}
      </div>

      {limit < rows.length && (
        <div className="flex justify-center">
          <GhostButton onClick={() => setLimit((l) => l + PAGE_SIZE)} t={t}>
            Show {Math.min(PAGE_SIZE, rows.length - limit)} more
          </GhostButton>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* hub                                                                        */
/* -------------------------------------------------------------------------- */

type Tab = 'deck' | 'quiz' | 'glossary';

interface FormulaCardsHubProps {
  onOpenDonation?: () => void;
  onActivityChange?: (detail: string | undefined) => void;
}

export const FormulaCardsHub: React.FC<FormulaCardsHubProps> = ({ onOpenDonation, onActivityChange }) => {
  const { themeConfig: t } = useTheme();
  const { user, profile, openAuthModal } = useAuth();
  const activeUser = profile || user;

  const [tab, setTab] = useState<Tab>(() => loadCardsActivity(activeUser?.uid).activeTab || 'quiz');
  const userPickedTabRef = useRef(false);

  useEffect(() => {
    const syncTab = () => {
      if (userPickedTabRef.current) return;
      const saved = loadCardsActivity(activeUser?.uid).activeTab;
      if (saved) setTab(saved);
    };
    syncTab();
    window.addEventListener(STUDY_RESTORED_EVENT, syncTab);
    return () => window.removeEventListener(STUDY_RESTORED_EVENT, syncTab);
  }, [activeUser?.uid]);

  useEffect(() => {
    if (!onActivityChange) return;
    onActivityChange(
      tab === 'quiz' ? 'Term Quiz' : tab === 'deck' ? 'Formula Deck' : 'Terms Glossary'
    );
  }, [tab, onActivityChange]);

  const handleTabChange = (nextTab: Tab) => {
    userPickedTabRef.current = true;
    setTab(nextTab);
    saveCardsActivity({ activeTab: nextTab }, activeUser?.uid);
  };
  const [deck, setDeck] = useState<FormulaDeck | null>(null);
  const [book, setBook] = useState<TermBook | null>(null);
  const [base, setBase] = useState<string>(CARD_SITE);
  const [syncedAt, setSyncedAt] = useState<number | null>(null);
  const [status, setStatus] = useState<'loading' | 'syncing' | 'ready' | 'offline' | 'error'>('loading');
  const [tick, setTick] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setStatus((s) => (s === 'ready' ? 'syncing' : 'loading'));
    setError(null);

    (async () => {
      try {
        const [deckResult, bookResult] = await Promise.all([
          loadFormulaDeck({
            force: tick > 0,
            onCached: (r) => {
              if (!alive) return;
              setDeck(r.data);
              setBase(r.base);
              setSyncedAt(r.at);
            },
          }),
          loadTermBook({
            force: tick > 0,
            onCached: (r) => {
              if (alive) setBook(r.data);
            },
          }),
        ]);
        if (!alive) return;
        setDeck(deckResult.data);
        setBook(bookResult.data);
        setBase(deckResult.base);
        setSyncedAt(deckResult.at);
        setStatus(
          deckResult.source === 'cache-fallback' || bookResult.source === 'cache-fallback' ? 'offline' : 'ready',
        );
      } catch (err) {
        if (!alive) return;
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Could not reach the formula deck');
      }
    })();

    return () => { alive = false; };
  }, [tick]);

  const tabs: { id: Tab; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'quiz', label: 'Term Quiz', icon: <HelpCircle className="h-3.5 w-3.5" />, badge: book ? String(book.items.length) : undefined },
    { id: 'deck', label: 'Formula Deck', icon: <Layers className="h-3.5 w-3.5" />, badge: deck ? String(deck.cards.length) : undefined },
    { id: 'glossary', label: 'Glossary', icon: <BookOpen className="h-3.5 w-3.5" /> },
  ];

  const ready = Boolean(deck && book);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6">
      {/* header ------------------------------------------------------------- */}
      <div className="mb-5 overflow-hidden rounded-[26px] border" style={glass(t, 0.7)}>
        <div className="relative px-5 py-4 sm:px-6">
          <div
            className="pointer-events-none absolute -right-10 -top-24 h-56 w-56 rounded-full opacity-50 blur-3xl"
            style={{ backgroundColor: withAlpha(t.accent, 0.45) }}
          />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border"
                style={{ backgroundColor: withAlpha(t.accent, 0.16), borderColor: withAlpha(t.accent, 0.4) }}
              >
                <Layers className="h-5 w-5" style={{ color: t.accent }} />
              </div>
              <div>
                <h1 className="text-lg font-semibold sm:text-xl" style={{ color: t.textPrimary, letterSpacing: '-0.02em' }}>
                  Formula Deck &amp; Term Quiz
                </h1>
                <p className="mt-0.5 text-[12px]" style={{ color: t.textMuted }}>
                  {deck ? `${deck.cards.length} formula cards` : 'Formula cards'} ·{' '}
                  {book ? `${book.items.length} terms` : 'terms'}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                  <div
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 shadow-sm"
                    style={{
                      backgroundColor: withAlpha(t.accent, 0.1),
                      borderColor: withAlpha(t.accent, 0.35),
                      color: t.accent,
                    }}
                    title="Formula Cards Reference"
                  >
                    <Award className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-semibold text-slate-400">Formula Cards Ref:</span>
                    <span className="font-bold tracking-tight">ENGR. ALEAH PEARL JAVIER ONCE, RCE 2024</span>
                  </div>
                  <div
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 shadow-sm"
                    style={{
                      backgroundColor: 'rgba(245, 158, 11, 0.1)',
                      borderColor: 'rgba(245, 158, 11, 0.35)',
                      color: '#fbbf24',
                    }}
                    title="Terms Reference"
                  >
                    <Bookmark className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-semibold text-slate-400">Terms Ref:</span>
                    <span className="font-bold tracking-tight">ENGINEEREYA&apos;S VLOG</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (onOpenDonation) onOpenDonation();
                  else window.dispatchEvent(new CustomEvent('open-admin-donation'));
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-all hover:scale-105 cursor-pointer bg-blue-500/15 border-blue-500/40 text-blue-300 hover:text-white hover:bg-blue-500/25 ${focusRing}`}
                title="Admin Donation & Platform Support (GCash / InstaPay)"
              >
                <Heart className="h-3.5 w-3.5 text-rose-400 fill-rose-500/30" />
                <span>Admin Donation</span>
              </button>

              <div
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px]"
                style={{ borderColor: withAlpha(t.border, 0.6), color: t.textSecondary, backgroundColor: withAlpha(t.bgCardSubtle, 0.4) }}
              >
                {status === 'offline' ? (
                  <CloudOff className="h-3.5 w-3.5" style={{ color: '#fbbf24' }} />
                ) : status === 'loading' || status === 'syncing' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: t.accent }} />
                ) : (
                  <CloudDownload className="h-3.5 w-3.5" style={{ color: '#34d399' }} />
                )}
                <span>
                  {status === 'offline' && 'Offline copy'}
                  {status === 'loading' && 'Connecting…'}
                  {status === 'syncing' && 'Syncing…'}
                  {(status === 'ready' || status === 'error') && syncedAt && `Synced ${formatSyncedAt(syncedAt)}`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setTick((v) => v + 1)}
                disabled={status === 'syncing' || status === 'loading'}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${focusRing}`}
                style={{ borderColor: withAlpha(t.border, 0.6), color: t.textSecondary }}
                title="Refresh cards and terms"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${status === 'syncing' ? 'animate-spin' : ''}`} />
                Sync
              </button>

              {!activeUser && (
                <button
                  type="button"
                  onClick={() => openAuthModal('Please sign in or create an account first to interact with formula cards and term quiz.')}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold shadow-sm transition-all cursor-pointer bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25"
                  title="Sign In to unlock full interactive formulas and quizzes"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Sign In to Unlock
                </button>
              )}
            </div>
          </div>
        </div>

        {/* tab bar */}
        <div className="flex items-center gap-1 overflow-x-auto border-t px-3 py-2" style={{ borderColor: withAlpha(t.border, 0.4) }}>
          {tabs.map((item) => (
            <button
              key={item.id}
              data-tour={item.id === 'deck' ? 'formula-deck-tab' : item.id === 'quiz' ? 'term-quiz-tab' : undefined}
              type="button"
              onClick={() => handleTabChange(item.id)}
              style={tab === item.id ? { backgroundColor: withAlpha(t.accent, 0.16), color: t.accent } : { color: t.textMuted }}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-[12px] font-semibold transition-colors ${focusRing}`}
            >
              {item.icon}
              {item.label}
              {item.badge && (
                <span className="hidden text-[10px] tabular-nums opacity-60 sm:inline">{item.badge}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* body --------------------------------------------------------------- */}
      {status === 'error' && !ready ? (
        <div className="rounded-3xl border p-12 text-center" style={glass(t)}>
          <AlertTriangle className="mx-auto mb-3 h-10 w-10" style={{ color: '#fbbf24' }} />
          <h3 className="text-base font-semibold" style={{ color: t.textPrimary }}>
            Could not load the formula deck
          </h3>
          <p className="mx-auto mt-1 max-w-md text-[12px]" style={{ color: t.textMuted }}>
            {error}. Please check your connection and retry.
          </p>
          <div className="mt-4 flex justify-center">
            <GhostButton onClick={() => setTick((v) => v + 1)} t={t}>
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </GhostButton>
          </div>
        </div>
      ) : !ready ? (
        <div className="rounded-3xl border p-14 text-center" style={glass(t)}>
          <Loader2 className="mx-auto mb-3 h-9 w-9 animate-spin" style={{ color: t.accent }} />
          <p className="text-[12px]" style={{ color: t.textMuted }}>
            Loading formula deck and terms…
          </p>
        </div>
      ) : (
        <>
          {tab === 'deck' && <DeckView deck={deck!} base={base} t={t} />}
          {tab === 'quiz' && <QuizView book={book!} t={t} />}
          {tab === 'glossary' && <GlossaryView book={book!} t={t} />}
        </>
      )}
    </div>
  );
};

export default FormulaCardsHub;
