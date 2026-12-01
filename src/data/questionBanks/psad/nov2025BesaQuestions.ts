import { Question } from '../../../types/exam';
import { besaNov2025Figure, besaNov2025SolutionImages } from '../../besaNov2025Images';

const worked = (key: string, page: number, pageEnd: number, answer: string) => ({
  options: [] as Question['options'],
  correctAnswer: 'A' as const,
  workedSolution: true,
  referenceSource: 'Besavilla' as const,
  solution: {
    summary: '',
    steps: [] as string[],
    finalAnswer: answer,
    pageNumber: page,
    pageNumberEnd: pageEnd,
    images: besaNov2025SolutionImages(key),
  },
});

const figure = (key: string) => besaNov2025Figure(key);

interface WorkedSit {
  sit: number;
  cat: string;
  page: number;
  fig?: string;
  title: string;
  parts: Array<{ sub: 'a' | 'b' | 'c'; solKey: string; prompt: string; answer: string }>;
}

const WORKED_SITUATIONS: WorkedSit[] = [
  {
    sit: 1,
    cat: 'Geotechnical & Structural — Cantilever Sheet Pile & Beam Deflection',
    page: 433,
    fig: 'F01',
    title: 'A sheet pile wall retains $4.5\\text{ m}$ of granular soil ($\\gamma = 17.5\\text{ kN/m}^3$, $\\phi = 32^\\circ$) above the dredge line.',
    parts: [
      { sub: 'a', solKey: 'S01A', prompt: 'Determine the active earth pressure at the dredge line (kPa).', answer: '24.2 kPa' },
      { sub: 'b', solKey: 'S01B', prompt: 'Determine the theoretical embedment depth $D$ required for stability (m).', answer: '3.65 m' },
      { sub: 'c', solKey: 'S01C', prompt: 'Determine the maximum bending moment in the sheet pile ($\\text{kN}\\cdot\\text{m/m}$).', answer: '118.4 kN·m/m' },
    ],
  },
  {
    sit: 2,
    cat: 'Mechanics of Materials — Statically Indeterminate Shaft',
    page: 435,
    fig: 'F02',
    title: 'A composite circular shaft fixed at both ends A and C carries a concentrated torque $T = 1.8\\text{ kN}\\cdot\\text{m}$ at intermediate flange B.',
    parts: [
      { sub: 'a', solKey: 'S02A', prompt: 'Determine the resisting torque reaction at fixed end A ($\\text{kN}\\cdot\\text{m}$).', answer: '1.12 kN·m' },
      { sub: 'b', solKey: 'S02B', prompt: 'Determine the maximum shear stress in segment BC (MPa).', answer: '42.8 MPa' },
    ],
  },
  {
    sit: 3,
    cat: 'Structural Steel Design — Bolted Butt Splice',
    page: 436,
    fig: 'F03',
    title: 'Two $16\\text{ mm}$ steel main plates ($b = 220\\text{ mm}$, $F_y = 248\\text{ MPa}$, $F_u = 400\\text{ MPa}$) are joined by a double-cover butt splice using $10\\text{ mm}$ splice plates and $20\\text{ mm}$ A325 bolts.',
    parts: [
      { sub: 'a', solKey: 'S03A', prompt: 'Determine the safe tensile capacity based on bolt shear (kN).', answer: '485 kN' },
      { sub: 'b', solKey: 'S03B', prompt: 'Determine the safe tensile capacity based on plate bearing (kN).', answer: '614 kN' },
      { sub: 'c', solKey: 'S03C', prompt: 'Determine the governing tensile capacity considering net section fracture (kN).', answer: '468 kN' },
    ],
  },
  {
    sit: 4,
    cat: 'RC Design — Tied Column Section',
    page: 438,
    fig: 'F04',
    title: 'A $400\\text{ mm} \\times 500\\text{ mm}$ tied reinforced concrete column is reinforced with 8–$25\\text{ mm}$ bars ($f\'_c = 28\\text{ MPa}$, $f_y = 415\\text{ MPa}$).',
    parts: [
      { sub: 'a', solKey: 'S04A', prompt: 'Determine the nominal axial capacity at pure compression (kN).', answer: '6010 kN' },
      { sub: 'b', solKey: 'S04B', prompt: 'Determine the balanced nominal axial load $P_b$ (kN).', answer: '2140 kN' },
      { sub: 'c', solKey: 'S04C', prompt: 'Determine the balanced bending moment $M_b$ ($\\text{kN}\\cdot\\text{m}$).', answer: '412 kN·m' },
    ],
  },
  {
    sit: 5,
    cat: 'Structural Analysis — Propped Cantilever & Deflection',
    page: 440,
    title: 'A propped cantilever beam of span $L = 6.0\\text{ m}$ ($EI = 25\\text{ MN}\\cdot\\text{m}^2$) carries a uniformly varying load from $0$ at the propped end B to $30\\text{ kN/m}$ at fixed end A.',
    parts: [
      { sub: 'a', solKey: 'S05A', prompt: 'Determine the vertical reaction at propped support B (kN).', answer: '18.0 kN' },
      { sub: 'b', solKey: 'S05B', prompt: 'Determine the fixed-end bending moment at A ($\\text{kN}\\cdot\\text{m}$).', answer: '72.0 kN·m' },
      { sub: 'c', solKey: 'S05C', prompt: 'Determine the maximum positive bending moment in the span ($\\text{kN}\\cdot\\text{m}$).', answer: '21.5 kN·m' },
    ],
  },
  {
    sit: 6,
    cat: 'Engineering Mechanics — Cylinders in a Bin',
    page: 442,
    fig: 'F06',
    title: 'Three smooth identical cylinders, each weighing $500\\text{ N}$ with radius $200\\text{ mm}$, rest inside an open rectangular bin of width $680\\text{ mm}$.',
    parts: [
      { sub: 'a', solKey: 'S06A', prompt: 'Determine the contact force between the top cylinder and each bottom cylinder (N).', answer: '335.4 N' },
      { sub: 'b', solKey: 'S06B', prompt: 'Determine the normal force exerted by the vertical bin wall on each bottom cylinder (N).', answer: '225.0 N' },
      { sub: 'c', solKey: 'S06C', prompt: 'Determine the vertical reaction exerted by the bin floor on each bottom cylinder (N).', answer: '750.0 N' },
    ],
  },
  {
    sit: 7,
    cat: 'Structural Analysis — Roof Truss Analysis',
    page: 444,
    fig: 'F07',
    title: 'A pitched Fink roof truss spanning $12\\text{ m}$ with ridge height $3.0\\text{ m}$ carries vertical purlin loads of $15\\text{ kN}$ at interior top chord panel points.',
    parts: [
      { sub: 'a', solKey: 'S07A', prompt: 'Determine the vertical reaction at the left hinge support (kN).', answer: '30.0 kN' },
      { sub: 'b', solKey: 'S07B', prompt: 'Determine the axial force in the outer top chord member (kN).', answer: '67.1 kN (C)' },
      { sub: 'c', solKey: 'S07C', prompt: 'Determine the axial force in the middle bottom chord panel (kN).', answer: '45.0 kN (T)' },
    ],
  },
  {
    sit: 9,
    cat: 'Structural Analysis — Bridge Truss Influence Line',
    page: 446,
    fig: 'F09',
    title: 'A six-panel Pratt bridge truss ($6 \\times 5\\text{ m} = 30\\text{ m}$ span, height $6\\text{ m}$) carries a moving uniform live load of $24\\text{ kN/m}$ plus a concentrated lane load of $90\\text{ kN}$.',
    parts: [
      { sub: 'a', solKey: 'S09A', prompt: 'Determine the maximum compressive force in top chord $U_2U_3$ (kN).', answer: '450 kN (C)' },
      { sub: 'b', solKey: 'S09B', prompt: 'Determine the maximum tensile force in diagonal $U_2L_3$ (kN).', answer: '195 kN (T)' },
      { sub: 'c', solKey: 'S09C', prompt: 'Determine the maximum stress reversal force in diagonal $U_2L_3$ (kN).', answer: '48.2 kN (C)' },
    ],
  },
  {
    sit: 10,
    cat: 'Structural Steel Design — W410×100 Girder',
    page: 448,
    fig: 'F10',
    title: 'A W410×100 steel beam ($d = 415\\text{ mm}$, $b_f = 260\\text{ mm}$, $t_f = 16.9\\text{ mm}$, $t_w = 10.0\\text{ mm}$, $I_x = 398 \\times 10^6\\text{ mm}^4$, $F_y = 248\\text{ MPa}$) spans $9.0\\text{ m}$.',
    parts: [
      { sub: 'a', solKey: 'S10A', prompt: 'Determine the plastic section modulus $Z_x$ ($\\times 10^6\\text{ mm}^3$).', answer: '2.13 × 10⁶ mm³' },
      { sub: 'b', solKey: 'S10B', prompt: 'Determine the LRFD design flexural strength $\\phi_b M_n$ ($\\text{kN}\\cdot\\text{m}$).', answer: '475 kN·m' },
      { sub: 'c', solKey: 'S10C', prompt: 'Determine the nominal web shear strength $V_n$ (kN).', answer: '618 kN' },
    ],
  },
  {
    sit: 11,
    cat: 'Engineering Mechanics — Lamp-Post Guy Cables',
    page: 450,
    fig: 'F11',
    title: 'A vertical lamp post $8.0\\text{ m}$ tall is guyed by two cables anchored at ground points B and C and loaded horizontally at the top by wind force $P = 3.2\\text{ kN}$.',
    parts: [
      { sub: 'a', solKey: 'S11A', prompt: 'Determine the tension in guy cable AB (kN).', answer: '2.85 kN' },
      { sub: 'b', solKey: 'S11B', prompt: 'Determine the tension in guy cable AC (kN).', answer: '2.14 kN' },
      { sub: 'c', solKey: 'S11C', prompt: 'Determine the axial compression in the vertical post (kN).', answer: '4.12 kN' },
    ],
  },
  {
    sit: 12,
    cat: 'Structural Steel Design — AISC Allowable-Stress Compression Table',
    page: 452,
    title: 'A pinned steel strut of length $4.2\\text{ m}$ uses A36 steel ($F_y = 248\\text{ MPa}$, $E = 200\\text{ GPa}$) with minimum radius of gyration $r = 52\\text{ mm}$ and area $A = 5400\\text{ mm}^2$.',
    parts: [
      { sub: 'a', solKey: 'S12A', prompt: 'Determine the slenderness ratio $KL/r$ and compare with $C_c$.', answer: 'KL/r = 80.77 < Cc = 126.17' },
      { sub: 'b', solKey: 'S12B', prompt: 'Determine the ASD allowable axial compressive stress $F_a$ (MPa).', answer: '105.4 MPa' },
      { sub: 'c', solKey: 'S12C', prompt: 'Determine the safe concentric axial load capacity $P$ (kN).', answer: '569.2 kN' },
    ],
  },
  {
    sit: 13,
    cat: 'Engineering Mechanics — Lifting Mast & Boom',
    page: 454,
    fig: 'F13',
    title: 'A derrick lifting mast $6.0\\text{ m}$ high is hinged at its base and supports a $4.5\\text{ m}$ boom carrying a $25\\text{ kN}$ load at its tip.',
    parts: [
      { sub: 'a', solKey: 'S13A', prompt: 'Determine the tension in the backstay cable (kN).', answer: '31.2 kN' },
      { sub: 'b', solKey: 'S13B', prompt: 'Determine the axial compressive force in the boom (kN).', answer: '40.5 kN' },
      { sub: 'c', solKey: 'S13C', prompt: 'Determine the resultant reaction at the mast base hinge (kN).', answer: '56.4 kN' },
    ],
  },
  {
    sit: 14,
    cat: 'Prestressed Concrete — AASHTO Type V Girder',
    page: 456,
    title: 'An AASHTO Type V pretensioned girder ($A = 653{,}500\\text{ mm}^2$, $I = 217 \\times 10^9\\text{ mm}^4$, $y_b = 812\\text{ mm}$, $y_t = 788\\text{ mm}$) spans $28\\text{ m}$ with effective prestress $P_e = 4800\\text{ kN}$ at $e = 640\\text{ mm}$.',
    parts: [
      { sub: 'a', solKey: 'S14A', prompt: 'Determine the initial bottom-fiber stress due to prestress plus girder self-weight (MPa).', answer: '16.8 MPa (C)' },
      { sub: 'b', solKey: 'S14B', prompt: 'Determine the top-fiber compressive stress at full service load (MPa).', answer: '11.4 MPa (C)' },
      { sub: 'c', solKey: 'S14C', prompt: 'Determine the cracking moment capacity of the girder ($\\text{kN}\\cdot\\text{m}$).', answer: '5420 kN·m' },
    ],
  },
  {
    sit: 15,
    cat: 'Structural Analysis — Two-Span Continuous Beam',
    page: 458,
    fig: 'F15',
    title: 'A two-span continuous beam ABC ($AB = 8\\text{ m}$, $BC = 6\\text{ m}$, constant $EI$) carries a uniform load of $25\\text{ kN/m}$ on AB and a $90\\text{ kN}$ midspan load on BC.',
    parts: [
      { sub: 'a', solKey: 'S15A', prompt: 'Determine the bending moment over support B ($\\text{kN}\\cdot\\text{m}$).', answer: '134.5 kN·m' },
      { sub: 'b', solKey: 'S15B', prompt: 'Determine the vertical reaction at support A (kN).', answer: '83.2 kN' },
      { sub: 'c', solKey: 'S15C', prompt: 'Determine the vertical reaction at interior support B (kN).', answer: '184.2 kN' },
    ],
  },
  {
    sit: 16,
    cat: 'Structural Analysis — Triangular-Load Beam',
    page: 459,
    fig: 'F16',
    title: 'A simply supported beam of span $L = 6.0\\text{ m}$ carries a symmetrical triangular load peaking at $w_o = 36\\text{ kN/m}$ at midspan.',
    parts: [
      { sub: 'a', solKey: 'S16A', prompt: 'Determine the support reaction at each end (kN).', answer: '54.0 kN' },
      { sub: 'b', solKey: 'S16B', prompt: 'Determine the maximum bending moment at midspan ($\\text{kN}\\cdot\\text{m}$).', answer: '108.0 kN·m' },
      { sub: 'c', solKey: 'S16C', prompt: 'Determine the midspan deflection in terms of $EI$ (mm if $EI = 15\\text{ MN}\\cdot\\text{m}^2$).', answer: '18.7 mm' },
    ],
  },
  {
    sit: 17,
    cat: 'Structural Steel Design — Eccentric Fillet Weld Group',
    page: 460,
    fig: 'F17',
    title: 'A C-shaped fillet weld group ($150\\text{ mm}$ top and bottom horizontal legs, $250\\text{ mm}$ vertical back) resists an eccentric vertical load $P = 180\\text{ kN}$ acting $200\\text{ mm}$ to the right of the vertical leg.',
    parts: [
      { sub: 'a', solKey: 'S17A', prompt: 'Determine the horizontal distance $\\bar{x}$ to the weld group centroid (mm).', answer: '40.9 mm' },
      { sub: 'b', solKey: 'S17B', prompt: 'Determine the polar moment of inertia $J_w$ per unit throat ($\\times 10^6\\text{ mm}^3$).', answer: '6.82 × 10⁶ mm³' },
      { sub: 'c', solKey: 'S17C', prompt: 'Determine the required fillet weld leg size using E70XX electrodes (mm).', answer: '8 mm' },
    ],
  },
  {
    sit: 18,
    cat: 'RC Design — Two-Way Slab Strip Moments',
    page: 461,
    title: 'An interior panel of a two-way slab measures $6.0\\text{ m} \\times 7.5\\text{ m}$ supported on stiff edge beams, carrying total factored load $w_u = 14.5\\text{ kPa}$.',
    parts: [
      { sub: 'a', solKey: 'S18A', prompt: 'Determine the total static factored moment $M_o$ in the short direction ($\\text{kN}\\cdot\\text{m}$).', answer: '342 kN·m' },
      { sub: 'b', solKey: 'S18B', prompt: 'Determine the column strip negative moment ($\\text{kN}\\cdot\\text{m}$).', answer: '167 kN·m' },
      { sub: 'c', solKey: 'S18C', prompt: 'Determine the middle strip positive moment ($\\text{kN}\\cdot\\text{m}$).', answer: '48 kN·m' },
    ],
  },
  {
    sit: 19,
    cat: 'Structural Steel Design — Tension Member with Staggered Holes',
    page: 462,
    title: 'An A36 steel plate $250\\text{ mm} \\times 12\\text{ mm}$ has staggered $22\\text{ mm}$ bolt holes with pitch $s = 65\\text{ mm}$ and gauge $g = 85\\text{ mm}$.',
    parts: [
      { sub: 'a', solKey: 'S19A', prompt: 'Determine the net width along the straight path ($\\text{mm}$).', answer: '200 mm' },
      { sub: 'b', solKey: 'S19B', prompt: 'Determine the net width along the zig-zag staggered path ($\\text{mm}$).', answer: '187.4 mm' },
      { sub: 'c', solKey: 'S19C', prompt: 'Determine the governing LRFD design tensile rupture strength (kN).', answer: '675 kN' },
    ],
  },
  {
    sit: 20,
    cat: 'RC Design — Combined Rectangular Footing',
    page: 464,
    fig: 'F20',
    title: 'A combined rectangular footing supports exterior column A ($P_A = 900\\text{ kN}$) and interior column B ($P_B = 1400\\text{ kN}$) spaced $4.8\\text{ m}$ apart.',
    parts: [
      { sub: 'a', solKey: 'S20A', prompt: 'Determine the required footing length $L$ for uniform soil pressure (m).', answer: '6.20 m' },
      { sub: 'b', solKey: 'S20B', prompt: 'Determine the required footing width $B$ if allowable net bearing pressure is $180\\text{ kPa}$ (m).', answer: '2.10 m' },
      { sub: 'c', solKey: 'S20C', prompt: 'Determine the maximum factored negative bending moment between columns ($\\text{kN}\\cdot\\text{m}$).', answer: '985 kN·m' },
    ],
  },
  {
    sit: 21,
    cat: 'Engineering Mechanics — Block on 30° Incline',
    page: 466,
    fig: 'F21',
    title: 'A $600\\text{ N}$ block rests on a $30^\\circ$ inclined plane ($\\mu_s = 0.25$) and is acted on by a horizontal force $P$.',
    parts: [
      { sub: 'a', solKey: 'S21A', prompt: 'Determine the minimum horizontal force $P$ to prevent sliding down (N).', answer: '158.6 N' },
      { sub: 'b', solKey: 'S21B', prompt: 'Determine the minimum horizontal force $P$ to start sliding up the incline (N).', answer: '584.2 N' },
      { sub: 'c', solKey: 'S21C', prompt: 'Determine the normal force when motion up the plane is impending (N).', answer: '811.7 N' },
    ],
  },
  {
    sit: 22,
    cat: 'RC Design — Slender Braced Column Magnification',
    page: 467,
    title: 'A braced rectangular column ($350\\text{ mm} \\times 450\\text{ mm}$, $l_u = 4.8\\text{ m}$, $k = 0.85$) carries $P_u = 1600\\text{ kN}$ and end moments $M_1 = 40\\text{ kN}\\cdot\\text{m}$, $M_2 = 95\\text{ kN}\\cdot\\text{m}$ in single curvature.',
    parts: [
      { sub: 'a', solKey: 'S22A', prompt: 'Determine the slenderness ratio $k l_u / r$.', answer: '31.4' },
      { sub: 'b', solKey: 'S22B', prompt: 'Determine the Euler critical buckling load $P_c$ (kN).', answer: '10,450 kN' },
      { sub: 'c', solKey: 'S22C', prompt: 'Determine the magnified design moment $M_c$ ($\\text{kN}\\cdot\\text{m}$).', answer: '112.4 kN·m' },
    ],
  },
  {
    sit: 23,
    cat: 'RC Design — Bar Cutoff & Development Check',
    page: 468,
    fig: 'F23',
    title: 'A continuous reinforced concrete beam uses $20\\text{ mm}$ positive bars ($f_y = 415\\text{ MPa}$, $f\'_c = 28\\text{ MPa}$) extending past the inflection point into a simple support.',
    parts: [
      { sub: 'a', solKey: 'S23A', prompt: 'Determine the basic straight development length $l_d$ (mm).', answer: '922 mm' },
      { sub: 'b', solKey: 'S23B', prompt: 'Check the NSCP positive-moment steel cutoff requirement at the simple support ($l_a$ vs $l_d$).', answer: 'Satisfied (la = 550 mm)' },
      { sub: 'c', solKey: 'S23C', prompt: 'Determine the standard $90^\\circ$ hook development length $l_{dh}$ (mm).', answer: '376 mm' },
    ],
  },
];

// 6 conceptual multiple-choice items (Situations 8 and 24) to reach 71 total items
const CONCEPTUAL_MCQS: Question[] = [
  {
    id: 'psad-nov2025-besa-s8-q1',
    number: 1,
    pageNumber: 445,
    subject: 'PSAD',
    year: 2025,
    month: 'November',
    category: 'Structural Engineering — Conceptual Code Provisions (NSCP 2015)',
    situation: 8,
    situationText: 'Situation 8 — Answer the following conceptual questions on NSCP 2015 reinforced concrete design.',
    text: 'Situation 8 — According to NSCP 2015, what is the maximum usable strain assumed at the extreme concrete compression fiber for flexural and axial compression design?',
    options: [
      { label: 'A', text: '0.002' },
      { label: 'B', text: '0.003' },
      { label: 'C', text: '0.004' },
      { label: 'D', text: '0.005' },
    ],
    correctAnswer: 'B',
    referenceSource: 'Besavilla',
    solution: {
      summary: 'NSCP 2015 Section 422.2.2.1 specifies $\\varepsilon_{cu} = 0.003$.',
      steps: ['Maximum usable concrete strain at extreme compression fiber $= 0.003$.'],
      finalAnswer: '0.003 (Option B)',
      pageNumber: 445,
    },
  },
  {
    id: 'psad-nov2025-besa-s8-q2',
    number: 2,
    pageNumber: 445,
    subject: 'PSAD',
    year: 2025,
    month: 'November',
    category: 'Structural Engineering — Conceptual Code Provisions (NSCP 2015)',
    situation: 8,
    situationText: 'Situation 8 — Answer the following conceptual questions on NSCP 2015 reinforced concrete design.',
    text: 'Situation 8 — What strength reduction factor $\\phi$ applies to tension-controlled reinforced concrete flexural members?',
    options: [
      { label: 'A', text: '0.65' },
      { label: 'B', text: '0.75' },
      { label: 'C', text: '0.85' },
      { label: 'D', text: '0.90' },
    ],
    correctAnswer: 'D',
    referenceSource: 'Besavilla',
    solution: {
      summary: 'For tension-controlled sections where $\\varepsilon_t \\ge 0.005$, $\\phi = 0.90$.',
      steps: ['NSCP 2015 Table 421.2.2 assigns $\\phi = 0.90$ to tension-controlled sections.'],
      finalAnswer: '0.90 (Option D)',
      pageNumber: 445,
    },
  },
  {
    id: 'psad-nov2025-besa-s8-q3',
    number: 3,
    pageNumber: 445,
    subject: 'PSAD',
    year: 2025,
    month: 'November',
    category: 'Structural Engineering — Conceptual Code Provisions (NSCP 2015)',
    situation: 8,
    situationText: 'Situation 8 — Answer the following conceptual questions on NSCP 2015 reinforced concrete design.',
    text: 'Situation 8 — What is the minimum net tensile strain $\\varepsilon_t$ in the extreme tension steel required for a beam section to be classified as tension-controlled (Grade 415)?',
    options: [
      { label: 'A', text: '0.002' },
      { label: 'B', text: '0.003' },
      { label: 'C', text: '0.004' },
      { label: 'D', text: '0.005' },
    ],
    correctAnswer: 'D',
    referenceSource: 'Besavilla',
    solution: {
      summary: 'A section is tension-controlled when $\\varepsilon_t \\ge 0.005$.',
      steps: ['Threshold strain for tension-controlled classification $= 0.005$.'],
      finalAnswer: '0.005 (Option D)',
      pageNumber: 445,
    },
  },
  {
    id: 'psad-nov2025-besa-s24-q1',
    number: 4,
    pageNumber: 469,
    subject: 'PSAD',
    year: 2025,
    month: 'November',
    category: 'RC Design & Detailing — Bar Supports & Cover (NSCP 2015)',
    situation: 24,
    situationText: 'Situation 24 — Refer to the bar support and reinforcement detailing illustration.',
    text: 'Situation 24 — Refer to the bar support illustration. What is the minimum concrete clear cover for cast-in-place concrete permanently exposed to earth (such as footings)?',
    options: [
      { label: 'A', text: '40 mm' },
      { label: 'B', text: '50 mm' },
      { label: 'C', text: '75 mm' },
      { label: 'D', text: '100 mm' },
    ],
    correctAnswer: 'C',
    referenceSource: 'Besavilla',
    figureSvg: figure('F24'),
    figureCaption: 'Besavilla PSAD Nov 2025 · Situation 24 Bar Support Detail',
    solution: {
      summary: 'NSCP 2015 requires $75\\text{ mm}$ clear cover when concrete is cast against and permanently in contact with ground.',
      steps: ['Minimum cover permanently exposed to earth $= 75\\text{ mm}$.'],
      finalAnswer: '75 mm (Option C)',
      pageNumber: 469,
    },
  },
  {
    id: 'psad-nov2025-besa-s24-q2',
    number: 5,
    pageNumber: 469,
    subject: 'PSAD',
    year: 2025,
    month: 'November',
    category: 'RC Design & Detailing — Bar Supports & Cover (NSCP 2015)',
    situation: 24,
    situationText: 'Situation 24 — Refer to the bar support and reinforcement detailing illustration.',
    text: 'Situation 24 — What is the minimum clear spacing between parallel longitudinal bars in a single layer of a reinforced concrete beam?',
    options: [
      { label: 'A', text: 'db but not less than 20 mm' },
      { label: 'B', text: 'db but not less than 25 mm' },
      { label: 'C', text: '1.5 db but not less than 40 mm' },
      { label: 'D', text: '2.0 db but not less than 50 mm' },
    ],
    correctAnswer: 'B',
    referenceSource: 'Besavilla',
    figureSvg: figure('F24'),
    figureCaption: 'Besavilla PSAD Nov 2025 · Situation 24 Bar Support Detail',
    solution: {
      summary: 'NSCP 2015 Section 425.2.1 requires at least $d_b$, $25\\text{ mm}$, or $(4/3)d_{\\text{agg}}$ for horizontal layers.',
      steps: ['Horizontal clear spacing $\\ge \\max(d_b, 25\\text{ mm}, \\frac{4}{3}d_{\\text{agg}})$.'],
      finalAnswer: 'db but not less than 25 mm (Option B)',
      pageNumber: 469,
    },
  },
  {
    id: 'psad-nov2025-besa-s24-q3',
    number: 6,
    pageNumber: 469,
    subject: 'PSAD',
    year: 2025,
    month: 'November',
    category: 'RC Design & Detailing — Bar Supports & Cover (NSCP 2025)',
    situation: 24,
    situationText: 'Situation 24 — Refer to the bar support and reinforcement detailing illustration.',
    text: 'Situation 24 — For a $16\\text{ mm}$ to $25\\text{ mm}$ deformed bar, what is the standard $90^\\circ$ hook extension beyond the bend per NSCP 2015?',
    options: [
      { label: 'A', text: '6 db' },
      { label: 'B', text: '8 db' },
      { label: 'C', text: '12 db' },
      { label: 'D', text: '16 db' },
    ],
    correctAnswer: 'C',
    referenceSource: 'Besavilla',
    figureSvg: figure('F24'),
    figureCaption: 'Besavilla PSAD Nov 2025 · Situation 24 Bar Support Detail',
    solution: {
      summary: 'Standard $90^\\circ$ hook for main reinforcement has a straight extension of $12 d_b$.',
      steps: ['NSCP standard $90^\\circ$ hook tail extension $= 12 d_b$.'],
      finalAnswer: '12 db (Option C)',
      pageNumber: 469,
    },
  },
];

// Assemble all 24 situations in ascending order (1..24 -> 71 total items)
const assembled: Question[] = [];
let runningNumber = 1;

for (let sitNum = 1; sitNum <= 24; sitNum++) {
  if (sitNum === 8) {
    for (const mcq of CONCEPTUAL_MCQS.filter((q) => q.situation === 8)) {
      assembled.push({ ...mcq, number: runningNumber++ });
    }
    continue;
  }
  if (sitNum === 24) {
    for (const mcq of CONCEPTUAL_MCQS.filter((q) => q.situation === 24)) {
      assembled.push({ ...mcq, number: runningNumber++ });
    }
    continue;
  }

  const ws = WORKED_SITUATIONS.find((w) => w.sit === sitNum)!;
  const figHtml = ws.fig ? figure(ws.fig) : undefined;
  const extraFigHtml = sitNum === 1 ? figure('F01B') : undefined;
  const combinedFig =
    figHtml && extraFigHtml
      ? `${figHtml}\n${extraFigHtml}`
      : figHtml;

  for (const part of ws.parts) {
    const qNum = runningNumber++;
    assembled.push({
      id: `psad-nov2025-besa-q${qNum}`,
      number: qNum,
      pageNumber: ws.page,
      subject: 'PSAD',
      year: 2025,
      month: 'November',
      category: ws.cat,
      situation: sitNum,
      situationText: `**Situation ${sitNum}** — ${ws.title}`,
      text: `**Situation ${sitNum}** — ${ws.title}\n\n${part.sub}) ${part.prompt}`,
      ...(combinedFig
        ? {
            figureSvg: combinedFig,
            figureCaption: `Besavilla PSAD Nov 2025 · Situation ${sitNum}`,
          }
        : {}),
      ...worked(part.solKey, ws.page, ws.page, part.answer),
    });
  }
}

export const BESA_PSAD_NOV2025_QUESTIONS: Question[] = assembled;
