/**
 * formulaCards.ts
 * -----------------------------------------------------------------------------
 * Bridge to the `Aech-f789sga/ce-formula-cards` repository.
 *
 * The deck and the term book are fetched at runtime from the deployed copy of
 * that repo (or straight from GitHub), so pushing to `ce-formula-cards` updates
 * this simulator without rebuilding or redeploying it.
 *
 * Source order matters:
 *   1. https://ce-cards.vercel.app           -> CDN, CORS *, always revalidated
 *   2. raw.githubusercontent.com/.../main    -> instant after a push
 *   3. cdn.jsdelivr.net/gh/...@main          -> last-resort CDN mirror
 *
 * The small bundled deck below (33 cards / 67 terms) is an OFFLINE FALLBACK
 * only. It was previously the sole source, which is why the section reported
 * "33 formula cards / 67 terms" and why Sync appeared to do nothing.
 *
 * Every successful payload is cached in localStorage and revalidated with a
 * content hash, so the section still opens offline and a push is picked up on
 * the next visit (no stale copy left behind).
 */

import { ENGINEEEYA_TERMS } from '../data/engineereyaTerms';

export interface FormulaCard {
  id: string;
  title: string;
  section: string;
  cat: string;
  img: string;
}

export interface FormulaCategoryMeta {
  name: string;
  short: string;
  blurb: string;
}

export interface FormulaDeck {
  categories: Record<string, FormulaCategoryMeta>;
  cards: FormulaCard[];
}

export interface TermItem {
  i: number;
  t: string;
  d: string;
  cat: string;
  sec: string;
  near?: number[];
}

export interface TermCategoryMeta {
  id: string;
  name: string;
  count: number;
}

export interface TermBook {
  items: TermItem[];
  cats: TermCategoryMeta[];
}

export interface CachedLoadResult<T> {
  data: T;
  base: string;
  at: number;
  source: 'local' | 'cache' | 'network' | 'cache-fallback';
  isFallback?: boolean;
}

/* -------------------------------------------------------------------------- */
/* remote sources                                                             */
/* -------------------------------------------------------------------------- */

export const CARD_REPO = 'Aech-f789sga/ce-formula-cards';
export const CARD_SITE = 'https://ce-cards.vercel.app';

/** Ordered list of places the raw files can be read from. */
export const SOURCES: string[] = [
  CARD_SITE,
  `https://raw.githubusercontent.com/${CARD_REPO}/main`,
  `https://cdn.jsdelivr.net/gh/${CARD_REPO}@main`,
];

const CACHE_KEYS = {
  deck: 'ce_fc_deck_v3',
  terms: 'ce_fc_terms_v4',
};

/** Skip the network entirely if the cached copy is younger than this. */
const REVALIDATE_AFTER_MS = 5 * 60 * 1000;

interface CacheRecord<T> {
  at: number;
  base: string;
  hash: string;
  data: T;
}

/* -------------------------------------------------------------------------- */
/* bundled fallback (offline only)                                            */
/* -------------------------------------------------------------------------- */

const DECK_CATEGORIES: Record<string, FormulaCategoryMeta> = {
  mstc: {
    name: 'MSTC Formulas',
    short: 'MSTC',
    blurb: 'Mathematics, Surveying & Transportation Engineering formula sheets',
  },
  hpge: {
    name: 'HPGE Formulas',
    short: 'HPGE',
    blurb: 'Hydraulics & Geotechnical Engineering formula sheets',
  },
  psad: {
    name: 'PSAD Formulas',
    short: 'PSAD',
    blurb: 'Structural Engineering & Construction formula sheets',
  },
};

const BUNDLED_CARD_FILES: { file: string; cat: 'mstc' | 'hpge' | 'psad'; section: string; title: string }[] = [
  { file: 'image_00d58674.png', cat: 'mstc', section: 'Algebra & Functions', title: 'Quadratic Equations, Roots & Inequalities' },
  { file: 'image_02279dd3.png', cat: 'mstc', section: 'Trigonometry', title: 'Plane & Spherical Trigonometry Identities' },
  { file: 'image_15979d58.png', cat: 'mstc', section: 'Analytic Geometry', title: 'Lines, Circles & Conic Sections' },
  { file: 'image_24b15587.png', cat: 'mstc', section: 'Differential Calculus', title: 'Derivatives, Curvature & Related Rates' },
  { file: 'image_27c240e1.png', cat: 'mstc', section: 'Integral Calculus', title: 'Areas, Volumes & Centroids by Integration' },
  { file: 'image_2ba82a07.png', cat: 'mstc', section: 'Differential Equations', title: 'First-Order ODEs & Growth/Decay Models' },
  { file: 'image_3d7129af.png', cat: 'mstc', section: 'Probability & Statistics', title: 'Permutations, Combinations & Distributions' },
  { file: 'image_3f6f6fc9.png', cat: 'mstc', section: 'Engineering Economy', title: 'Compound Interest, Annuities & Depreciation' },
  { file: 'image_41fedd46.png', cat: 'mstc', section: 'Surveying', title: 'Taping Corrections, Leveling & Traverse' },
  { file: 'image_45fbc75a.png', cat: 'mstc', section: 'Highway & Curves', title: 'Simple, Compound, Reverse & Parabolic Curves' },
  { file: 'image_4a07a42b.png', cat: 'mstc', section: 'Transportation Engineering', title: 'Traffic Flow, Stopping Sight Distance & Superelevation' },
  { file: 'image_4e7fa92e.png', cat: 'hpge', section: 'Fluid Properties & Hydrostatics', title: 'Unit Weight, Pressure & Plane Submerged Forces' },
  { file: 'image_51963f9a.png', cat: 'hpge', section: 'Buoyancy & Flotation', title: 'Archimedes Principle, Metacentric Height & Stability' },
  { file: 'image_5e0accf3.png', cat: 'hpge', section: 'Fluid Kinematics & Dynamics', title: 'Continuity, Bernoulli Equation & Orifices' },
  { file: 'image_6902fab3.png', cat: 'hpge', section: 'Pipe Flow', title: 'Darcy-Weisbach, Hazen-Williams & Pipe Networks' },
  { file: 'image_6937ea73.png', cat: 'hpge', section: 'Open Channel Flow', title: 'Manning Equation & Most Efficient Sections' },
  { file: 'image_6b39c8d2.png', cat: 'hpge', section: 'Hydraulic Jump & Weir', title: 'Specific Energy, Critical Depth & Weirs' },
  { file: 'image_778d1334.png', cat: 'hpge', section: 'Soil Phase Relationships', title: 'Void Ratio, Porosity, Saturation & Atterberg Limits' },
  { file: 'image_8bc2bbf9.png', cat: 'hpge', section: 'Soil Permeability & Seepage', title: 'Darcy Law, Flow Nets & Effective Stress' },
  { file: 'image_9529fb09.png', cat: 'hpge', section: 'Consolidation & Settlement', title: 'Primary Consolidation & Time Rate of Settlement' },
  { file: 'image_95fa7733.png', cat: 'hpge', section: 'Shear Strength of Soil', title: 'Mohr-Coulomb Failure Envelope & Triaxial Tests' },
  { file: 'image_97813db4.png', cat: 'hpge', section: 'Lateral Earth Pressure', title: 'Rankine & Coulomb Active/Passive Earth Pressures' },
  { file: 'image_9f864d82.png', cat: 'hpge', section: 'Shallow Foundations', title: 'Terzaghi & Meyerhof Bearing Capacity Equations' },
  { file: 'image_a7aae3b7.png', cat: 'psad', section: 'Engineering Mechanics', title: 'Force Systems, Equilibrium, Trusses & Friction' },
  { file: 'image_a85ef7ed.png', cat: 'psad', section: 'Strength of Materials', title: 'Axial Stress, Torsion, Flexure & Beam Deflection' },
  { file: 'image_a88f702a.png', cat: 'psad', section: 'Combined Stresses', title: 'Mohr Circle, Principal Stresses & Buckling' },
  { file: 'image_bc466c6a.png', cat: 'psad', section: 'Structural Theory', title: 'Influence Lines, Slope-Deflection & Moment Distribution' },
  { file: 'image_bcbf9a07.png', cat: 'psad', section: 'Reinforced Concrete — Flexure', title: 'NSCP 2015 Singly & Doubly Reinforced Beams' },
  { file: 'image_c20bdb12.png', cat: 'psad', section: 'Reinforced Concrete — Shear & Torsion', title: 'Stirrup Spacing & Diagonal Tension Design' },
  { file: 'image_c32daf8e.png', cat: 'psad', section: 'Reinforced Concrete — Columns', title: 'Tied & Spiral Columns, Interaction Diagrams' },
  { file: 'image_d1cbc9c8.png', cat: 'psad', section: 'Reinforced Concrete — Footings', title: 'Isolated Footings, Wide-Beam & Punching Shear' },
  { file: 'image_fb03decb.png', cat: 'psad', section: 'Steel Design', title: 'Tension Members, Compression & Flexural Members' },
  { file: 'image_fc00ea9d.png', cat: 'psad', section: 'Steel Connections & Timber', title: 'Bolted/Welded Connections & Timber Design' },
];

/* -------------------------------------------------------------------------- */
/* helpers                                                                    */
/* -------------------------------------------------------------------------- */

/** djb2 — cheap, stable content fingerprint used to detect a new push. */
function hashText(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i += 1) {
    h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  }
  return `${(h >>> 0).toString(36)}.${input.length.toString(36)}`;
}

/**
 * The repo files are plain scripts (`window.DECK = {...}`), not JSON, so pull
 * the object literal out and parse that instead of evaluating remote code.
 */
function parseGlobal<T>(text: string): T {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Unexpected payload shape');
  return JSON.parse(text.slice(start, end + 1)) as T;
}

function readCache<T>(key: string): CacheRecord<T> | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheRecord<T>;
    if (!parsed || !parsed.data || typeof parsed.at !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, record: CacheRecord<T>): void {
  try {
    localStorage.setItem(key, JSON.stringify(record));
  } catch {
    /* quota or private mode — the in-memory copy still works */
  }
}

/** Try each mirror in order until one returns a 200. */
async function fetchFirst(file: string): Promise<{ text: string; base: string }> {
  let lastError: unknown = null;
  for (const base of SOURCES) {
    try {
      const res = await fetch(`${base}/${file}`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const text = await res.text();
      if (!text || text.length < 64) throw new Error('Empty payload');
      return { text, base };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All mirrors failed');
}

/** Remote cards carry page/size metadata the UI does not use; keep the rest. */
function normaliseDeck(raw: FormulaDeck): FormulaDeck {
  const cards = (raw.cards ?? []).map((c) => ({
    id: String(c.id),
    title: c.title ?? '',
    section: c.section ?? '',
    cat: c.cat ?? '',
    img: c.img ?? '',
  }));
  if (!cards.length) throw new Error('Deck payload had no cards');
  return { categories: raw.categories ?? {}, cards };
}

function normaliseTermBook(raw: TermBook): TermBook {
  const items = (raw.items ?? []).map((it, idx) => ({
    i: typeof it.i === 'number' ? it.i : idx,
    t: it.t ?? '',
    d: it.d ?? '',
    cat: it.cat ?? '',
    sec: it.sec ?? '',
    near: it.near,
  }));
  if (!items.length) throw new Error('Term payload had no items');

  // Trust the printed category counts, but recompute so the chips can never
  // advertise a number the list cannot actually fill.
  const actual = new Map<string, number>();
  for (const it of items) actual.set(it.cat, (actual.get(it.cat) ?? 0) + 1);

  const cats = (raw.cats ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    count: actual.get(c.id) ?? c.count ?? 0,
  }));

  return { items, cats };
}

function buildLocalDeck(): FormulaDeck {
  return {
    categories: DECK_CATEGORIES,
    cards: BUNDLED_CARD_FILES.map((c, idx) => ({
      id: `fc-${c.cat}-${idx + 1}`,
      title: c.title,
      section: c.section,
      cat: c.cat,
      img: `/assets/aistudio/${c.file}`,
    })),
  };
}

function buildTermBook(): TermBook {
  const catCounts = new Map<string, { id: string; name: string; count: number }>();

  const items: TermItem[] = ENGINEEEYA_TERMS.map((term, idx) => {
    const catId = term.subject.toLowerCase();
    const catName =
      term.subject === 'MSTC' ? 'MSTC Terms' : term.subject === 'HPGE' ? 'HPGE Terms' : 'PSAD Terms';

    const existing = catCounts.get(catId);
    if (existing) {
      existing.count += 1;
    } else {
      catCounts.set(catId, { id: catId, name: catName, count: 1 });
    }

    return {
      i: idx,
      t: term.term,
      d: term.definition,
      cat: catId,
      sec: term.subCategory || term.subject,
    };
  });

  const byCat = new Map<string, number[]>();
  items.forEach((it) => {
    const arr = byCat.get(it.cat) ?? [];
    arr.push(it.i);
    byCat.set(it.cat, arr);
  });

  items.forEach((it) => {
    const siblings = byCat.get(it.cat) ?? [];
    it.near = siblings.filter((n) => n !== it.i).slice(0, 12);
  });

  return { items, cats: Array.from(catCounts.values()) };
}

async function loadResource<T>(
  file: string,
  key: string,
  normalise: (raw: T) => T,
  fallback: () => T,
  force: boolean,
  onCached?: (result: CachedLoadResult<T>) => void,
): Promise<CachedLoadResult<T>> {
  const cached = readCache<T>(key);

  // Paint from cache first so the section never shows a spinner on a warm visit.
  if (cached && onCached) {
    onCached({ data: cached.data, base: cached.base, at: cached.at, source: 'cache' });
  }

  if (cached && !force && Date.now() - cached.at < REVALIDATE_AFTER_MS) {
    return { data: cached.data, base: cached.base, at: cached.at, source: 'cache' };
  }

  try {
    const { text, base } = await fetchFirst(file);
    const hash = hashText(text);

    // Same content as the cached copy: keep the parsed object, just bump the clock.
    if (cached && cached.hash === hash) {
      const at = Date.now();
      writeCache(key, { ...cached, base, at });
      return { data: cached.data, base, at, source: 'network' };
    }

    const data = normalise(parseGlobal<T>(text));
    const at = Date.now();
    writeCache(key, { at, base, hash, data });
    return { data, base, at, source: 'network' };
  } catch {
    if (cached) {
      return { data: cached.data, base: cached.base, at: cached.at, source: 'cache-fallback' };
    }
    // Nothing cached and nothing reachable: use the bundled set, and report it
    // as a fallback so the header never claims a live sync it did not get.
    return {
      data: fallback(),
      base: CARD_SITE,
      at: Date.now(),
      source: 'cache-fallback',
      isFallback: true,
    };
  }
}

/* -------------------------------------------------------------------------- */
/* synchronous access                                                         */
/* -------------------------------------------------------------------------- */

/**
 * The last term book this tab parsed.
 *
 * Multiplayer resolves a room's paper *synchronously* when the host presses
 * Start, but the book arrives over the network. This holds the copy already
 * parsed in this tab so the draw does not have to await anything mid-start.
 */
let termBookMemory: TermBook | null = null;

export function rememberTermBook(book: TermBook): void {
  termBookMemory = book;
}

/**
 * The term book without awaiting.
 *
 * Falls back to the localStorage copy `loadTermBook` writes, so a returning
 * visitor can open a term room before the section itself has been visited this
 * session. `null` means this device has never downloaded the book, and the
 * caller must refuse to build a paper rather than invent one.
 */
export function readCachedTermBook(): TermBook | null {
  if (termBookMemory) return termBookMemory;
  const cached = readCache<TermBook>(CACHE_KEYS.terms);
  if (cached) termBookMemory = cached.data;
  return termBookMemory;
}

let formulaDeckMemory: FormulaDeck | null = null;

export function rememberFormulaDeck(deck: FormulaDeck): void {
  formulaDeckMemory = deck;
}

export function readCachedFormulaDeck(): FormulaDeck | null {
  if (formulaDeckMemory) return formulaDeckMemory;
  const cached = readCache<FormulaDeck>(CACHE_KEYS.deck);
  if (cached) formulaDeckMemory = cached.data;
  return formulaDeckMemory;
}

/* -------------------------------------------------------------------------- */
/* public API                                                                 */
/* -------------------------------------------------------------------------- */

export async function loadFormulaDeck(opts?: {
  force?: boolean;
  onCached?: (res: CachedLoadResult<FormulaDeck>) => void;
}): Promise<CachedLoadResult<FormulaDeck>> {
  const result = await loadResource<FormulaDeck>(
    'data.js',
    CACHE_KEYS.deck,
    normaliseDeck,
    buildLocalDeck,
    Boolean(opts?.force),
    opts?.onCached,
  );
  if (!result.isFallback) {
    rememberFormulaDeck(result.data);
  }
  return result;
}

export async function loadTermBook(opts?: {
  force?: boolean;
  onCached?: (res: CachedLoadResult<TermBook>) => void;
}): Promise<CachedLoadResult<TermBook>> {
  const result = await loadResource<TermBook>(
    'terms.js',
    CACHE_KEYS.terms,
    normaliseTermBook,
    buildTermBook,
    Boolean(opts?.force),
    opts?.onCached,
  );
  rememberTermBook(result.data);
  return result;
}

/** `assets/cards/p001_00.jpg` -> absolute URL on the given mirror. */
export function imageUrl(img: string, base?: string): string {
  if (!img) return '';
  if (/^(https?:|data:|blob:)/i.test(img)) return img;
  // Bundled fallback assets are served from this app's own origin.
  if (img.startsWith('/')) return img;
  const root = base || CARD_SITE;
  return `${root}/${img.replace(/^\/+/, '')}`;
}

/** Mirror to try when an <img> fails (e.g. a card added a minute ago). */
export function fallbackImageUrl(img: string, current?: string): string | null {
  if (!img) return null;
  if (/^(https?:|data:|blob:)/i.test(img) || img.startsWith('/')) return null;
  const index = SOURCES.indexOf(current || CARD_SITE);
  const next = SOURCES[(index < 0 ? 0 : index) + 1];
  if (!next) return null;
  return imageUrl(img, next);
}

/** Human label for the "synced from" pill. */
export function sourceLabel(base: string): string {
  if (base.includes('vercel.app')) return 'ce-cards.vercel.app';
  if (base.includes('jsdelivr')) return 'jsDelivr';
  if (base.includes('raw.githubusercontent')) return 'GitHub raw';
  try {
    return new URL(base).host;
  } catch {
    return base;
  }
}

export function formatSyncedAt(ts: number): string {
  if (!ts) return 'Just now';
  const diff = Math.max(0, Date.now() - ts);
  if (diff < 60_000) return 'just now';
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
