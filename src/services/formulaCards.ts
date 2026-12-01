import { ENGINEEEYA_TERMS } from '../data/engineereyaTerms';

export const CARD_SITE = typeof window !== 'undefined' ? window.location.origin : '';
export const SOURCES: string[] = [CARD_SITE];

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
  source: 'local' | 'cache' | 'cache-fallback';
}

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

export function imageUrl(img: string, _base?: string): string {
  if (!img) return '';
  if (/^(https?:|data:|\/)/i.test(img)) return img;
  return `/assets/aistudio/${img}`;
}

export function fallbackImageUrl(img: string, _currentBase?: string): string | null {
  if (!img) return null;
  if (img.startsWith('/assets/aistudio/')) return null;
  return `/assets/aistudio/${img.replace(/^\/+/, '')}`;
}

export function formatSyncedAt(ts: number): string {
  if (!ts) return 'Just now';
  const diff = Math.max(0, Date.now() - ts);
  if (diff < 60_000) return 'just now';
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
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
      term.subject === 'MSTC'
        ? 'MSTC Terms'
        : term.subject === 'HPGE'
        ? 'HPGE Terms'
        : 'PSAD Terms';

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

  // Populate nearby indices from the same category for realistic MCQ distractors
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

  return {
    items,
    cats: Array.from(catCounts.values()),
  };
}

export async function loadFormulaDeck(opts?: {
  force?: boolean;
  onCached?: (res: CachedLoadResult<FormulaDeck>) => void;
}): Promise<CachedLoadResult<FormulaDeck>> {
  const data = buildLocalDeck();
  const result: CachedLoadResult<FormulaDeck> = {
    data,
    base: CARD_SITE,
    at: Date.now(),
    source: 'local',
  };
  opts?.onCached?.(result);
  return result;
}

export async function loadTermBook(opts?: {
  force?: boolean;
  onCached?: (res: CachedLoadResult<TermBook>) => void;
}): Promise<CachedLoadResult<TermBook>> {
  const data = buildTermBook();
  const result: CachedLoadResult<TermBook> = {
    data,
    base: CARD_SITE,
    at: Date.now(),
    source: 'local',
  };
  opts?.onCached?.(result);
  return result;
}
