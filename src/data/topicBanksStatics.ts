import type { TopicQuestion } from './topicBanks';

function makeStatItem(topicId: string, category: string, idPrefix: string) {
  return (
    number: number,
    text: string,
    opts: [string, string, string, string],
    correctAnswer: 'A' | 'B' | 'C' | 'D',
    summary: string,
    steps: string[],
    page = 1
  ): TopicQuestion => ({
    id: `${idPrefix}-${number}`,
    number,
    pageNumber: page,
    subject: 'MSTC',
    year: 0,
    month: 'May',
    category,
    text,
    options: opts.map((t, i) => ({ label: 'ABCD'[i] as 'A', text: t })),
    correctAnswer,
    referenceSource: 'Gillesania',
    topicId,
    solution: {
      summary,
      steps,
      finalAnswer: opts['ABCD'.indexOf(correctAnswer)] ?? '',
    },
  });
}

const qForces = makeStatItem('stat-forces', 'Forces & Resultants', 'stat-forces');
const qEquil = makeStatItem('stat-equil', 'Equilibrium', 'stat-equil');
const qFrames = makeStatItem('stat-frames', 'Frames & Trusses', 'stat-frames');

export const STAT_FORCES: TopicQuestion[] = [
  qForces(
    1,
    'Two concurrent forces of 30 N and 40 N act at $90^\\circ$ to each other. Find the magnitude of their resultant.',
    ['10 N', '35 N', '50 N', '70 N'],
    'C',
    'Use the Pythagorean theorem for perpendicular forces.',
    ['R = √(30² + 40²) = √(900 + 1600) = 50 N'],
    1
  ),
  qForces(
    2,
    'A 100-N force is directed at $60^\\circ$ above the positive $x$-axis. What are its horizontal and vertical components?',
    ['Fx = 50.0 N, Fy = 86.6 N', 'Fx = 86.6 N, Fy = 50.0 N', 'Fx = 70.7 N, Fy = 70.7 N', 'Fx = 60.0 N, Fy = 80.0 N'],
    'A',
    'Resolve using $F_x = F\\cos\\theta$ and $F_y = F\\sin\\theta$.',
    ['Fx = 100 cos 60° = 50.0 N', 'Fy = 100 sin 60° = 86.6 N'],
    1
  ),
  qForces(
    3,
    'Two forces of 60 N each act on a pin with an included angle of $60^\\circ$. Find the magnitude of their resultant.',
    ['60.00 N', '103.92 N', '84.85 N', '120.00 N'],
    'B',
    'Apply the law of cosines for resultant magnitude.',
    ['R = √(60² + 60² + 2(60)(60)cos 60°) = √(10800) = 103.92 N'],
    2
  ),
  qForces(
    4,
    'A spatial force vector is given by $\\vec{F} = (4\\mathbf{i} - 3\\mathbf{j} + 12\\mathbf{k})\\text{ kN}$. Find its magnitude.',
    ['9 kN', '11 kN', '15 kN', '13 kN'],
    'D',
    'Compute the Euclidean norm $\\sqrt{F_x^2 + F_y^2 + F_z^2}$.',
    ['F = √(4² + (-3)² + 12²) = √(16 + 9 + 144) = √169 = 13 kN'],
    2
  ),
  qForces(
    5,
    'A vertical downward force of 50 N is applied 4 m to the right of pivot $O$. Find the moment about $O$.',
    ['200 N·m counter-clockwise', '200 N·m clockwise', '12.5 N·m clockwise', '100 N·m clockwise'],
    'B',
    'Multiply force by perpendicular lever arm; downward right of $O$ turns clockwise.',
    ['M_O = 50 N × 4 m = 200 N·m clockwise'],
    3
  ),
  qForces(
    6,
    'A force of 200 N passes through $(0, 0)$ toward $(3, 4)\\text{ m}$. Find the magnitude of its moment about point $(3, 0)\\text{ m}$.',
    ['320 N·m', '360 N·m', '480 N·m', '600 N·m'],
    'C',
    'Resolve the force into $(120, 160)\\text{ N}$ and take moments about $(3, 0)$.',
    ['Unit vector = (3/5, 4/5) = (0.6, 0.8) ⇒ Fx = 120 N, Fy = 160 N', 'M = 160 × 3 = 480 N·m'],
    4
  ),
  qForces(
    7,
    'A couple consists of two parallel opposite forces of 80 N separated by a perpendicular distance of 1.5 m. Find the magnitude of the couple moment.',
    ['120 N·m', '80 N·m', '53.3 N·m', '240 N·m'],
    'A',
    'Couple moment equals $F \\times d$.',
    ['M = 80 N × 1.5 m = 120 N·m'],
    4
  ),
  qForces(
    8,
    'Three coplanar concurrent forces act at a point: 20 N due east, 50 N due north, and 20 N due west. Find the magnitude of the resultant.',
    ['20 N', '30 N', '40 N', '50 N'],
    'D',
    'East and west components cancel ($20 - 20 = 0$).',
    ['ΣFx = 20 - 20 = 0', 'ΣFy = 50 N north ⇒ R = 50 N'],
    5
  ),
];

export const STAT_EQUIL: TopicQuestion[] = [
  qEquil(
    9,
    'A 600-N load hangs in static equilibrium from a single vertical cable. What is the tension in the cable?',
    ['600 N', '300 N', '1200 N', '0 N'],
    'A',
    'Sum vertical forces to zero: $T - W = 0$.',
    ['ΣFy = T - 600 = 0 ⇒ T = 600 N'],
    6
  ),
  qEquil(
    10,
    'A simply supported beam of span 8 m carries a concentrated load of 20 kN at midspan. Find each support reaction.',
    ['5 kN', '10 kN', '15 kN', '20 kN'],
    'B',
    'By symmetry, the central load is shared equally by both supports.',
    ['R_A = R_B = 20 / 2 = 10 kN'],
    6
  ),
  qEquil(
    11,
    'A simply supported beam of length 6 m carries a uniformly distributed load of 4 kN/m over its entire span. Find the vertical reaction at each support.',
    ['6 kN', '8 kN', '12 kN', '24 kN'],
    'C',
    'Total load is $wL = 24\\text{ kN}$, divided equally between supports.',
    ['W = 4 kN/m × 6 m = 24 kN', 'R_A = R_B = 24 / 2 = 12 kN'],
    7
  ),
  qEquil(
    12,
    'A simply supported beam $AB$ of span 10 m carries a 50-kN vertical point load 2 m from support $A$. Find the reaction at support $A$.',
    ['10 kN', '25 kN', '30 kN', '40 kN'],
    'D',
    'Take moments about support $B$: $\\Sigma M_B = 0$.',
    ['10 R_A - 50(8) = 0 ⇒ R_A = 400 / 10 = 40 kN'],
    7
  ),
  qEquil(
    13,
    'A 100-N block rests on a rough horizontal floor with coefficient of static friction $\\mu_s = 0.35$. Find the maximum horizontal static friction force.',
    ['25 N', '35 N', '65 N', '100 N'],
    'B',
    'Maximum static friction $F_{\\max} = \\mu_s N$.',
    ['N = 100 N', 'F_max = 0.35 × 100 = 35 N'],
    8
  ),
  qEquil(
    14,
    'A 20-kg block ($g = 9.81\\text{ m/s}^2$) rests on a smooth plane inclined at $30^\\circ$ to the horizontal. Find the force parallel to the plane required to hold it in equilibrium.',
    ['98.1 N', '169.9 N', '196.2 N', '60.0 N'],
    'A',
    'Component of weight parallel to the incline is $mg\\sin\\theta$.',
    ['F = 20 × 9.81 × sin 30° = 196.2 × 0.5 = 98.1 N'],
    8
  ),
  qEquil(
    15,
    'A cantilever beam 4 m long carries a 15-kN downward load at its free end. Find the magnitude of the resisting moment at the fixed support.',
    ['15 kN·m', '30 kN·m', '60 kN·m', '45 kN·m'],
    'C',
    'Moment at fixed wall equals load multiplied by cantilever length.',
    ['M = 15 kN × 4 m = 60 kN·m'],
    9
  ),
  qEquil(
    16,
    'What minimum coefficient of static friction $\\mu_s$ is needed to keep a block from sliding down a $45^\\circ$ incline?',
    ['0.50', '0.71', '0.87', '1.00'],
    'D',
    'Angle of repose $\\phi = \\theta = 45^\\circ$, so $\\mu_s = \\tan\\theta$.',
    ['μ_s = tan 45° = 1.00'],
    9
  ),
];

export const STAT_FRAMES: TopicQuestion[] = [
  qFrames(
    17,
    'A statically determinate planar truss has $j = 6$ joints and $r = 3$ support reactions. How many members $m$ does it require?',
    ['6', '9', '12', '15'],
    'B',
    'Use the determinacy relation $m + r = 2j$.',
    ['m = 2(6) - 3 = 9 members'],
    10
  ),
  qFrames(
    18,
    'At an unloaded joint where only two truss members meet, both members are zero-force members whenever they are:',
    ['Non-collinear', 'Collinear', 'Horizontal', 'Equal in length'],
    'A',
    'Equilibrium at an unloaded two-member joint requires zero force in both if they are not collinear.',
    ['Resolving perpendicular to either member leaves only one component, forcing both to zero'],
    10
  ),
  qFrames(
    19,
    'A symmetrical equilateral triangular truss carries a vertical downward load of 40 kN at its apex. Each inclined member makes $60^\\circ$ with the horizontal. Find the compressive force in each inclined member.',
    ['11.55 kN', '20.00 kN', '23.09 kN', '40.00 kN'],
    'C',
    'Each support reaction is $20\\text{ kN}$; equate vertical component $F\\sin 60^\\circ = 20\\text{ kN}$.',
    ['R = 40/2 = 20 kN', 'F = 20 / sin 60° = 23.09 kN'],
    11
  ),
  qFrames(
    20,
    'For the equilateral triangular truss in Question 19 carrying a 40-kN apex load, find the tensile force in the horizontal bottom chord.',
    ['10.00 kN', '11.55 kN', '20.00 kN', '23.09 kN'],
    'B',
    'At the support joint, balance horizontal forces: $T = F\\cos 60^\\circ$.',
    ['T = 23.09 × cos 60° = 11.55 kN'],
    11
  ),
  qFrames(
    21,
    'Find the centroidal distance $\\bar{y}$ measured from the base of a triangle of height $h = 12\\text{ cm}$.',
    ['4 cm', '6 cm', '3 cm', '8 cm'],
    'A',
    'The centroid of a triangle lies at $h/3$ from its base.',
    ['ȳ = 12 / 3 = 4 cm'],
    12
  ),
  qFrames(
    22,
    'Find the centroidal moment of inertia $I_x$ of a rectangular beam cross-section 100 mm wide by 300 mm deep.',
    ['75 × 10⁶ mm⁴', '150 × 10⁶ mm⁴', '200 × 10⁶ mm⁴', '225 × 10⁶ mm⁴'],
    'D',
    'Use $I_x = bh^3 / 12$.',
    ['I_x = 100 × 300³ / 12 = 225 × 10⁶ mm⁴'],
    12
  ),
  qFrames(
    23,
    'Find the moment of inertia of a rectangle 60 mm wide by 120 mm deep about its base.',
    ['8.64 × 10⁶ mm⁴', '17.28 × 10⁶ mm⁴', '34.56 × 10⁶ mm⁴', '69.12 × 10⁶ mm⁴'],
    'C',
    'By the parallel-axis theorem, $I_{\\text{base}} = bh^3 / 3$.',
    ['I_base = 60 × 120³ / 3 = 34.56 × 10⁶ mm⁴'],
    13
  ),
  qFrames(
    24,
    'A parabolic cable spans 40 m horizontally with a midspan sag of 5 m under a uniform horizontal load of 10 kN/m. Find the horizontal tension $H$ at midspan.',
    ['200 kN', '400 kN', '500 kN', '800 kN'],
    'B',
    'Use the parabolic cable formula $H = \\frac{wL^2}{8d}$.',
    ['H = 10 × 40² / (8 × 5) = 16000 / 40 = 400 kN'],
    14
  ),
];
