import { Question } from '../../../types/exam';
import {
  psadNov2025SolutionImages,
  psadNov2025SolutionPage,
  psadNov2025SolutionPageEnd,
} from '../../psadNov2025SolutionImages';

const solved = (
  item: number,
  correct: 'A' | 'B' | 'C' | 'D',
  answer: string,
) => ({
  correctAnswer: correct,
  referenceSource: 'Gillesania' as const,
  solution: {
    summary: '',
    steps: [] as string[],
    finalAnswer: answer,
    pageNumber: psadNov2025SolutionPage(item),
    pageNumberEnd: psadNov2025SolutionPageEnd(item),
    images: psadNov2025SolutionImages(item),
  },
});

interface SitSpec {
  cat: string;
  title: string;
  parts: [
    [string, [string, string, string, string], 'A' | 'B' | 'C' | 'D', string],
    [string, [string, string, string, string], 'A' | 'B' | 'C' | 'D', string],
    [string, [string, string, string, string], 'A' | 'B' | 'C' | 'D', string],
  ];
}

const SITUATIONS: SitSpec[] = [
  // Sit 1 (1-3)
  {
    cat: 'Engineering Mechanics — Resultant of Coplanar Forces',
    title: 'A gusset plate is loaded by three concurrent tension members: $T_1 = 40\\text{ kN}$ horizontal right, $T_2 = 50\\text{ kN}$ at $60^\\circ$ above horizontal right, and $T_3 = 30\\text{ kN}$ vertically upward.',
    parts: [
      ['Determine the horizontal component of the resultant force (kN).', ['55.0 kN', '65.0 kN', '75.0 kN', '85.0 kN'], 'B', '65.0 kN (Option B)'],
      ['Determine the vertical component of the resultant force (kN).', ['68.3 kN', '73.3 kN', '78.3 kN', '83.3 kN'], 'B', '73.3 kN (Option B)'],
      ['Determine the magnitude of the resultant force (kN).', ['92.4 kN', '98.0 kN', '104.2 kN', '110.5 kN'], 'B', '98.0 kN (Option B)'],
    ],
  },
  // Sit 2 (4-6)
  {
    cat: 'Engineering Mechanics — Rigid Body Equilibrium',
    title: 'A uniform $6.0\\text{ m}$ boom weighing $4.0\\text{ kN}$ is hinged at A and held at $30^\\circ$ above the horizontal by a horizontal tie cable attached at the top end B, supporting a $12.0\\text{ kN}$ load suspended from B.',
    parts: [
      ['Determine the tension in the horizontal tie cable at B (kN).', ['18.5 kN', '24.2 kN', '27.7 kN', '31.2 kN'], 'B', '24.2 kN (Option B)'],
      ['Determine the horizontal hinge reaction at A (kN).', ['18.5 kN', '24.2 kN', '27.7 kN', '31.2 kN'], 'B', '24.2 kN (Option B)'],
      ['Determine the vertical hinge reaction at A (kN).', ['12.0 kN', '14.0 kN', '16.0 kN', '18.0 kN'], 'C', '16.0 kN (Option C)'],
    ],
  },
  // Sit 3 (7-9)
  {
    cat: 'Mechanics of Materials — Compound Axial Bar',
    title: 'A brass core ($A_b = 1200\\text{ mm}^2$, $E_b = 100\\text{ GPa}$) is bonded inside a steel sleeve ($A_s = 800\\text{ mm}^2$, $E_s = 200\\text{ GPa}$) of length $1.5\\text{ m}$ carrying an axial compressive load $P = 280\\text{ kN}$ through rigid end plates.',
    parts: [
      ['Determine the axial stress in the brass core (MPa).', ['85 MPa', '100 MPa', '115 MPa', '130 MPa'], 'B', '100 MPa (Option B)'],
      ['Determine the axial stress in the steel sleeve (MPa).', ['150 MPa', '180 MPa', '200 MPa', '220 MPa'], 'C', '200 MPa (Option C)'],
      ['Determine the axial shortening of the assembly (mm).', ['1.20 mm', '1.50 mm', '1.75 mm', '2.00 mm'], 'B', '1.50 mm (Option B)'],
    ],
  },
  // Sit 4 (10-12)
  {
    cat: 'Mechanics of Materials — Shear Stress in Beams',
    title: 'A rectangular timber beam $120\\text{ mm}$ wide and $300\\text{ mm}$ deep carries a vertical shear force $V = 54\\text{ kN}$.',
    parts: [
      ['Determine the average shear stress across the cross-section (MPa).', ['1.20 MPa', '1.50 MPa', '1.80 MPa', '2.25 MPa'], 'B', '1.50 MPa (Option B)'],
      ['Determine the maximum horizontal shear stress at the neutral axis (MPa).', ['1.50 MPa', '2.00 MPa', '2.25 MPa', '2.50 MPa'], 'C', '2.25 MPa (Option C)'],
      ['Determine the horizontal shear stress at $75\\text{ mm}$ above the neutral axis (MPa).', ['1.13 MPa', '1.42 MPa', '1.69 MPa', '1.95 MPa'], 'C', '1.69 MPa (Option C)'],
    ],
  },
  // Sit 5 (13-15)
  {
    cat: 'Mechanics of Materials — Torsion of Hollow Shaft',
    title: 'A hollow circular steel shaft ($OD = 100\\text{ mm}$, $ID = 60\\text{ mm}$, $L = 2.5\\text{ m}$, $G = 78\\text{ GPa}$) is subjected to a torque $T = 6.5\\text{ kN}\\cdot\\text{m}$.',
    parts: [
      ['Determine the polar moment of inertia $J$ ($\\times 10^6\\text{ mm}^4$).', ['7.24', '8.55', '9.82', '10.65'], 'B', '8.55 × 10⁶ mm⁴ (Option B)'],
      ['Determine the maximum torsional shear stress on the outer fiber (MPa).', ['32.5 MPa', '38.0 MPa', '42.6 MPa', '48.1 MPa'], 'B', '38.0 MPa (Option B)'],
      ['Determine the minimum torsional shear stress on the inner wall (MPa).', ['19.5 MPa', '22.8 MPa', '25.6 MPa', '28.9 MPa'], 'B', '22.8 MPa (Option B)'],
    ],
  },
  // Sit 6 (16-18)
  {
    cat: 'Structural Analysis — Moving Wheel Loads',
    title: 'A $15\\text{ m}$ simply supported bridge girder carries two moving wheel loads: $P_1 = 80\\text{ kN}$ leading and $P_2 = 120\\text{ kN}$ trailing, spaced $3.0\\text{ m}$ apart.',
    parts: [
      ['Determine the maximum end shear at the left support (kN).', ['162 kN', '176 kN', '184 kN', '192 kN'], 'B', '176 kN (Option B)'],
      ['Determine the distance from the heavier $120\\text{ kN}$ wheel to the resultant of the two loads (m).', ['1.0 m', '1.2 m', '1.5 m', '1.8 m'], 'B', '1.2 m (Option B)'],
      ['Determine the absolute maximum bending moment in the girder ($\\text{kN}\\cdot\\text{m}$).', ['586 kN·m', '634 kN·m', '672 kN·m', '710 kN·m'], 'B', '634 kN·m (Option B)'],
    ],
  },
  // Sit 7 (19-21)
  {
    cat: 'Structural Analysis — Virtual Work Deflection',
    title: 'A uniform cantilever beam ($L = 5.0\\text{ m}$, $EI = 30\\text{ MN}\\cdot\\text{m}^2$) supports a concentrated load $P = 36\\text{ kN}$ at the free end.',
    parts: [
      ['Determine the strain energy stored in the beam due to bending (J).', ['720 J', '900 J', '1080 J', '1260 J'], 'B', '900 J (Option B)'],
      ['Determine the vertical deflection at the free end (mm).', ['40.0 mm', '50.0 mm', '60.0 mm', '75.0 mm'], 'B', '50.0 mm (Option B)'],
      ['Determine the slope at the free end (rad).', ['0.012 rad', '0.015 rad', '0.018 rad', '0.020 rad'], 'B', '0.015 rad (Option B)'],
    ],
  },
  // Sit 8 (22-24)
  {
    cat: 'Structural Analysis — Slope-Deflection / Moment Distribution',
    title: 'A continuous beam ABC ($AB = 6\\text{ m}$, $BC = 6\\text{ m}$, constant $EI$) is fixed at A, roller-supported at B and C. Span AB carries $w = 20\\text{ kN/m}$ and span BC is unloaded.',
    parts: [
      ['Determine the distribution factor for member BA at joint B.', ['0.40', '0.50', '0.57', '0.67'], 'C', '0.57 (Option C)'],
      ['Determine the final bending moment at fixed support A ($\\text{kN}\\cdot\\text{m}$).', ['64.3 kN·m', '72.0 kN·m', '77.1 kN·m', '85.7 kN·m'], 'A', '64.3 kN·m (Option A)'],
      ['Determine the final bending moment over interior support B ($\\text{kN}\\cdot\\text{m}$).', ['25.7 kN·m', '34.3 kN·m', '42.9 kN·m', '51.4 kN·m'], 'C', '42.9 kN·m (Option C)'],
    ],
  },
  // Sit 9 (25-27)
  {
    cat: 'RC Design — Minimum Steel & Cracking Moment (NSCP 2015)',
    title: 'A rectangular reinforced concrete beam ($b = 300\\text{ mm}$, $h = 550\\text{ mm}$, $d = 485\\text{ mm}$) uses normal-weight concrete with $f\'_c = 28\\text{ MPa}$ and $f_y = 415\\text{ MPa}$.',
    parts: [
      ['Determine the modulus of rupture $f_r$ per NSCP 2015 (MPa).', ['2.84 MPa', '3.28 MPa', '3.56 MPa', '3.82 MPa'], 'B', '3.28 MPa (Option B)'],
      ['Determine the uncracked cracking moment $M_{cr}$ ($\\text{kN}\\cdot\\text{m}$).', ['44.2 kN·m', '49.6 kN·m', '54.1 kN·m', '58.8 kN·m'], 'B', '49.6 kN·m (Option B)'],
      ['Determine the minimum tension steel area $A_{s,\\min}$ required by NSCP 2015 ($\\text{mm}^2$).', ['455 mm²', '491 mm²', '525 mm²', '560 mm²'], 'B', '491 mm² (Option B)'],
    ],
  },
  // Sit 10 (28-30)
  {
    cat: 'RC Design — Flexural Capacity Check',
    title: 'A rectangular beam ($b = 350\\text{ mm}$, $d = 540\\text{ mm}$) is reinforced with 4–$28\\text{ mm}$ bars ($A_s = 2463\\text{ mm}^2$), $f\'_c = 24\\text{ MPa}$, $f_y = 415\\text{ MPa}$.',
    parts: [
      ['Determine the depth of the Whitney stress block $a$ (mm).', ['124.2 mm', '143.1 mm', '158.0 mm', '172.4 mm'], 'B', '143.1 mm (Option B)'],
      ['Determine the neutral axis depth $c$ using $\\beta_1 = 0.85$ (mm).', ['146.1 mm', '168.4 mm', '185.9 mm', '202.8 mm'], 'B', '168.4 mm (Option B)'],
      ['Determine the net tensile strain $\\varepsilon_t$ in the extreme tension steel.', ['0.00542', '0.00662', '0.00748', '0.00815'], 'B', '0.00662 (Option B)'],
    ],
  },
  // Sit 11 (31-33)
  {
    cat: 'RC Design — Development Length of Deformed Bars',
    title: 'Tension reinforcement consists of $25\\text{ mm}$ uncoated bottom bars in normal-weight concrete with $f\'_c = 28\\text{ MPa}$ and $f_y = 415\\text{ MPa}$, clear spacing $50\\text{ mm}$, clear cover $40\\text{ mm}$.',
    parts: [
      ['Using the simplified NSCP equation $l_d = \\frac{f_y \\psi_t \\psi_e}{1.7\\lambda\\sqrt{f\'_c}} d_b$, determine $l_d$ (mm).', ['980 mm', '1153 mm', '1285 mm', '1410 mm'], 'B', '1153 mm (Option B)'],
      ['If the bars are top-cast (with $> 300\\text{ mm}$ fresh concrete below, $\\psi_t = 1.3$), determine the modified development length (mm).', ['1380 mm', '1499 mm', '1620 mm', '1750 mm'], 'B', '1499 mm (Option B)'],
      ['If $A_{s,\\text{provided}} / A_{s,\\text{required}} = 1.25$ for the bottom bars, what reduced development length applies (mm)?', ['840 mm', '922 mm', '1020 mm', '1153 mm'], 'B', '922 mm (Option B)'],
    ],
  },
  // Sit 12 (34-36)
  {
    cat: 'RC Design — Spiral Column Capacity',
    title: 'A circular spiral column of diameter $500\\text{ mm}$ ($f\'_c = 30\\text{ MPa}$, $f_y = 415\\text{ MPa}$) has 8–$28\\text{ mm}$ longitudinal bars ($A_{st} = 4926\\text{ mm}^2$).',
    parts: [
      ['Determine the pure axial nominal capacity $P_o$ (kN).', ['6420 kN', '6925 kN', '7410 kN', '7850 kN'], 'B', '6925 kN (Option B)'],
      ['Using $\\phi = 0.75$ and spiral column factor $0.85$, determine $\\phi P_{n(\\max)}$ (kN).', ['4080 kN', '4415 kN', '4760 kN', '5190 kN'], 'B', '4415 kN (Option B)'],
      ['Determine the minimum spiral reinforcement ratio $\\rho_s$ for core diameter $420\\text{ mm}$.', ['0.0112', '0.0135', '0.0158', '0.0182'], 'B', '0.0135 (Option B)'],
    ],
  },
  // Sit 13 (37-39)
  {
    cat: 'RC Design — Cantilever Beam Torsion & Shear',
    title: 'A rectangular spandrel beam ($b = 350\\text{ mm}$, $h = 600\\text{ mm}$, $d = 535\\text{ mm}$) with $f\'_c = 28\\text{ MPa}$ is subjected to factored shear $V_u = 180\\text{ kN}$ and factored torsion $T_u = 22\\text{ kN}\\cdot\\text{m}$.',
    parts: [
      ['Determine the gross concrete area $A_{cp}$ and perimeter $p_{cp}$ product $A_{cp}^2 / p_{cp}$ ($\\times 10^6\\text{ mm}^3$).', ['18.4', '23.2', '27.6', '31.5'], 'B', '23.2 × 10⁶ mm³ (Option B)'],
      ['Determine the threshold torsion $\\phi T_{th} = \\phi(0.083\\sqrt{f\'_c}\\frac{A_{cp}^2}{p_{cp}})$ with $\\phi = 0.75$ ($\\text{kN}\\cdot\\text{m}$).', ['6.2 kN·m', '7.6 kN·m', '9.1 kN·m', '10.2 kN·m'], 'B', '7.6 kN·m (Option B)'],
      ['If closed stirrups centerlines measure $x_o = 260\\text{ mm}$ by $y_o = 510\\text{ mm}$, determine the enclosed area $A_{oh}$ ($\\text{mm}^2$).', ['118,500 mm²', '132,600 mm²', '145,200 mm²', '158,000 mm²'], 'B', '132,600 mm² (Option B)'],
    ],
  },
  // Sit 14 (40-42)
  {
    cat: 'Structural Steel Design — Slip-Critical & Bearing Bolts',
    title: 'A double-angle tension connection uses 6–$22\\text{ mm}$ A325N bolts ($F_{nv} = 372\\text{ MPa}$) in double shear connecting a $14\\text{ mm}$ gusset plate ($F_u = 400\\text{ MPa}$).',
    parts: [
      ['Determine the nominal shear strength of one $22\\text{ mm}$ bolt in double shear (kN).', ['242.5 kN', '282.8 kN', '315.0 kN', '352.0 kN'], 'B', '282.8 kN (Option B)'],
      ['Determine the LRFD design shear strength of all 6 bolts ($\\phi = 0.75$) (kN).', ['1145 kN', '1273 kN', '1410 kN', '1697 kN'], 'B', '1273 kN (Option B)'],
      ['Taking standard bearing limit $2.4 d_b t F_u$ per bolt on the gusset plate, determine the design bearing strength of 6 bolts (kN).', ['1210 kN', '1331 kN', '1485 kN', '1774 kN'], 'B', '1331 kN (Option B)'],
    ],
  },
  // Sit 15 (43-45)
  {
    cat: 'Structural Steel Design — Block Shear Rupture',
    title: 'A $10\\text{ mm}$ steel gusset plate ($F_y = 248\\text{ MPa}$, $F_u = 400\\text{ MPa}$) is bolted with a single row of 4–$20\\text{ mm}$ bolts spaced $75\\text{ mm}$ on center, edge distance $40\\text{ mm}$, and gauge $55\\text{ mm}$ from the free plate edge. Use hole diameter $d_h = 23\\text{ mm}$.',
    parts: [
      ['Determine the gross shear area $A_{gv}$ ($\\text{mm}^2$).', ['2250 mm²', '2650 mm²', '2900 mm²', '3150 mm²'], 'B', '2650 mm² (Option B)'],
      ['Determine the net shear area $A_{nv}$ ($\\text{mm}^2$).', ['1625 mm²', '1845 mm²', '2075 mm²', '2210 mm²'], 'B', '1845 mm² (Option B)'],
      ['Determine the net tension area $A_{nt}$ ($\\text{mm}^2$).', ['380 mm²', '435 mm²', '490 mm²', '550 mm²'], 'B', '435 mm² (Option B)'],
    ],
  },
  // Sit 16 (46-48)
  {
    cat: 'Structural Steel Design — Plate Girder Web Shear',
    title: 'A built-up welded plate girder has a web depth $h = 1200\\text{ mm}$, web thickness $t_w = 10\\text{ mm}$, $F_y = 345\\text{ MPa}$, with transverse stiffeners spaced at $a = 1500\\text{ mm}$ ($k_v = 8.56$, $C_v = 0.72$).',
    parts: [
      ['Determine the web slenderness ratio $h / t_w$.', ['100', '120', '140', '150'], 'B', '120 (Option B)'],
      ['Determine the plastic web shear capacity $0.6 F_y A_w$ (kN).', ['2160 kN', '2484 kN', '2790 kN', '3105 kN'], 'B', '2484 kN (Option B)'],
      ['Using tension-field action factor $C_v = 0.72$, determine the nominal shear strength $V_n$ ignoring post-buckling reserve (kN).', ['1584 kN', '1788 kN', '1965 kN', '2140 kN'], 'B', '1788 kN (Option B)'],
    ],
  },
  // Sit 17 (49-51)
  {
    cat: 'Timber Design — Combined Bending and Axial Tension',
    title: 'A $100\\text{ mm} \\times 200\\text{ mm}$ Yakal chord member ($F_t = 12.0\\text{ MPa}$, $F_b = 18.5\\text{ MPa}$) carries an axial tensile load $T = 100\\text{ kN}$ and a transverse bending moment $M = 5.4\\text{ kN}\\cdot\\text{m}$.',
    parts: [
      ['Determine the actual axial tensile stress $f_t$ (MPa).', ['4.0 MPa', '5.0 MPa', '6.0 MPa', '7.5 MPa'], 'B', '5.0 MPa (Option B)'],
      ['Determine the actual bending stress $f_b$ (MPa).', ['6.8 MPa', '8.1 MPa', '9.4 MPa', '10.8 MPa'], 'B', '8.1 MPa (Option B)'],
      ['Determine the interaction ratio $f_t / F_t + f_b / F_b$.', ['0.765', '0.855', '0.942', '1.015'], 'B', '0.855 (Option B)'],
    ],
  },
  // Sit 18 (52-54)
  {
    cat: 'Reinforced Concrete — Eccentric Footing Bearing',
    title: 'A rectangular footing $2.4\\text{ m} \\times 3.2\\text{ m}$ supports a column load $P = 1200\\text{ kN}$ with uniaxial service bending moment $M = 280\\text{ kN}\\cdot\\text{m}$ about the strong axis ($L = 3.2\\text{ m}$).',
    parts: [
      ['Determine the load eccentricity $e = M/P$ (m).', ['0.185 m', '0.233 m', '0.280 m', '0.320 m'], 'B', '0.233 m (Option B)'],
      ['Determine the maximum soil bearing pressure $q_{\\max}$ (kPa).', ['201.4 kPa', '224.6 kPa', '248.2 kPa', '275.0 kPa'], 'B', '224.6 kPa (Option B)'],
      ['Determine the minimum soil bearing pressure $q_{\\min}$ (kPa).', ['68.4 kPa', '87.9 kPa', '104.2 kPa', '121.5 kPa'], 'B', '87.9 kPa (Option B)'],
    ],
  },
  // Sit 19 (55-57)
  {
    cat: 'Structural Steel Design — Lateral-Torsional Buckling',
    title: 'A W360×51 steel beam ($F_y = 248\\text{ MPa}$, $Z_x = 0.895 \\times 10^6\\text{ mm}^3$) has unbraced length $L_b = 4.2\\text{ m}$ ($L_p = 1.85\\text{ m}$, $L_r = 5.42\\text{ m}$, $M_r = 142\\text{ kN}\\cdot\\text{m}$, $C_b = 1.0$).',
    parts: [
      ['Determine the plastic bending moment $M_p$ ($\\text{kN}\\cdot\\text{m}$).', ['198.4 kN·m', '222.0 kN·m', '245.2 kN·m', '268.0 kN·m'], 'B', '222.0 kN·m (Option B)'],
      ['By linear interpolation between $L_p$ and $L_r$, determine the nominal LTB moment $M_n$ ($\\text{kN}\\cdot\\text{m}$).', ['154.2 kN·m', '169.3 kN·m', '184.5 kN·m', '198.0 kN·m'], 'B', '169.3 kN·m (Option B)'],
      ['Taking $\\phi_b = 0.90$, determine the design flexural capacity $\\phi_b M_n$ ($\\text{kN}\\cdot\\text{m}$).', ['138.8 kN·m', '152.4 kN·m', '166.1 kN·m', '199.8 kN·m'], 'B', '152.4 kN·m (Option B)'],
    ],
  },
  // Sit 20 (58-60)
  {
    cat: 'Earthquake Engineering — Vertical Distribution of Seismic Forces',
    title: 'A 3-story building has design base shear $V = 1200\\text{ kN}$ and fundamental period $T = 0.45\\text{ s}$ ($F_t = 0$). Floor weights and heights above base: Level 1 ($w_1 = 2000\\text{ kN}, h_1 = 4\\text{ m}$), Level 2 ($w_2 = 2000\\text{ kN}, h_2 = 7\\text{ m}$), Level 3 ($w_3 = 1500\\text{ kN}, h_3 = 10\\text{ m}$).',
    parts: [
      ['Determine the sum $\\sum w_i h_i$ ($\\text{kN}\\cdot\\text{m}$).', ['32,000 kN·m', '37,000 kN·m', '41,000 kN·m', '45,000 kN·m'], 'B', '37,000 kN·m (Option B)'],
      ['Determine the lateral seismic force $F_3$ at the roof (Level 3) (kN).', ['432.4 kN', '486.5 kN', '540.0 kN', '600.0 kN'], 'B', '486.5 kN (Option B)'],
      ['Determine the story shear at the 2nd story (between Levels 1 and 2) (kN).', ['864.9 kN', '940.5 kN', '1012.0 kN', '1200.0 kN'], 'B', '940.5 kN (Option B)'],
    ],
  },
  // Sit 21 (61-63)
  {
    cat: 'Wind Engineering — NSCP Velocity Pressure',
    title: 'An enclosed office building $18\\text{ m}$ high in Metro Manila ($V = 270\\text{ kph} = 75\\text{ m/s}$, Exposure B, $K_z = 0.79$ at roof, $K_{zt} = 1.0$, $K_d = 0.85$) is analyzed under NSCP 2015 directional procedure.',
    parts: [
      ['Compute the basic velocity pressure coefficient $0.613 V^2$ (kPa).', ['2.98 kPa', '3.45 kPa', '3.82 kPa', '4.15 kPa'], 'B', '3.45 kPa (Option B)'],
      ['Determine the design velocity pressure $q_h = 0.613 K_z K_{zt} K_d V^2$ at roof height (kPa).', ['2.05 kPa', '2.32 kPa', '2.64 kPa', '2.93 kPa'], 'B', '2.32 kPa (Option B)'],
      ['For windward wall pressure coefficient $C_p = +0.8$ and leeward $C_p = -0.5$ ($G = 0.85$), determine the net external design wind pressure (kPa).', ['2.18 kPa', '2.56 kPa', '2.89 kPa', '3.12 kPa'], 'B', '2.56 kPa (Option B)'],
    ],
  },
  // Sit 22 (64-66)
  {
    cat: 'Reinforced Concrete — Cantilever Retaining Wall Stem',
    title: 'A retaining wall stem $4.2\\text{ m}$ high supports lateral soil pressure varying linearly from $0$ at the top to $30\\text{ kPa}$ at the base of the stem. Use load factor $1.6$ for lateral earth pressure.',
    parts: [
      ['Determine the unfactored total horizontal earth thrust on the stem per meter width (kN/m).', ['54.0 kN/m', '63.0 kN/m', '72.0 kN/m', '84.0 kN/m'], 'B', '63.0 kN/m (Option B)'],
      ['Determine the factored shear $V_u$ at the base of the stem (kN/m).', ['86.4 kN/m', '100.8 kN/m', '115.2 kN/m', '126.0 kN/m'], 'B', '100.8 kN/m (Option B)'],
      ['Determine the factored bending moment $M_u$ at the base of the stem ($\\text{kN}\\cdot\\text{m/m}$).', ['124.8 kN·m/m', '141.1 kN·m/m', '162.5 kN·m/m', '184.0 kN·m/m'], 'B', '141.1 kN·m/m (Option B)'],
    ],
  },
  // Sit 23 (67-69)
  {
    cat: 'Structural Steel Design — Built-Up Column Section',
    title: 'A steel compression member consists of two C250×30 channels ($A = 3800\\text{ mm}^2$ each, $I_x = 38.2 \\times 10^6\\text{ mm}^4$, $I_y = 1.64 \\times 10^6\\text{ mm}^4$, $\\bar{x} = 16.5\\text{ mm}$) placed back-to-back with a $180\\text{ mm}$ clear space between webs.',
    parts: [
      ['Determine the moment of inertia of the built-up section about the x-axis ($\\times 10^6\\text{ mm}^4$).', ['64.2', '76.4', '88.5', '96.0'], 'B', '76.4 × 10⁶ mm⁴ (Option B)'],
      ['Determine the distance from the y-centroidal axis to the centroid of each channel (mm).', ['90.0 mm', '106.5 mm', '123.0 mm', '135.5 mm'], 'B', '106.5 mm (Option B)'],
      ['Determine the moment of inertia about the y-axis ($\\times 10^6\\text{ mm}^4$).', ['78.2', '89.5', '98.4', '112.0'], 'B', '89.5 × 10⁶ mm⁴ (Option B)'],
    ],
  },
  // Sit 24 (70-72)
  {
    cat: 'Mechanics of Materials — Buckling of Slender Strut',
    title: 'A pin-ended tubular steel strut ($OD = 90\\text{ mm}$, $t = 6\\text{ mm}$, $L = 4.0\\text{ m}$, $E = 200\\text{ GPa}$) is loaded concentrically in compression.',
    parts: [
      ['Determine the moment of inertia $I$ of the hollow tube ($\\times 10^6\\text{ mm}^4$).', ['1.18', '1.40', '1.65', '1.92'], 'B', '1.40 × 10⁶ mm⁴ (Option B)'],
      ['Determine the Euler critical buckling load $P_{cr}$ (kN).', ['148.5 kN', '172.7 kN', '196.4 kN', '218.0 kN'], 'B', '172.7 kN (Option B)'],
      ['With a factor of safety $FS = 2.0$, determine the allowable axial load (kN).', ['74.3 kN', '86.4 kN', '98.2 kN', '109.0 kN'], 'B', '86.4 kN (Option B)'],
    ],
  },
  // Sit 25 (73-75)
  {
    cat: 'Construction Engineering — Formwork & Concrete Volume',
    title: 'A rectangular reinforced concrete slab $12\\text{ m} \\times 18\\text{ m} \\times 150\\text{ mm}$ thick is poured monolithically with four edge beams $300\\text{ mm}$ wide extending $350\\text{ mm}$ below the slab soffit.',
    parts: [
      ['Determine the volume of concrete required for the slab alone ($\\text{m}^3$).', ['28.4 m³', '32.4 m³', '36.0 m³', '38.8 m³'], 'B', '32.4 m³ (Option B)'],
      ['Determine the net concrete volume of the four perimeter beam stems below the slab ($\\text{m}^3$).', ['5.64 m³', '6.17 m³', '6.84 m³', '7.35 m³'], 'B', '6.17 m³ (Option B)'],
      ['Using a 1:2:4 mix ($9.0$ bags of 40-kg cement per $\\text{m}^3$ concrete), determine the total bags of cement required including $5\\%$ wastage.', ['348 bags', '365 bags', '386 bags', '410 bags'], 'B', '365 bags (Option B)'],
    ],
  },
];

export const PSAD_NOVEMBER_2025_QUESTIONS: Question[] = SITUATIONS.flatMap((sit, sIdx) => {
  const sitNum = sIdx + 1;
  const pageNum = 581 + Math.floor((sIdx * 19) / 25);

  return sit.parts.map(([qText, opts, key, ans], pIdx) => {
    const itemNum = sIdx * 3 + pIdx + 1;
    return {
      id: `psad-nov2025-q${itemNum}`,
      number: itemNum,
      pageNumber: pageNum,
      subject: 'PSAD',
      year: 2025,
      month: 'November',
      category: sit.cat,
      situation: sitNum,
      situationText: `Situation ${sitNum} — ${sit.title}`,
      text:
        pIdx === 0
          ? `Situation ${sitNum} — ${sit.title}\n\n${itemNum}. ${qText}`
          : `Situation ${sitNum} — ${itemNum}. ${qText}`,
      options: [
        { label: 'A', text: opts[0] },
        { label: 'B', text: opts[1] },
        { label: 'C', text: opts[2] },
        { label: 'D', text: opts[3] },
      ],
      ...solved(itemNum, key, ans),
    } satisfies Question;
  });
});
