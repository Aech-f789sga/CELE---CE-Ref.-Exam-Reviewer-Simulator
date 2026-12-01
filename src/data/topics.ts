import { SubjectArea } from '../types/exam';

export interface TopicDef {
  id: string;
  label: string;
  subject: SubjectArea;
  keywords: string[];
}

export const TOPICS: TopicDef[] = [
  // MSTC
  { id: 'algebra', label: 'Algebra & Functions', subject: 'MSTC', keywords: ['algebra', 'quadratic', 'polynomial', 'sequence', 'series', 'ratio', 'age', 'mixture', 'work', 'motion', 'logarithm', 'vat', 'income tax', 'function'] },
  { id: 'trigonometry', label: 'Trigonometry', subject: 'MSTC', keywords: ['trigonometry', 'trigonometric', 'triangle', 'sine', 'cosine', 'bearing', 'angle of elevation', 'spherical'] },
  { id: 'geometry', label: 'Geometry & Mensuration', subject: 'MSTC', keywords: ['geometry', 'mensuration', 'circle', 'polygon', 'cone', 'sphere', 'cylinder', 'prism', 'frustum', 'conic', 'parabola', 'ellipse', 'hyperbola', 'analytic'] },
  { id: 'calculus', label: 'Calculus & Differential Equations', subject: 'MSTC', keywords: ['calculus', 'derivative', 'integral', 'maxima', 'minima', 'related rates', 'curvature', 'differential equation', 'ode'] },
  { id: 'probability', label: 'Probability & Statistics', subject: 'MSTC', keywords: ['probability', 'statistics', 'permutation', 'combination', 'mean', 'variance', 'normal distribution', 'binomial'] },
  { id: 'economy', label: 'Engineering Economy', subject: 'MSTC', keywords: ['economy', 'interest', 'annuity', 'depreciation', 'present worth', 'annual cost', 'rate of return', 'breakeven', 'amortization'] },
  { id: 'surveying', label: 'Surveying', subject: 'MSTC', keywords: ['surveying', 'leveling', 'taping', 'traverse', 'latitude', 'departure', 'stadia', 'photogrammetry', 'earthwork', 'prismoidal'] },
  { id: 'transportation', label: 'Highway & Transportation', subject: 'MSTC', keywords: ['highway', 'transportation', 'traffic', 'pavement', 'curve', 'superelevation', 'sight distance', 'asphalt', 'cbr', 'rail', 'port', 'construction management'] },
  // HPGE
  { id: 'fluid-properties', label: 'Fluid Properties & Hydrostatics', subject: 'HPGE', keywords: ['fluid properties', 'viscosity', 'surface tension', 'hydrostatic', 'pressure', 'manometer', 'submerged', 'dam', 'gate', 'buoyancy', 'metacentric', 'flotation', 'relative equilibrium'] },
  { id: 'fluid-dynamics', label: 'Fluid Kinematics & Pipe Flow', subject: 'HPGE', keywords: ['bernoulli', 'continuity', 'orifice', 'venturi', 'pipe', 'darcy', 'hazen', 'head loss', 'reynolds', 'pump', 'turbine', 'jet', 'impulse', 'momentum'] },
  { id: 'open-channel', label: 'Open Channel & Hydrology', subject: 'HPGE', keywords: ['open channel', 'manning', 'hydraulic jump', 'specific energy', 'weir', 'hydrology', 'runoff', 'well', 'aquifer', 'seepage'] },
  { id: 'soil-index', label: 'Soil Phase & Classification', subject: 'HPGE', keywords: ['phase', 'void ratio', 'porosity', 'moisture', 'specific gravity', 'atterberg', 'uscs', 'aashto', 'compaction', 'proctor', 'classification'] },
  { id: 'geotech-stress', label: 'Effective Stress, Seepage & Consolidation', subject: 'HPGE', keywords: ['effective stress', 'permeability', 'flow net', 'darcy', 'consolidation', 'settlement', 'compressibility', 'boussinesq'] },
  { id: 'foundations', label: 'Shear Strength, Retaining Walls & Foundations', subject: 'HPGE', keywords: ['shear strength', 'triaxial', 'mohr', 'earth pressure', 'rankine', 'coulomb', 'retaining', 'sheet pile', 'bearing capacity', 'terzaghi', 'footing', 'pile', 'slope stability'] },
  // PSAD
  { id: 'statics', label: 'Statics & Dynamics', subject: 'PSAD', keywords: ['statics', 'equilibrium', 'resultant', 'truss', 'friction', 'cable', 'moment of inertia', 'centroid', 'dynamics', 'kinematics', 'kinetics'] },
  { id: 'strength', label: 'Strength of Materials', subject: 'PSAD', keywords: ['strength', 'axial', 'torsion', 'shear and moment', 'flexural', 'bending', 'deflection', 'thin-walled', 'combined stress', 'mohr', 'buckling', 'euler', 'beam'] },
  { id: 'structural-theory', label: 'Structural Theory & Analysis', subject: 'PSAD', keywords: ['structural theory', 'indeterminate', 'influence line', 'portal method', 'cantilever method', 'slope-deflection', 'moment distribution', 'virtual work', 'frame'] },
  { id: 'reinforced-concrete', label: 'Reinforced Concrete Design', subject: 'PSAD', keywords: ['concrete', 'nscp', 'singly reinforced', 'doubly reinforced', 't-beam', 'stirrup', 'shear', 'column', 'interaction', 'footing', 'slab', 'development length', 'prestressed'] },
  { id: 'steel-timber', label: 'Steel & Timber Design', subject: 'PSAD', keywords: ['steel', 'aisc', 'wide flange', 'bolt', 'weld', 'rivet', 'base plate', 'tension member', 'compression member', 'timber', 'wood', 'construction'] },
];

export function topicById(id: string): TopicDef | undefined {
  return TOPICS.find((t) => t.id === id);
}

export function topicsForSubject(subject: SubjectArea): TopicDef[] {
  return TOPICS.filter((t) => t.subject === subject);
}

export function normaliseTopic(category: string | undefined, subject: SubjectArea): string | null {
  if (!category) return null;
  const lower = category.toLowerCase();
  const candidates = TOPICS.filter((t) => t.subject === subject);
  for (const topic of candidates) {
    if (topic.keywords.some((kw) => lower.includes(kw))) {
      return topic.id;
    }
  }
  return null;
}
