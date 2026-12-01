import type { TopicQuestion } from './topicBanks';

function makeFluidItem(topicId: string, category: string) {
  return (
    number: number,
    text: string,
    opts: [string, string, string, string],
    correctAnswer: 'A' | 'B' | 'C' | 'D',
    summary: string,
    steps: string[],
    page = 1
  ): TopicQuestion => ({
    id: `fluid-${String(number).padStart(3, '0')}`,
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

const qProp = makeFluidItem('fluid-properties', 'Fluid Properties');
const qPres = makeFluidItem('fluid-pressure', 'Pressure');
const qPlane = makeFluidItem('hydro-plane', 'Plane Surfaces');
const qCurved = makeFluidItem('hydro-curved', 'Curved Surfaces');
const qBuoy = makeFluidItem('buoyancy', 'Buoyancy');
const qDam = makeFluidItem('dam-analysis', 'Dam Analysis');
const qMeta = makeFluidItem('metacenter', 'Metacenter');
const qLin = makeFluidItem('rigid-rectilinear', 'Rigid Body — Linear');
const qRot = makeFluidItem('rigid-rotational', 'Rigid Body — Rotation');

export const FLUID_PROPERTIES: TopicQuestion[] = [
  qProp(
    1,
    'The specific gravity of mercury is 13.6. Find its unit weight in $\\text{kN/m}^3$ ($\\gamma_w = 9.81\\text{ kN/m}^3$).',
    ['98.10 kN/m³', '118.40 kN/m³', '133.42 kN/m³', '149.20 kN/m³'],
    'C',
    'Multiply specific gravity by the unit weight of water.',
    ['γ = 13.6 × 9.81 = 133.42 kN/m³'],
    1
  ),
  qProp(
    2,
    'What is the mass density of an oil having a specific gravity of 0.85?',
    ['8.5 kg/m³', '850 kg/m³', '8500 kg/m³', '833.8 kg/m³'],
    'B',
    'Density $\\rho = SG \\times 1000\\text{ kg/m}^3$.',
    ['ρ = 0.85 × 1000 = 850 kg/m³'],
    1
  ),
  qProp(
    3,
    'An oil has dynamic viscosity $\\mu = 0.002\\text{ Pa}\\cdot\\text{s}$ and density $\\rho = 800\\text{ kg/m}^3$. Find its kinematic viscosity $\\nu$.',
    ['2.5 × 10⁻⁶ m²/s', '1.6 × 10⁻⁶ m²/s', '4.0 × 10⁻⁶ m²/s', '2.5 × 10⁻⁵ m²/s'],
    'A',
    'Kinematic viscosity $\\nu = \\mu / \\rho$.',
    ['ν = 0.002 / 800 = 2.5 × 10⁻⁶ m²/s'],
    2
  ),
  qProp(
    4,
    'Estimate the capillary rise of water ($\\sigma = 0.0728\\text{ N/m}$, $\\gamma = 9810\\text{ N/m}^3$, contact angle $0^\\circ$) in a clean 2-mm diameter glass tube.',
    ['7.42 mm', '10.12 mm', '12.50 mm', '14.84 mm'],
    'D',
    'Use Jurin’s law $h = 4\\sigma\\cos\\theta / (\\gamma d)$.',
    ['h = 4(0.0728) / (9810 × 0.002) = 0.01484 m = 14.84 mm'],
    2
  ),
  qProp(
    5,
    'A liquid experiences a 0.1% reduction in volume when the pressure increases by 2 MPa. Find its bulk modulus of elasticity.',
    ['200 MPa', '2.0 GPa', '20 GPa', '0.2 GPa'],
    'B',
    'Bulk modulus $E_v = \\Delta p / (-\\Delta V / V)$.',
    ['E_v = 2 MPa / 0.001 = 2000 MPa = 2.0 GPa'],
    3
  ),
  qProp(
    6,
    'Convert a dynamic viscosity of $0.35\\text{ Pa}\\cdot\\text{s}$ to Poise ($1\\text{ Pa}\\cdot\\text{s} = 10\\text{ Poise}$).',
    ['0.035 Poise', '0.35 Poise', '3.5 Poise', '35 Poise'],
    'C',
    'Multiply SI dynamic viscosity in Pa·s by 10.',
    ['μ = 0.35 × 10 = 3.5 Poise'],
    3
  ),
];

export const FLUID_PRESSURE: TopicQuestion[] = [
  qPres(
    7,
    'Find the gauge pressure at a depth of 10 m below the free surface of fresh water.',
    ['98.1 kPa', '9.81 kPa', '196.2 kPa', '101.3 kPa'],
    'A',
    'Hydrostatic gauge pressure $p = \\gamma h$.',
    ['p = 9.81 kN/m³ × 10 m = 98.1 kPa'],
    4
  ),
  qPres(
    8,
    'Find the absolute pressure 5 m below the surface of oil ($SG = 0.80$) when atmospheric pressure is 101.3 kPa.',
    ['39.24 kPa', '111.11 kPa', '140.54 kPa', '150.35 kPa'],
    'C',
    'Add atmospheric pressure to the oil gauge pressure.',
    ['p_abs = 101.3 + 0.80(9.81)(5) = 101.3 + 39.24 = 140.54 kPa'],
    4
  ),
  qPres(
    9,
    'What pressure head in meters of water corresponds to a gauge pressure of 196.2 kPa?',
    ['10.0 m', '20.0 m', '15.0 m', '25.0 m'],
    'B',
    'Divide gauge pressure by $\\gamma_w = 9.81\\text{ kN/m}^3$.',
    ['h = 196.2 / 9.81 = 20.0 m'],
    5
  ),
  qPres(
    10,
    'A mercury barometer ($SG = 13.6$) reads 750 mm Hg. Find the atmospheric pressure in kPa.',
    ['98.10 kPa', '99.25 kPa', '101.32 kPa', '100.06 kPa'],
    'D',
    'Compute $p_{\\text{atm}} = \\gamma_{\\text{Hg}} h$.',
    ['p_atm = 13.6 × 9.81 × 0.750 = 100.06 kPa'],
    5
  ),
  qPres(
    11,
    'An open U-tube mercury manometer ($SG = 13.6$) attached to a water pipe shows mercury 20 cm higher in the open limb, with the water-mercury meniscus 30 cm below the pipe centerline. Find the gauge pressure at the pipe center.',
    ['23.74 kPa', '26.68 kPa', '29.63 kPa', '19.62 kPa'],
    'A',
    'Balance pressure heads from the pipe center down to the meniscus and up the mercury column.',
    ['p_pipe/γ_w + 0.30 = 13.6(0.20)', 'p_pipe = 9.81(2.72 - 0.30) = 23.74 kPa'],
    6
  ),
  qPres(
    12,
    'An open tank contains 2 m of oil ($SG = 0.85$) floating on 3 m of water. Find the gauge pressure at the tank bottom.',
    ['49.05 kPa', '46.11 kPa', '41.69 kPa', '39.24 kPa'],
    'B',
    'Sum $\\gamma h$ across both fluid layers.',
    ['p = 9.81(0.85 × 2 + 1.0 × 3) = 9.81 × 4.70 = 46.11 kPa'],
    6
  ),
];

export const HYDRO_PLANE: TopicQuestion[] = [
  qPlane(
    13,
    'A vertical rectangular gate 2 m wide and 3 m high has its top edge flush with the water surface. Find the total hydrostatic force acting on one side.',
    ['44.15 kN', '58.86 kN', '88.29 kN', '176.58 kN'],
    'C',
    'Use $F = \\gamma \\bar{h} A$ with centroid depth $\\bar{h} = 1.5\\text{ m}$.',
    ['F = 9.81 × 1.5 × (2 × 3) = 88.29 kN'],
    7
  ),
  qPlane(
    14,
    'For the 3-m high vertical rectangular gate with its top edge at the water surface, how far below the water surface is the center of pressure?',
    ['1.5 m', '2.0 m', '2.25 m', '1.0 m'],
    'B',
    'For a vertical rectangle flush with the surface, the pressure prism is triangular so $h_p = \\frac{2}{3}H$.',
    ['h_p = (2/3) × 3 = 2.0 m'],
    7
  ),
  qPlane(
    15,
    'A circular plate of diameter 2 m is immersed vertically in water with its center 4 m below the surface. Find the total hydrostatic force on one face.',
    ['39.24 kN', '78.48 kN', '98.10 kN', '123.28 kN'],
    'D',
    'Multiply $\\gamma \\bar{h}$ by circular area $\\pi r^2$.',
    ['F = 9.81 × 4 × (π × 1²) = 123.28 kN'],
    8
  ),
  qPlane(
    16,
    'For the vertical 2-m diameter circular plate whose center is 4 m below the water surface, find the eccentricity $e$ between the center of pressure and the centroid.',
    ['62.5 mm', '125.0 mm', '31.3 mm', '250.0 mm'],
    'A',
    'Use $e = I_g / (\\bar{h} A) = R^2 / (4\\bar{h})$.',
    ['e = 1² / (4 × 4) = 1/16 m = 0.0625 m = 62.5 mm'],
    8
  ),
  qPlane(
    17,
    'A vertical triangular plate of base 3 m and height 3 m is submerged in water with its base at the surface and vertex pointing downward. Find the depth of the center of pressure.',
    ['1.00 m', '1.25 m', '1.50 m', '2.00 m'],
    'C',
    'Compute $h_p = \\bar{h} + I_g / (\\bar{h} A)$ with $\\bar{h} = 1.0\\text{ m}$.',
    ['I_g = 3(3³)/36 = 2.25 m⁴, A = 4.5 m²', 'h_p = 1.0 + 2.25 / (1.0 × 4.5) = 1.50 m'],
    9
  ),
  qPlane(
    18,
    'A rectangular gate 1.5 m wide and 2 m long is inclined at $30^\\circ$ to the horizontal, with its upper edge 1.0 m vertically below the water surface. Find the total hydrostatic force.',
    ['29.43 kN', '44.15 kN', '54.84 kN', '58.86 kN'],
    'B',
    'Find vertical depth of centroid $\\bar{h} = 1.0 + 1.0\\sin 30^\\circ = 1.5\\text{ m}$.',
    ['F = 9.81 × 1.5 × (1.5 × 2) = 44.15 kN'],
    9
  ),
];

export const HYDRO_CURVED: TopicQuestion[] = [
  qCurved(
    19,
    'A quarter-circular cylindrical gate of radius 2 m and length 4 m retains water on its vertical-projected side up to its top edge. Find the horizontal hydrostatic force $F_H$.',
    ['78.48 kN', '156.96 kN', '123.28 kN', '39.24 kN'],
    'A',
    'Compute the force on the vertical projection ($2\\text{ m} \\times 4\\text{ m}$).',
    ['F_H = 9.81 × 1.0 × (2 × 4) = 78.48 kN'],
    10
  ),
  qCurved(
    20,
    'For the quarter-circular cylindrical gate ($R = 2\\text{ m}$, length $4\\text{ m}$) holding water directly inside the quarter-circle region up to the top edge, find the magnitude of the vertical water weight component $F_V$.',
    ['78.48 kN', '98.10 kN', '123.28 kN', '156.96 kN'],
    'C',
    'Vertical force equals weight of water in the quarter-cylinder.',
    ['F_V = 9.81 × (π × 2² / 4) × 4 = 9.81 × 4π = 123.28 kN'],
    10
  ),
  qCurved(
    21,
    'A curved gate experiences a horizontal hydrostatic force $F_H = 80\\text{ kN}$ and vertical hydrostatic force $F_V = 60\\text{ kN}$. Find the resultant force.',
    ['70 kN', '100 kN', '120 kN', '140 kN'],
    'B',
    'Combine orthogonal components via Pythagorean theorem.',
    ['R = √(80² + 60²) = 100 kN'],
    11
  ),
  qCurved(
    22,
    'For the curved gate with $F_H = 80\\text{ kN}$ and $F_V = 60\\text{ kN}$, find the angle the resultant makes with the horizontal.',
    ['53.13°', '45.00°', '30.00°', '36.87°'],
    'D',
    'Take $\\theta = \\arctan(F_V / F_H)$.',
    ['θ = arctan(60 / 80) = 36.87°'],
    11
  ),
  qCurved(
    23,
    'The horizontal component of hydrostatic force on any submerged curved surface is equal in magnitude and line of action to the force on:',
    ['Its vertical projection', 'Its horizontal projection', 'Its wetted arc length', 'Its chord plane'],
    'A',
    'Horizontal equilibrium of the fluid prism isolates the vertical projection.',
    ['F_H equals the hydrostatic force on the vertical projection'],
    12
  ),
  qCurved(
    24,
    'A semicircular gate of radius 1 m and width 3 m has its 2-m vertical projection flush with the water surface. Find the horizontal force on the gate.',
    ['29.43 kN', '44.15 kN', '58.86 kN', '88.29 kN'],
    'C',
    'Use the 2 m × 3 m vertical projection centered 1 m below the surface.',
    ['F_H = 9.81 × 1.0 × (2 × 3) = 58.86 kN'],
    12
  ),
];

export const BUOYANCY: TopicQuestion[] = [
  qBuoy(
    25,
    'A wooden cube ($SG = 0.65$) measuring 1 m on each edge floats in fresh water. What is its submerged draft?',
    ['0.35 m', '0.65 m', '0.85 m', '1.00 m'],
    'B',
    'For a uniform prism floating in water, draft ratio equals $SG$.',
    ['Draft = 0.65 × 1.0 m = 0.65 m'],
    13
  ),
  qBuoy(
    26,
    'A block of volume $0.05\\text{ m}^3$ weighs 3.90 kN in air. What is its apparent weight when fully submerged in fresh water?',
    ['2.92 kN', '3.12 kN', '3.41 kN', '3.65 kN'],
    'C',
    'Subtract buoyant force $F_B = \\gamma_w V$ from weight in air.',
    ['F_B = 9.81 × 0.05 = 0.4905 kN', 'Apparent weight = 3.90 - 0.49 = 3.41 kN'],
    13
  ),
  qBuoy(
    27,
    'An iceberg ($SG = 0.92$) floats in seawater ($SG = 1.03$). What percentage of its volume is submerged?',
    ['89.3%', '10.7%', '92.0%', '95.0%'],
    'A',
    'Submerged fraction equals $SG_{\\text{ice}} / SG_{\\text{seawater}}$.',
    ['Fraction = 0.92 / 1.03 = 0.893 = 89.3%'],
    14
  ),
  qBuoy(
    28,
    'A solid object weighs 500 N in air and 300 N when completely submerged in water. Find its specific gravity.',
    ['1.50', '1.67', '2.00', '2.50'],
    'D',
    'Specific gravity equals weight in air divided by loss of weight in water.',
    ['SG = 500 / (500 - 300) = 500 / 200 = 2.50'],
    14
  ),
  qBuoy(
    29,
    'Find the buoyant force on a 0.6-m diameter sphere completely submerged in oil ($SG = 0.80$).',
    ['1110 N', '888 N', '555 N', '1387 N'],
    'B',
    'Compute sphere volume $V = \\frac{1}{6}\\pi D^3$ and multiply by $\\gamma_{\\text{oil}}$.',
    ['V = π(0.6)³/6 = 0.1131 m³', 'F_B = 0.80 × 9810 × 0.1131 = 888 N'],
    15
  ),
  qBuoy(
    30,
    'A cylindrical log 0.4 m in diameter and 3 m long floats horizontally half-submerged in fresh water. Find the weight of the log.',
    ['0.925 kN', '1.233 kN', '1.849 kN', '3.698 kN'],
    'C',
    'Weight equals weight of displaced half-cylinder of water.',
    ['V_sub = 0.5 × π(0.2)² × 3 = 0.1885 m³', 'W = 9.81 × 0.1885 = 1.849 kN'],
    15
  ),
];

export const DAM_ANALYSIS: TopicQuestion[] = [
  qDam(
    31,
    'A rectangular concrete dam ($SG = 2.4$) is 4 m wide and 6 m high. Find its weight per meter length.',
    ['565.06 kN/m', '235.44 kN/m', '470.88 kN/m', '620.10 kN/m'],
    'A',
    'Multiply concrete unit weight by cross-sectional area.',
    ['W = 2.4 × 9.81 × (4 × 6) = 565.06 kN/m'],
    16
  ),
  qDam(
    32,
    'Find the horizontal water thrust per meter length against a vertical dam wall retaining water 6 m deep.',
    ['88.29 kN/m', '117.72 kN/m', '176.58 kN/m', '353.16 kN/m'],
    'C',
    'Use $F_H = \\frac{1}{2}\\gamma_w H^2$.',
    ['F_H = 0.5 × 9.81 × 6² = 176.58 kN/m'],
    16
  ),
  qDam(
    33,
    'Find the overturning moment about the toe per meter length due to 6 m of water acting against a vertical upstream face.',
    ['176.58 kN·m/m', '353.16 kN·m/m', '529.74 kN·m/m', '706.32 kN·m/m'],
    'B',
    'Multiply horizontal thrust $176.58\\text{ kN/m}$ by moment arm $H/3 = 2\\text{ m}$.',
    ['M_O = 176.58 × (6/3) = 353.16 kN·m/m'],
    17
  ),
  qDam(
    34,
    'A triangular concrete dam ($SG = 2.4$) has a vertical upstream face 9 m high and a 6-m wide base. Find the righting moment of the dam weight about the toe per meter length.',
    ['1271.38 kN·m/m', '1907.06 kN·m/m', '2118.96 kN·m/m', '2542.75 kN·m/m'],
    'D',
    'Weight acts at $\\frac{2}{3}B = 4\\text{ m}$ from the toe.',
    ['W = 2.4(9.81)(0.5 × 6 × 9) = 635.69 kN/m', 'M_R = 635.69 × 4 = 2542.75 kN·m/m'],
    17
  ),
  qDam(
    35,
    'If total net vertical reaction on a dam base is 500 kN/m, friction coefficient is $\\mu = 0.60$, and horizontal thrust is 150 kN/m, find the factor of safety against sliding.',
    ['1.50', '2.00', '2.50', '3.33'],
    'B',
    '$FS_s = \\mu R_V / R_H$.',
    ['FS_s = (0.60 × 500) / 150 = 2.00'],
    18
  ),
  qDam(
    36,
    'Find the hydrostatic uplift force per meter length under a 6-m wide dam base if uplift pressure varies linearly from 6 m of water head at the heel to zero at the toe.',
    ['176.58 kN/m', '88.29 kN/m', '353.16 kN/m', '264.87 kN/m'],
    'A',
    'Compute the area of the triangular uplift pressure diagram.',
    ['U = 0.5 × (9.81 × 6) × 6 = 176.58 kN/m'],
    18
  ),
];

export const METACENTER: TopicQuestion[] = [
  qMeta(
    37,
    'A floating vessel is in stable equilibrium against small angular tilting when its metacenter $M$ lies:',
    ['Above its center of gravity G', 'Below its center of gravity G', 'Coincident with G', 'Below its center of buoyancy B'],
    'A',
    'Positive metacentric height $GM > 0$ creates a restoring couple.',
    ['Stability requires M above G'],
    19
  ),
  qMeta(
    38,
    'The metacentric radius $BM$ of a floating body is given by:',
    ['V_sub / I', 'I · V_sub', 'I / V_sub', 'I / A_w'],
    'C',
    '$BM$ equals the waterline second moment of area divided by displaced volume.',
    ['BM = I_min / V_sub'],
    19
  ),
  qMeta(
    39,
    'A rectangular barge 6 m wide and 12 m long floats with a draft of 2 m in water. Find its metacentric radius $BM$ for rolling about the longitudinal axis.',
    ['0.75 m', '1.50 m', '2.00 m', '3.00 m'],
    'B',
    'Compute $I = L B^3 / 12$ and divide by $V_{\\text{sub}} = L B d$.',
    ['BM = B² / (12d) = 6² / (12 × 2) = 36 / 24 = 1.50 m'],
    20
  ),
  qMeta(
    40,
    'If the rectangular barge in Question 39 has $KB = 1.00\\text{ m}$, $BM = 1.50\\text{ m}$, and $KG = 1.80\\text{ m}$, find its metacentric height $GM$.',
    ['0.20 m', '0.50 m', '0.80 m', '0.70 m'],
    'D',
    '$GM = KB + BM - KG$.',
    ['GM = 1.00 + 1.50 - 1.80 = 0.70 m'],
    20
  ),
  qMeta(
    41,
    'A solid vertical cylinder ($SG = 0.75$) of diameter 1.0 m and height 1.0 m floats with axis vertical. Find its metacentric height $GM$.',
    ['+0.0417 m', '+0.0833 m', '-0.0417 m', '-0.1250 m'],
    'C',
    'Draft $d = 0.75\\text{ m}$, $KB = 0.375\\text{ m}$, $KG = 0.50\\text{ m}$, $BM = R^2 / (4d)$.',
    ['BM = 0.5² / (4 × 0.75) = 0.0833 m', 'GM = 0.375 + 0.0833 - 0.50 = -0.0417 m (unstable)'],
    21
  ),
  qMeta(
    42,
    'A ship weighing 5000 kN has a metacentric height $GM = 0.80\\text{ m}$. Find the righting moment when it rolls by a small angle of $5^\\circ$.',
    ['348.6 kN·m', '436.3 kN·m', '697.2 kN·m', '250.0 kN·m'],
    'A',
    'Righting moment $RM = W \\cdot GM \\sin\\theta$.',
    ['RM = 5000 × 0.80 × sin 5° = 4000 × 0.08716 = 348.6 kN·m'],
    21
  ),
];

export const RIGID_RECTILINEAR: TopicQuestion[] = [
  qLin(
    43,
    'An open rectangular tank partly filled with water accelerates horizontally at $a_x = 0.5g$. Find the slope $\\tan\\theta$ of the free liquid surface.',
    ['0.25', '0.50', '1.00', '2.00'],
    'B',
    'Free surface slope equals $a_x / g$.',
    ['tan θ = a_x / g = 0.50'],
    22
  ),
  qLin(
    44,
    'An open tank 4 m long holding 1.8 m of water accelerates horizontally at $2.4525\\text{ m/s}^2$ ($0.25g$). Find the rise of water at the rear wall.',
    ['0.25 m', '0.35 m', '0.50 m', '1.00 m'],
    'C',
    'Surface rise at the rear equals $(L/2)(a_x / g)$.',
    ['Δy = (4/2) × 0.25 = 0.50 m'],
    22
  ),
  qLin(
    45,
    'An open tank of water accelerates vertically upward at $0.5g$. Find the gauge pressure at a depth of 2 m below the water surface.',
    ['9.81 kPa', '14.72 kPa', '19.62 kPa', '29.43 kPa'],
    'D',
    'Use $p = \\gamma h(1 + a_z/g)$.',
    ['p = 9.81 × 2 × (1 + 0.5) = 29.43 kPa'],
    23
  ),
  qLin(
    46,
    'An open tank of water accelerates vertically downward at $0.3g$. Find the gauge pressure at a depth of 2 m.',
    ['13.73 kPa', '19.62 kPa', '25.51 kPa', '5.89 kPa'],
    'A',
    'Use $p = \\gamma h(1 - a_z/g)$.',
    ['p = 9.81 × 2 × (1 - 0.3) = 13.73 kPa'],
    23
  ),
  qLin(
    47,
    'A closed tank completely filled with water is accelerated horizontally along its 3-m length at $a_x = 0.5g$. Find the pressure difference between the rear and front ends at the same elevation.',
    ['9.81 kPa', '14.72 kPa', '19.62 kPa', '29.43 kPa'],
    'B',
    'Compute $\\Delta p = \\rho a_x L$.',
    ['Δp = 1000 × (0.5 × 9.81) × 3 = 14,715 Pa = 14.72 kPa'],
    24
  ),
  qLin(
    48,
    'An open tank 4 m long and 2 m deep contains water to a depth of 1.4 m. Find the maximum horizontal acceleration without spilling.',
    ['1.96 m/s²', '2.45 m/s²', '2.94 m/s²', '4.91 m/s²'],
    'C',
    'Freeboard $0.6\\text{ m} = (L/2)(a_x/g)$.',
    ['0.6 = 2(a_x / 9.81) ⇒ a_x = 0.3 × 9.81 = 2.94 m/s²'],
    24
  ),
];

export const RIGID_ROTATIONAL: TopicQuestion[] = [
  qRot(
    49,
    'An open vertical cylindrical tank of radius 0.5 m rotates about its central axis at $\\omega = 8\\text{ rad/s}$. Find the total height of the paraboloid formed from vertex to wall.',
    ['0.408 m', '0.815 m', '1.223 m', '1.631 m'],
    'B',
    'Use $y = \\omega^2 R^2 / (2g)$.',
    ['y = 8² × 0.5² / (2 × 9.81) = 16 / 19.62 = 0.815 m'],
    25
  ),
  qRot(
    50,
    'An open cylinder of radius 0.6 m and height 1.5 m holds water 1.1 m deep at rest. Find the maximum angular velocity before water spills.',
    ['3.30 rad/s', '4.67 rad/s', '5.42 rad/s', '6.60 rad/s'],
    'D',
    'Before spilling, the paraboloid height is twice the air gap: $y = 2(1.5 - 1.1) = 0.8\\text{ m}$.',
    ['0.8 = ω²(0.6²) / (2 × 9.81) ⇒ ω² = 43.6 ⇒ ω = 6.60 rad/s'],
    25
  ),
  qRot(
    51,
    'In steady rigid-body rotation of an open vertical cylinder of liquid, the free surface assumes the shape of a:',
    ['Paraboloid of revolution', 'Hyperboloid', 'Hemisphere', 'Inverted cone'],
    'A',
    'Surface elevation varies as $z = z_0 + \\omega^2 r^2 / (2g)$.',
    ['Quadratic dependence on r produces a paraboloid of revolution'],
    26
  ),
  qRot(
    52,
    'A closed vertical cylinder of radius 0.4 m completely full of water rotates at $10\\text{ rad/s}$. Find the gauge pressure rise from the center to the outer wall along the top cover.',
    ['4.00 kPa', '6.40 kPa', '8.00 kPa', '16.00 kPa'],
    'C',
    'Use $\\Delta p = \\frac{1}{2}\\rho \\omega^2 R^2$.',
    ['Δp = 0.5 × 1000 × 10² × 0.4² = 8000 Pa = 8.00 kPa'],
    26
  ),
  qRot(
    53,
    'An open cylindrical tank 2.0 m high is three-quarters full of water (1.5 m deep) when at rest. What is the maximum paraboloid height from vertex to wall just before spilling?',
    ['0.5 m', '1.0 m', '1.5 m', '2.0 m'],
    'B',
    'Volume of a paraboloid is half that of the circumscribing cylinder, so rise at wall equals drop at center ($0.5\\text{ m}$ each).',
    ['h_paraboloid = 2 × (2.0 - 1.5) = 1.0 m'],
    27
  ),
  qRot(
    54,
    'At what speed in rpm must a 1.0-m diameter open cylinder rotate to produce a paraboloid height of 0.50 m at the wall?',
    ['59.8 rpm', '30.0 rpm', '75.2 rpm', '119.6 rpm'],
    'A',
    'Solve $\\omega = \\sqrt{2gy / R^2}$ and convert $\\text{rad/s}$ to $\\text{rpm}$.',
    ['ω = √(2 × 9.81 × 0.50 / 0.5²) = √39.24 = 6.264 rad/s', 'N = 6.264 × 60 / (2π) = 59.8 rpm'],
    27
  ),
];
