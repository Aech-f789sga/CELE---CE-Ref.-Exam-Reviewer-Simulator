import type { Question, SubjectArea } from '../types/exam';

export type TopicSubject =
  | 'basic-math'
  | 'calculus'
  | 'statics'
  | 'strength'
  | 'fluid-mechanics';

export interface TopicSubjectMeta {
  id: TopicSubject;
  name: string;
  blurb: string;
}

export interface TopicDef {
  id: string;
  name: string;
  subject: TopicSubject;
  boardArea: SubjectArea;
  keyPending?: boolean;
}

export interface TopicQuestion extends Question {
  topicId: string;
}

export type TopicQuota = number | 'all';

export const TOPIC_SUBJECTS: TopicSubjectMeta[] = [
  {
    id: 'basic-math',
    name: 'Basic Mathematics',
    blurb: 'Algebra, Trigonometry & Analytic/Plane Geometry',
  },
  {
    id: 'calculus',
    name: 'Differential & Integral Calculus',
    blurb: 'Limits, Derivatives, Optimization, Integrals & ODEs',
  },
  {
    id: 'statics',
    name: 'Engineering Mechanics (Statics)',
    blurb: 'Resultants, Equilibrium, Trusses, Friction & Centroids',
  },
  {
    id: 'strength',
    name: 'Strength of Materials',
    blurb: 'Axial Stress, Torsion, Shear/Moment, Deflection & Buckling',
  },
  {
    id: 'fluid-mechanics',
    name: 'Fluid Mechanics & Hydraulics',
    blurb: 'Hydrostatics, Buoyancy, Bernoulli, Pipe Flow & Open Channels',
  },
];

export const TOPICS: TopicDef[] = [
  { id: 'bm-algebra', name: 'Algebra', subject: 'basic-math', boardArea: 'MSTC' },
  { id: 'bm-trigonometry', name: 'Trigonometry', subject: 'basic-math', boardArea: 'MSTC' },
  { id: 'bm-geometry', name: 'Geometry & Conics', subject: 'basic-math', boardArea: 'MSTC' },
  { id: 'cal-diff', name: 'Differential Calculus', subject: 'calculus', boardArea: 'MSTC' },
  { id: 'cal-int', name: 'Integral Calculus & ODE', subject: 'calculus', boardArea: 'MSTC' },
  { id: 'stat-eq', name: 'Equilibrium & Trusses', subject: 'statics', boardArea: 'PSAD' },
  { id: 'stat-fric', name: 'Friction & Centroids', subject: 'statics', boardArea: 'PSAD' },
  { id: 'str-axial', name: 'Axial, Torsion & Shear', subject: 'strength', boardArea: 'PSAD' },
  { id: 'str-flex', name: 'Flexure, Deflection & Buckling', subject: 'strength', boardArea: 'PSAD' },
  { id: 'fl-hydro', name: 'Hydrostatics & Buoyancy', subject: 'fluid-mechanics', boardArea: 'HPGE' },
  { id: 'fl-flow', name: 'Pipe & Open Channel Flow', subject: 'fluid-mechanics', boardArea: 'HPGE' },
];

type RawItem = {
  id: string;
  number: number;
  topicId: string;
  subject: SubjectArea;
  category: string;
  text: string;
  opts: [string, string, string, string];
  ans: 'A' | 'B' | 'C' | 'D';
  figureImg?: string;
  summary: string;
};

function makeTopicQuestion(raw: RawItem): TopicQuestion {
  return {
    id: raw.id,
    number: raw.number,
    subject: raw.subject,
    year: 0,
    month: 'May',
    category: raw.category,
    text: raw.text,
    options: raw.opts.map((text, idx) => ({
      label: (['A', 'B', 'C', 'D'] as const)[idx],
      text,
    })),
    correctAnswer: raw.ans,
    referenceSource: 'Gillesania',
    topicId: raw.topicId,
    ...(raw.figureImg
      ? {
          figureSvg: `<div class="flex flex-col items-center justify-center w-full py-2"><img src="${raw.figureImg}" alt="Topic diagram ${raw.number}" class="max-w-md w-full h-auto object-contain rounded-lg bg-white p-2.5 shadow-sm border border-slate-200" loading="eager" /></div>`,
          figureCaption: `Figure ${raw.number}`,
        }
      : {}),
    solution: {
      summary: raw.summary,
      steps: [raw.summary],
      finalAnswer: `Option ${raw.ans}`,
    },
  };
}

const RAW_ITEMS: RawItem[] = [
  // bm-algebra
  {
    id: 'tb-alg-1',
    number: 1,
    topicId: 'bm-algebra',
    subject: 'MSTC',
    category: 'Algebra - Quadratic Equations',
    text: 'Find the sum of the roots of the quadratic equation $3x^2 - 12x + 7 = 0$.',
    opts: ['$4$', '$-4$', '$7/3$', '$12$'],
    ans: 'A',
    summary: 'For $ax^2 + bx + c = 0$, the sum of roots is $-b/a = 12/3 = 4$.',
  },
  {
    id: 'tb-alg-2',
    number: 2,
    topicId: 'bm-algebra',
    subject: 'MSTC',
    category: 'Algebra - Logarithms',
    text: 'Solve for $x$ if $\\log_2(x - 3) + \\log_2(x + 3) = 4$.',
    opts: ['$4$', '$5$', '$6$', '$7$'],
    ans: 'B',
    summary: '$\\log_2(x^2 - 9) = 4 \\Rightarrow x^2 - 9 = 16 \\Rightarrow x^2 = 25 \\Rightarrow x = 5$ (since $x > 3$).',
  },
  {
    id: 'tb-alg-3',
    number: 3,
    topicId: 'bm-algebra',
    subject: 'MSTC',
    category: 'Algebra - Work Problem',
    text: 'Pipe A can fill a tank in 6 hours and Pipe B can fill the same tank in 4 hours. How many hours will it take both pipes working together to fill the tank?',
    opts: ['$2.0\\text{ hr}$', '$2.4\\text{ hr}$', '$2.5\\text{ hr}$', '$3.0\\text{ hr}$'],
    ans: 'B',
    summary: 'Combined rate $= 1/6 + 1/4 = 5/12$ tank/hr, so time $= 12/5 = 2.4$ hours.',
  },
  {
    id: 'tb-alg-4',
    number: 4,
    topicId: 'bm-algebra',
    subject: 'MSTC',
    category: 'Algebra - Progressions',
    text: 'The 3rd term of an arithmetic progression is 11 and the 7th term is 27. Find the 10th term.',
    opts: ['$35$', '$37$', '$39$', '$41$'],
    ans: 'C',
    summary: 'Common difference $d = (27 - 11)/(7 - 3) = 4$. Thus $a_{10} = a_7 + 3d = 27 + 12 = 39$.',
  },
  {
    id: 'tb-alg-5',
    number: 5,
    topicId: 'bm-algebra',
    subject: 'MSTC',
    category: 'Algebra - Binomial Theorem',
    text: 'Find the coefficient of $x^3$ in the expansion of $(2x - 1)^5$.',
    opts: ['$-40$', '$40$', '$-80$', '$80$'],
    ans: 'D',
    summary: 'Term with $x^3$ is $\\binom{5}{2}(2x)^3(-1)^2 = 10 \\cdot 8 x^3 (1) = 80x^3$.',
  },
  {
    id: 'tb-alg-6',
    number: 6,
    topicId: 'bm-algebra',
    subject: 'MSTC',
    category: 'Algebra - Mixture',
    text: 'How many liters of a 40% acid solution must be mixed with 20 liters of a 10% acid solution to produce a 20% acid solution?',
    opts: ['$8\\text{ L}$', '$10\\text{ L}$', '$12\\text{ L}$', '$15\\text{ L}$'],
    ans: 'B',
    summary: '$0.40x + 0.10(20) = 0.20(x + 20) \\Rightarrow 0.20x = 2 \\Rightarrow x = 10$ L.',
  },
  // bm-trigonometry
  {
    id: 'tb-trig-1',
    number: 7,
    topicId: 'bm-trigonometry',
    subject: 'MSTC',
    category: 'Trigonometry - Identities',
    text: 'If $\\sin\\theta = 3/5$ and $\\theta$ is in Quadrant II, find $\\cos 2\\theta$.',
    opts: ['$7/25$', '$-7/25$', '$24/25$', '$-24/25$'],
    ans: 'A',
    summary: '$\\cos 2\\theta = 1 - 2\\sin^2\\theta = 1 - 2(9/25) = 7/25$.',
  },
  {
    id: 'tb-trig-2',
    number: 8,
    topicId: 'bm-trigonometry',
    subject: 'MSTC',
    category: 'Trigonometry - Triangle Solution',
    text: 'Two sides of a triangle measure $12\\text{ m}$ and $15\\text{ m}$ with an included angle of $60^\\circ$. Find the area of the triangle.',
    opts: ['$45\\sqrt{3}\\text{ m}^2$', '$90\\sqrt{3}\\text{ m}^2$', '$45\\text{ m}^2$', '$78.0\\text{ m}^2$'],
    ans: 'A',
    summary: 'Area $= \\frac{1}{2}(12)(15)\\sin 60^\\circ = 90(\\sqrt{3}/2) = 45\\sqrt{3}\\text{ m}^2$.',
  },
  {
    id: 'tb-trig-3',
    number: 9,
    topicId: 'bm-trigonometry',
    subject: 'MSTC',
    category: 'Trigonometry - Bearings',
    text: 'From point A, a tower has an angle of elevation of $30^\\circ$. Moving $40\\text{ m}$ closer along level ground to point B raises the angle of elevation to $60^\\circ$. Find the height of the tower.',
    opts: ['$20\\text{ m}$', '$20\\sqrt{3}\\text{ m}$', '$40\\text{ m}$', '$30\\sqrt{3}\\text{ m}$'],
    ans: 'B',
    summary: '$h = d / (\\cot 30^\\circ - \\cot 60^\\circ) = 40 / (\\sqrt{3} - 1/\\sqrt{3}) = 20\\sqrt{3}\\text{ m}$.',
  },
  {
    id: 'tb-trig-4',
    number: 10,
    topicId: 'bm-trigonometry',
    subject: 'MSTC',
    category: 'Trigonometry - Law of Cosines',
    text: 'A triangle has sides $a = 7$, $b = 8$, and $c = 13$. Find the largest interior angle.',
    opts: ['$90^\\circ$', '$105^\\circ$', '$120^\\circ$', '$135^\\circ$'],
    ans: 'C',
    summary: '$\\cos C = (7^2 + 8^2 - 13^2)/(2 \\cdot 7 \\cdot 8) = -56/112 = -1/2 \\Rightarrow C = 120^\\circ$.',
  },
  {
    id: 'tb-trig-5',
    number: 11,
    topicId: 'bm-trigonometry',
    subject: 'MSTC',
    category: 'Trigonometry - Triangle Across River',
    text: 'In the survey triangle across a river shown in the diagram, solve for the distance across the river using the Law of Sines.',
    opts: ['$164.2\\text{ ft}$', '$182.5\\text{ ft}$', '$208.1\\text{ ft}$', '$221.4\\text{ ft}$'],
    ans: 'C',
    figureImg: '/images/basicmath/bm-q175.png',
    summary: 'Apply the Law of Sines using the opposite angle sum $180^\\circ - (82^\\circ + 52^\\circ) = 46^\\circ$.',
  },
  // bm-geometry
  {
    id: 'tb-geo-1',
    number: 12,
    topicId: 'bm-geometry',
    subject: 'MSTC',
    category: 'Geometry - Circle & Lines',
    text: 'Find the radius of the circle $x^2 + y^2 - 6x + 8y - 11 = 0$.',
    opts: ['$4$', '$5$', '$6$', '$7$'],
    ans: 'C',
    summary: 'Completing the square: $(x-3)^2 + (y+4)^2 = 11 + 9 + 16 = 36$, so $r = 6$.',
  },
  {
    id: 'tb-geo-2',
    number: 13,
    topicId: 'bm-geometry',
    subject: 'MSTC',
    category: 'Geometry - Parabola',
    text: 'Find the length of the latus rectum of the parabola $y^2 - 8x + 4y + 20 = 0$.',
    opts: ['$2$', '$4$', '$8$', '$16$'],
    ans: 'C',
    summary: '$(y+2)^2 = 8(x-2) = 4a(x-2)$, so the latus rectum $4a = 8$.',
  },
  {
    id: 'tb-geo-3',
    number: 14,
    topicId: 'bm-geometry',
    subject: 'MSTC',
    category: 'Geometry - Mensuration',
    text: 'A right circular cone has a base radius of $6\\text{ cm}$ and a height of $8\\text{ cm}$. What is its lateral surface area?',
    opts: ['$48\\pi\\text{ cm}^2$', '$60\\pi\\text{ cm}^2$', '$72\\pi\\text{ cm}^2$', '$96\\pi\\text{ cm}^2$'],
    ans: 'B',
    summary: 'Slant height $l = \\sqrt{6^2 + 8^2} = 10\\text{ cm}$; $A_L = \\pi r l = \\pi(6)(10) = 60\\pi\\text{ cm}^2$.',
  },
  {
    id: 'tb-geo-4',
    number: 15,
    topicId: 'bm-geometry',
    subject: 'MSTC',
    category: 'Geometry - Analytic Distance',
    text: 'Find the perpendicular distance from the point $(3, -2)$ to the line $4x - 3y + 7 = 0$.',
    opts: ['$4$', '$5$', '$6$', '$7$'],
    ans: 'B',
    summary: '$d = |4(3) - 3(-2) + 7| / \\sqrt{4^2 + (-3)^2} = |12 + 6 + 7| / 5 = 25/5 = 5$.',
  },
  {
    id: 'tb-geo-5',
    number: 16,
    topicId: 'bm-geometry',
    subject: 'MSTC',
    category: 'Geometry - Ellipse',
    text: 'What is the eccentricity of the ellipse $9x^2 + 25y^2 = 225$?',
    opts: ['$0.6$', '$0.8$', '$0.75$', '$0.5$'],
    ans: 'B',
    summary: '$a = 5$, $b = 3$, $c = \\sqrt{25 - 9} = 4$, so $e = c/a = 4/5 = 0.8$.',
  },
  // cal-diff
  {
    id: 'tb-cdiff-1',
    number: 17,
    topicId: 'cal-diff',
    subject: 'MSTC',
    category: 'Differential Calculus - Limits',
    text: 'Evaluate $\\lim_{x \\to 0} \\frac{\\sin 5x}{2x}$.',
    opts: ['$0$', '$2/5$', '$5/2$', '$5$'],
    ans: 'C',
    summary: '$\\lim_{x \\to 0} \\frac{5}{2} \\cdot \\frac{\\sin 5x}{5x} = \\frac{5}{2}$.',
  },
  {
    id: 'tb-cdiff-2',
    number: 18,
    topicId: 'cal-diff',
    subject: 'MSTC',
    category: 'Differential Calculus - Maxima/Minima',
    text: 'A rectangular lot adjacent to a straight river is to be fenced on three sides using $120\\text{ m}$ of fencing. What is the maximum possible enclosed area?',
    opts: ['$1200\\text{ m}^2$', '$1600\\text{ m}^2$', '$1800\\text{ m}^2$', '$2400\\text{ m}^2$'],
    ans: 'C',
    summary: '$2x + y = 120 \\Rightarrow A = x(120 - 2x)$. Setting $A\' = 0$ gives $x = 30\\text{ m}$, $y = 60\\text{ m}$, $A = 1800\\text{ m}^2$.',
  },
  {
    id: 'tb-cdiff-3',
    number: 19,
    topicId: 'cal-diff',
    subject: 'MSTC',
    category: 'Differential Calculus - Related Rates',
    text: 'Water is poured into a conical tank (radius $3\\text{ m}$, height $6\\text{ m}$) at $2\\text{ m}^3/\\text{min}$. Find the rate at which the water level is rising when the depth is $2\\text{ m}$.',
    opts: ['$\\frac{1}{\\pi}\\text{ m/min}$', '$\\frac{2}{\\pi}\\text{ m/min}$', '$\\frac{1}{2\\pi}\\text{ m/min}$', '$\\frac{4}{\\pi}\\text{ m/min}$'],
    ans: 'B',
    summary: '$r = h/2 \\Rightarrow V = \\frac{\\pi}{12}h^3 \\Rightarrow \\frac{dV}{dt} = \\frac{\\pi}{4}h^2 \\frac{dh}{dt}$. At $h=2$, $2 = \\pi \\frac{dh}{dt} \\Rightarrow \\frac{dh}{dt} = \\frac{2}{\\pi}$.',
  },
  {
    id: 'tb-cdiff-4',
    number: 20,
    topicId: 'cal-diff',
    subject: 'MSTC',
    category: 'Differential Calculus - Curvature',
    text: 'Find the radius of curvature of the parabola $y = x^2$ at the vertex $(0, 0)$.',
    opts: ['$0.25$', '$0.50$', '$1.00$', '$2.00$'],
    ans: 'B',
    summary: 'At $(0,0)$, $y\' = 0$ and $y\'\' = 2$, so $R = \\frac{(1 + 0)^{3/2}}{|2|} = 0.50$.',
  },
  {
    id: 'tb-cdiff-5',
    number: 21,
    topicId: 'cal-diff',
    subject: 'MSTC',
    category: 'Differential Calculus - Tangent Slope',
    text: 'Find the slope of the curve $x^2 + y^2 - 4xy = 1$ at the point $(1, 0)$.',
    opts: ['$1/2$', '$2$', '$-1/2$', '$-2$'],
    ans: 'A',
    summary: 'Implicit differentiation: $2x + 2yy\' - 4y - 4xy\' = 0$. At $(1,0)$: $2 - 4y\' = 0 \\Rightarrow y\' = 1/2$.',
  },
  // cal-int
  {
    id: 'tb-cint-1',
    number: 22,
    topicId: 'cal-int',
    subject: 'MSTC',
    category: 'Integral Calculus - Area Between Curves',
    text: 'Find the area bounded by the parabola $y = 4 - x^2$ and the $x$-axis.',
    opts: ['$16/3$', '$32/3$', '$8/3$', '$64/3$'],
    ans: 'B',
    summary: '$A = \\int_{-2}^{2}(4 - x^2)\\,dx = 2[4x - x^3/3]_0^2 = 2(8 - 8/3) = 32/3$.',
  },
  {
    id: 'tb-cint-2',
    number: 23,
    topicId: 'cal-int',
    subject: 'MSTC',
    category: 'Integral Calculus - Volume of Revolution',
    text: 'The region bounded by $y = x$, $x = 0$, and $x = 3$ in Quadrant I is revolved about the $x$-axis. Find the volume generated.',
    opts: ['$3\\pi$', '$6\\pi$', '$9\\pi$', '$27\\pi$'],
    ans: 'C',
    summary: '$V = \\pi \\int_0^3 x^2\\,dx = \\pi [x^3/3]_0^3 = 9\\pi$.',
  },
  {
    id: 'tb-cint-3',
    number: 24,
    topicId: 'cal-int',
    subject: 'MSTC',
    category: 'Integral Calculus - Differential Equations',
    text: 'Solve the separable differential equation $\\frac{dy}{dx} = 2xy$ given $y(0) = 3$.',
    opts: ['$y = 3e^{x^2}$', '$y = 3e^{2x}$', '$y = e^{x^2} + 2$', '$y = 3x^2$'],
    ans: 'A',
    summary: '$\\int \\frac{dy}{y} = \\int 2x\\,dx \\Rightarrow \\ln|y| = x^2 + C \\Rightarrow y = 3e^{x^2}$.',
  },
  {
    id: 'tb-cint-4',
    number: 25,
    topicId: 'cal-int',
    subject: 'MSTC',
    category: 'Integral Calculus - Centroid',
    text: 'Find the centroidal distance $\\bar{x}$ from the $y$-axis of the region bounded by $y = x^2$, $y = 0$, and $x = 2$.',
    opts: ['$1.0$', '$1.2$', '$1.5$', '$1.6$'],
    ans: 'C',
    summary: '$A = \\int_0^2 x^2 dx = 8/3$; $M_y = \\int_0^2 x^3 dx = 4$; $\\bar{x} = 4 / (8/3) = 1.5$.',
  },
  // stat-eq
  {
    id: 'tb-seq-1',
    number: 26,
    topicId: 'stat-eq',
    subject: 'PSAD',
    category: 'Statics - Resultant of Forces',
    text: 'Two forces of $60\\text{ N}$ and $80\\text{ N}$ act at right angles to each other. Find the magnitude of their resultant.',
    opts: ['$100\\text{ N}$', '$120\\text{ N}$', '$140\\text{ N}$', '$70\\text{ N}$'],
    ans: 'A',
    summary: '$R = \\sqrt{60^2 + 80^2} = 100\\text{ N}$.',
  },
  {
    id: 'tb-seq-2',
    number: 27,
    topicId: 'stat-eq',
    subject: 'PSAD',
    category: 'Statics - Beam Reactions',
    text: 'A simply supported beam of span $10\\text{ m}$ carries a concentrated load of $50\\text{ kN}$ at $2\\text{ m}$ from the left support A. Find the reaction at right support B.',
    opts: ['$10\\text{ kN}$', '$20\\text{ kN}$', '$30\\text{ kN}$', '$40\\text{ kN}$'],
    ans: 'A',
    summary: '$\\sum M_A = 0 \\Rightarrow 10 R_B = 50(2) \\Rightarrow R_B = 10\\text{ kN}$.',
  },
  {
    id: 'tb-seq-3',
    number: 28,
    topicId: 'stat-eq',
    subject: 'PSAD',
    category: 'Statics - Truss Zero-Force Members',
    text: 'At an unloaded joint of a planar truss where exactly two non-collinear members meet, what can be concluded about the axial forces in both members?',
    opts: ['Both carry equal tension', 'Both carry equal compression', 'Both are zero-force members', 'One is in tension and one in compression'],
    ans: 'C',
    summary: 'By $\\sum F_x = 0$ and $\\sum F_y = 0$ at an unloaded 2-member non-collinear joint, both member forces must be zero.',
  },
  {
    id: 'tb-seq-4',
    number: 29,
    topicId: 'stat-eq',
    subject: 'PSAD',
    category: 'Statics - Cable Equilibrium',
    text: 'A $100\\text{ kg}$ mass hangs symmetrically from two cables each inclined at $30^\\circ$ above the horizontal. Using $g = 9.81\\text{ m/s}^2$, find the tension in each cable.',
    opts: ['$490.5\\text{ N}$', '$849.6\\text{ N}$', '$981.0\\text{ N}$', '$1132.8\\text{ N}$'],
    ans: 'C',
    summary: '$2T\\sin 30^\\circ = mg = 981\\text{ N} \\Rightarrow T = 981\\text{ N}$.',
  },
  // stat-fric
  {
    id: 'tb-sfric-1',
    number: 30,
    topicId: 'stat-fric',
    subject: 'PSAD',
    category: 'Statics - Dry Friction',
    text: 'A $200\\text{ N}$ block rests on a horizontal floor with coefficient of static friction $\\mu_s = 0.35$. What horizontal force is required to initiate motion?',
    opts: ['$50\\text{ N}$', '$60\\text{ N}$', '$70\\text{ N}$', '$80\\text{ N}$'],
    ans: 'C',
    summary: '$F_{\\max} = \\mu_s N = 0.35(200) = 70\\text{ N}$.',
  },
  {
    id: 'tb-sfric-2',
    number: 31,
    topicId: 'stat-fric',
    subject: 'PSAD',
    category: 'Statics - Angle of Repose',
    text: 'A block placed on an inclined plane begins to slide downward when the incline reaches $25^\\circ$. Find the coefficient of static friction.',
    opts: ['$0.423$', '$0.466$', '$0.500$', '$0.906$'],
    ans: 'B',
    summary: '$\\mu_s = \\tan 25^\\circ \\approx 0.466$.',
  },
  {
    id: 'tb-sfric-3',
    number: 32,
    topicId: 'stat-fric',
    subject: 'PSAD',
    category: 'Statics - Moment of Inertia',
    text: 'Find the centroidal moment of inertia $I_x$ of a rectangle $100\\text{ mm}$ wide by $240\\text{ mm}$ deep.',
    opts: ['$1.152 \\times 10^8\\text{ mm}^4$', '$1.440 \\times 10^8\\text{ mm}^4$', '$5.760 \\times 10^7\\text{ mm}^4$', '$4.608 \\times 10^8\\text{ mm}^4$'],
    ans: 'A',
    summary: '$I_x = \\frac{bh^3}{12} = \\frac{100(240)^3}{12} = 1.152 \\times 10^8\\text{ mm}^4$.',
  },
  {
    id: 'tb-sfric-4',
    number: 33,
    topicId: 'stat-fric',
    subject: 'PSAD',
    category: 'Statics - Parallel Axis Theorem',
    text: 'A circular area has radius $r = 100\\text{ mm}$. Find its moment of inertia about a tangent axis.',
    opts: ['$\\frac{1}{4}\\pi r^4$', '$\\frac{1}{2}\\pi r^4$', '$\\frac{5}{4}\\pi r^4$', '$\\frac{3}{2}\\pi r^4$'],
    ans: 'C',
    summary: '$I = I_c + Ad^2 = \\frac{1}{4}\\pi r^4 + (\\pi r^2)r^2 = \\frac{5}{4}\\pi r^4$.',
  },
  // str-axial
  {
    id: 'tb-strax-1',
    number: 34,
    topicId: 'str-axial',
    subject: 'PSAD',
    category: 'Strength of Materials - Axial Deformation',
    text: 'A steel rod ($E = 200\\text{ GPa}$) of length $2.0\\text{ m}$ and cross-sectional area $500\\text{ mm}^2$ carries an axial tensile load of $80\\text{ kN}$. Find its elongation.',
    opts: ['$0.8\\text{ mm}$', '$1.2\\text{ mm}$', '$1.6\\text{ mm}$', '$2.4\\text{ mm}$'],
    ans: 'C',
    summary: '$\\delta = \\frac{PL}{AE} = \\frac{80{,}000 \\times 2000}{500 \\times 200{,}000} = 1.6\\text{ mm}$.',
  },
  {
    id: 'tb-strax-2',
    number: 35,
    topicId: 'str-axial',
    subject: 'PSAD',
    category: 'Strength of Materials - Torsion',
    text: 'A solid circular shaft of diameter $50\\text{ mm}$ transmits a torque of $1.5\\text{ kN}\\cdot\\text{m}$. Find the maximum shear stress in the shaft.',
    opts: ['$48.9\\text{ MPa}$', '$61.1\\text{ MPa}$', '$73.4\\text{ MPa}$', '$30.6\\text{ MPa}$'],
    ans: 'B',
    summary: '$\\tau_{\\max} = \\frac{16T}{\\pi d^3} = \\frac{16(1.5\\times 10^6)}{\\pi (50)^3} \\approx 61.1\\text{ MPa}$.',
  },
  {
    id: 'tb-strax-3',
    number: 36,
    topicId: 'str-axial',
    subject: 'PSAD',
    category: 'Strength of Materials - Thin-Walled Vessel',
    text: 'A cylindrical pressure vessel with inner diameter $1200\\text{ mm}$ and wall thickness $12\\text{ mm}$ holds an internal pressure of $1.4\\text{ MPa}$. Find the hoop (circumferential) stress.',
    opts: ['$35\\text{ MPa}$', '$70\\text{ MPa}$', '$105\\text{ MPa}$', '$140\\text{ MPa}$'],
    ans: 'B',
    summary: '$\\sigma_t = \\frac{pD}{2t} = \\frac{1.4(1200)}{2(12)} = 70\\text{ MPa}$.',
  },
  {
    id: 'tb-strax-4',
    number: 37,
    topicId: 'str-axial',
    subject: 'PSAD',
    category: 'Strength of Materials - Thermal Stress',
    text: 'A steel bar ($E = 200\\text{ GPa}$, $\\alpha = 11.7 \\times 10^{-6}/^\\circ\\text{C}$) is rigidly clamped at both ends and heated by $40^\\circ\\text{C}$. Find the induced compressive stress.',
    opts: ['$46.8\\text{ MPa}$', '$70.2\\text{ MPa}$', '$93.6\\text{ MPa}$', '$117.0\\text{ MPa}$'],
    ans: 'C',
    summary: '$\\sigma = E\\alpha\\Delta T = 200{,}000 \\times 11.7 \\times 10^{-6} \\times 40 = 93.6\\text{ MPa}$.',
  },
  // str-flex
  {
    id: 'tb-strfl-1',
    number: 38,
    topicId: 'str-flex',
    subject: 'PSAD',
    category: 'Strength of Materials - Flexural Stress',
    text: 'A rectangular timber beam $150\\text{ mm} \\times 300\\text{ mm}$ resists a bending moment of $22.5\\text{ kN}\\cdot\\text{m}$. Find the maximum flexural stress.',
    opts: ['$5.0\\text{ MPa}$', '$7.5\\text{ MPa}$', '$10.0\\text{ MPa}$', '$12.5\\text{ MPa}$'],
    ans: 'C',
    summary: '$f_b = \\frac{6M}{bh^2} = \\frac{6(22.5\\times 10^6)}{150(300)^2} = 10.0\\text{ MPa}$.',
  },
  {
    id: 'tb-strfl-2',
    number: 39,
    topicId: 'str-flex',
    subject: 'PSAD',
    category: 'Strength of Materials - Beam Deflection',
    text: 'A cantilever beam of length $L$ carries a concentrated load $P$ at its free end. What is the maximum deflection at the free end?',
    opts: ['$\\frac{PL^3}{48EI}$', '$\\frac{PL^3}{3EI}$', '$\\frac{5PL^3}{384EI}$', '$\\frac{PL^3}{8EI}$'],
    ans: 'B',
    summary: 'For a tip-loaded cantilever beam, $\\delta_{\\max} = \\frac{PL^3}{3EI}$.',
  },
  {
    id: 'tb-strfl-3',
    number: 40,
    topicId: 'str-flex',
    subject: 'PSAD',
    category: 'Strength of Materials - Euler Buckling',
    text: 'If the unsupported length of a pinned-pinned Euler column is doubled while keeping its cross-section constant, how does the critical buckling load change?',
    opts: ['Reduces to 1/2', 'Reduces to 1/4', 'Doubles', 'Quadruples'],
    ans: 'B',
    summary: '$P_{cr} = \\frac{\\pi^2 EI}{L^2}$, so doubling $L$ reduces $P_{cr}$ to $1/4$ of its original value.',
  },
  {
    id: 'tb-strfl-4',
    number: 41,
    topicId: 'str-flex',
    subject: 'PSAD',
    category: 'Strength of Materials - Horizontal Shear',
    text: 'For a rectangular beam of cross-sectional area $A$ carrying vertical shear $V$, what is the maximum shear stress at the neutral axis?',
    opts: ['$V/A$', '$1.25 V/A$', '$1.5 V/A$', '$2.0 V/A$'],
    ans: 'C',
    summary: 'For a rectangular cross-section, $\\tau_{\\max} = \\frac{3V}{2A} = 1.5 \\frac{V}{A}$.',
  },
  // fl-hydro
  {
    id: 'tb-flh-1',
    number: 42,
    topicId: 'fl-hydro',
    subject: 'HPGE',
    category: 'Fluid Mechanics - Hydrostatic Pressure',
    text: 'Find the gauge pressure at a depth of $8.0\\text{ m}$ in oil having a specific gravity of $0.85$. Use $\\gamma_w = 9.81\\text{ kN/m}^3$.',
    opts: ['$66.71\\text{ kPa}$', '$78.48\\text{ kPa}$', '$58.86\\text{ kPa}$', '$83.39\\text{ kPa}$'],
    ans: 'A',
    summary: '$p = \\gamma h = 0.85(9.81)(8.0) = 66.71\\text{ kPa}$.',
  },
  {
    id: 'tb-flh-2',
    number: 43,
    topicId: 'fl-hydro',
    subject: 'HPGE',
    category: 'Fluid Mechanics - Buoyancy',
    text: 'A block of wood ($SG = 0.65$) floats in seawater ($SG = 1.03$). What percentage of the block\'s volume is submerged?',
    opts: ['$36.9\\%$', '$63.1\\%$', '$65.0\\%$', '$66.9\\%$'],
    ans: 'B',
    summary: '$V_{\\text{sub}}/V = SG_{\\text{wood}}/SG_{\\text{sea}} = 0.65 / 1.03 = 63.1\\%$.',
  },
  {
    id: 'tb-flh-3',
    number: 44,
    topicId: 'fl-hydro',
    subject: 'HPGE',
    category: 'Fluid Mechanics - Vertical Gate',
    text: 'A vertical rectangular gate $2\\text{ m}$ wide by $3\\text{ m}$ high has its top edge flush with the water surface. Find the total hydrostatic force acting on one face.',
    opts: ['$58.86\\text{ kN}$', '$88.29\\text{ kN}$', '$117.72\\text{ kN}$', '$176.58\\text{ kN}$'],
    ans: 'B',
    summary: '$F = \\gamma \\bar{h} A = 9.81(1.5)(2 \\times 3) = 88.29\\text{ kN}$.',
  },
  {
    id: 'tb-flh-4',
    number: 45,
    topicId: 'fl-hydro',
    subject: 'HPGE',
    category: 'Fluid Mechanics - Center of Pressure',
    text: 'In the vertical rectangular gate above ($3\\text{ m}$ high, top edge at the free water surface), how far below the water surface does the resultant hydrostatic force act?',
    opts: ['$1.5\\text{ m}$', '$1.8\\text{ m}$', '$2.0\\text{ m}$', '$2.25\\text{ m}$'],
    ans: 'C',
    summary: 'For a rectangular gate with top at the water surface, pressure distribution is triangular so $y_p = \\frac{2}{3}H = \\frac{2}{3}(3) = 2.0\\text{ m}$.',
  },
  // fl-flow
  {
    id: 'tb-flf-1',
    number: 46,
    topicId: 'fl-flow',
    subject: 'HPGE',
    category: 'Fluid Mechanics - Continuity',
    text: 'Water flows through a $200\\text{ mm}$ diameter pipe at $1.5\\text{ m/s}$ and enters a $100\\text{ mm}$ diameter reducer. Find the velocity in the $100\\text{ mm}$ pipe.',
    opts: ['$3.0\\text{ m/s}$', '$4.5\\text{ m/s}$', '$6.0\\text{ m/s}$', '$9.0\\text{ m/s}$'],
    ans: 'C',
    summary: '$v_2 = v_1(D_1/D_2)^2 = 1.5(200/100)^2 = 6.0\\text{ m/s}$.',
  },
  {
    id: 'tb-flf-2',
    number: 47,
    topicId: 'fl-flow',
    subject: 'HPGE',
    category: 'Fluid Mechanics - Open Channel',
    text: 'What is the hydraulic radius of a rectangular open channel $4\\text{ m}$ wide carrying water at a depth of $2\\text{ m}$?',
    opts: ['$0.5\\text{ m}$', '$1.0\\text{ m}$', '$1.5\\text{ m}$', '$2.0\\text{ m}$'],
    ans: 'B',
    summary: '$A = 4 \\times 2 = 8\\text{ m}^2$, $P = 4 + 2(2) = 8\\text{ m}$, so $R = A/P = 1.0\\text{ m}$.',
  },
  {
    id: 'tb-flf-3',
    number: 48,
    topicId: 'fl-flow',
    subject: 'HPGE',
    category: 'Fluid Mechanics - Rectangular Weir',
    text: 'Using the Francis formula $Q = 1.84 L H^{3/2}$, find the discharge over a suppressed rectangular weir $2.5\\text{ m}$ long under a head of $0.40\\text{ m}$.',
    opts: ['$0.862\\text{ m}^3/\\text{s}$', '$1.164\\text{ m}^3/\\text{s}$', '$1.472\\text{ m}^3/\\text{s}$', '$1.840\\text{ m}^3/\\text{s}$'],
    ans: 'B',
    summary: '$Q = 1.84(2.5)(0.40)^{1.5} = 4.6(0.25298) = 1.164\\text{ m}^3/\\text{s}$.',
  },
  {
    id: 'tb-flf-4',
    number: 49,
    topicId: 'fl-flow',
    subject: 'HPGE',
    category: 'Fluid Mechanics - Torricelli Orifice',
    text: 'What is the theoretical velocity of water discharging from a small orifice located $5.0\\text{ m}$ below the free surface of an open tank?',
    opts: ['$7.00\\text{ m/s}$', '$9.90\\text{ m/s}$', '$11.42\\text{ m/s}$', '$14.01\\text{ m/s}$'],
    ans: 'B',
    summary: '$v = \\sqrt{2gh} = \\sqrt{2(9.81)(5.0)} = 9.90\\text{ m/s}$.',
  },
];

export const TOPIC_QUESTIONS: TopicQuestion[] = RAW_ITEMS.map(makeTopicQuestion);

export function topicDefById(id: string): TopicDef | undefined {
  return TOPICS.find((t) => t.id === id);
}

export function topicCount(topicId: string): number {
  return TOPIC_QUESTIONS.filter((q) => q.topicId === topicId).length;
}

export interface PlannedTopicRow {
  topicId: string;
  name: string;
  quota: TopicQuota;
  available: number;
  draw: number;
  overridden: boolean;
}

export function planTopicDrill(
  topicIds: string[],
  defaultQuota: TopicQuota,
  overrides: Record<string, TopicQuota>
): { rows: PlannedTopicRow[]; draw: number; available: number } {
  const rows: PlannedTopicRow[] = topicIds.map((topicId) => {
    const def = topicDefById(topicId);
    const available = topicCount(topicId);
    const overridden = Object.prototype.hasOwnProperty.call(overrides, topicId);
    const quota = overridden ? overrides[topicId] : defaultQuota;
    const draw = quota === 'all' ? available : Math.min(available, Math.max(1, quota));
    return {
      topicId,
      name: def?.name ?? topicId,
      quota,
      available,
      draw,
      overridden,
    };
  });

  return {
    rows,
    draw: rows.reduce((sum, r) => sum + r.draw, 0),
    available: rows.reduce((sum, r) => sum + r.available, 0),
  };
}

export function pickTopicQuestions(
  quotas: Record<string, TopicQuota>,
  rng: () => number = Math.random,
  weightFn?: (q: TopicQuestion) => number
): TopicQuestion[] {
  const picked: TopicQuestion[] = [];

  for (const [topicId, quota] of Object.entries(quotas)) {
    const pool = TOPIC_QUESTIONS.filter((q) => q.topicId === topicId);
    if (pool.length === 0) continue;

    const target = quota === 'all' ? pool.length : Math.min(pool.length, Math.max(1, quota));
    if (!weightFn) {
      const copy = [...pool];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      picked.push(...copy.slice(0, target));
    } else {
      const remaining = [...pool];
      for (let k = 0; k < target && remaining.length > 0; k++) {
        const weights = remaining.map((q) => Math.max(0.1, weightFn(q)));
        const total = weights.reduce((a, b) => a + b, 0);
        let r = rng() * total;
        let idx = remaining.length - 1;
        for (let i = 0; i < remaining.length; i++) {
          r -= weights[i];
          if (r <= 0) {
            idx = i;
            break;
          }
        }
        picked.push(remaining.splice(idx, 1)[0]);
      }
    }
  }

  return picked.map((q, idx) => ({ ...q, number: idx + 1 }));
}
