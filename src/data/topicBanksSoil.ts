/**
 * Soil Mechanics — items 1–106, transcribed from the printed set.
 *
 * Source: Margallo's Buckling Review Center, "[SOIL MECHANICS]" practice
 * problems, 10 landscape spreads at 1008x612 pt, two columns per page,
 * numbered straight through 1–106 and ending with a printed "--- END ---" on
 * page 10. The running foot names the board area — "HYDRAULICS AND PRINCIPLE
 * OF GEOTECHNICAL ENGINEERING" — which is HPGE, so that is the `boardArea`
 * every topic carries.
 *
 * ## Key status
 *
 * **No key yet.** The supplied booklet carries no answer key, so every item
 * sets `keyPending: true` and holds the placeholder `'A'` in `correctAnswer`
 * (see `grading.ts`: a pending item is unknown, not wrong). The drill refuses
 * to score a topic whose key is pending and says so in the picker. When the
 * printed key arrives, encode it as `SOIL_KEY` the way `RCD_KEY` is encoded
 * and drop `keyPending` — nothing else has to move.
 *
 * ## Sections
 *
 * The booklet prints exactly six headings, so the drill offers exactly six
 * topics. Five of the six start mid-column rather than on a fresh page.
 *
 *   SOIL PARAMETERS        1– 40   soil-parameters
 *   ATTERBERG LIMIT       41– 50   soil-atterberg
 *   SOIL CLASSIFICATION   51– 62   soil-classification
 *   PERMEABILITY          63– 94   soil-permeability
 *   AQUIFER               95–102   soil-aquifer
 *   FLOW NETS            103–106   soil-flownets
 *
 * ## Situations
 *
 * As in the RCD and Strength banks, the items are not self-contained: they
 * hang off 42 numbered "Situation" blocks that share one set of givens and,
 * in 18 cases, one printed table or drawing. Every item of a situation carries
 * the same wording in `situationText` (repeated into `text`, so the item still
 * stands alone in a flat list), which is why a stem such as "Determine the
 * degree of saturation." is answerable at all.
 *
 * The two halves are kept apart on purpose:
 *
 *   - **The wording is text.** `SITUATION_TEXT` holds all 42 descriptions —
 *     heading, givens, whatever the page prints as type. Text is selectable,
 *     searchable, scales with the reader's font size and is legible to a screen
 *     reader; a JPEG of the same words is none of those.
 *   - **Only the printed table or drawing is cropped.** `public/images/soil/`
 *     holds the crop alone, never the description above it, so nothing is said
 *     twice. Crops are never redrawn — a redrawn figure would be invented
 *     data. Where the booklet pastes a table or a reference chart into the
 *     page, that pasted block is the figure and is cropped as-is.
 *
 * Twenty-four situations print no table and no drawing, so they carry no
 * image: the wording is the whole of what their items need.
 *
 * ## The two pasted reference panels
 *
 * The booklet pastes two standard reference pages, neither of which belongs to
 * a single situation:
 *
 *   - `ref-aashto` — the AASHTO M 145 classification table, printed on page 4
 *     after item 54 (Situation 21) and before Situation 22.
 *   - `ref-uscs` — the Unified Soil Classification symbol chart, the
 *     laboratory classification criteria and the plasticity chart, printed on
 *     page 5 between the last rows of Situation 22's sieve table and item 55.
 *
 * Each is printed once but serves five situations (20–24). Because an item is
 * drilled alone, every one of those situations renders the panel its items
 * need — see `FIGURE_FILES`. The panels are the same two JPEGs, so the browser
 * fetches each once. Situation 22 therefore renders two images (its own sieve
 * table, then the chart that follows it) and Situation 24 renders both panels,
 * one for item 61 and one for item 62.
 *
 * ## Editorial notes
 *
 * - Items 20 and 49 have their stems at the foot of one page and their four
 *   options at the head of the next, with the option letters missing on item
 *   20 (`a. 18.07  b. 16.54  c. 17.91  d. 15.66`). Both halves are kept in the
 *   one item, `pageNumber` is the page the options are printed on, and the
 *   items are filed with their stems: 20 with Situation 8, 49 with
 *   Situation 19.
 * - Item 54's stem runs across the page break: the sieve data is at the foot
 *   of page 4 and the plasticity lines ("Plasticity for the minus No. 40
 *   fraction / Liquid Limit = 39% / Plasticity index = 12%") with the four
 *   options are at the head of the facing page. Both halves are in the item.
 * - Situation 24 promises a gradation curve ("recorded as shown below") but
 *   prints only the values read off it; there is no drawing to crop, so that
 *   situation carries text alone.
 * - Item 84 repeats item 83's stem word for word ("equivalent horizontal
 *   coefficient of permeability"); the second of the pair is the vertical one,
 *   as item 85's ratio implies. Kept as printed.
 * - Items 89 and 90 print option d as `0.000803`, identical to option a. Kept
 *   as printed.
 * - Situation 26 reads "Prosity: n = 39%" and Situation 38 prints "5.7 m.",
 *   "7.6 m.", "2.18 m." with the full stops mid-sentence. Kept as printed.
 * - Situation 1 prints the bulk unit weight as "19.86. kN/m³"; the stray full
 *   stop is a scan slip and is not reproduced.
 * - Exponents are written with Unicode superscripts (`10⁻³`, `cm²`), the
 *   multiplication sign is `×` and multiplication of a mantissa by a power of
 *   ten is `6.65 × 10⁻³`, as the page prints it. No LaTeX, because these
 *   strings render as text.
 */
import type { TopicQuestion } from './topicBanks';

/**
 * Every situation's wording, transcribed.
 *
 * All 42 are here. The booklet prints these as type, and type belongs in text:
 * selectable, searchable, scaling with the reader's font size, legible to a
 * screen reader — none of which a JPEG of the same words is.
 *
 * Blank strings are paragraph breaks. Two leading spaces indent a given.
 *
 * This map is the whole of what 24 situations need, because their pages print
 * no table and no drawing. The other 18 also carry one or two crops in
 * `public/images/soil/` — see `FIGURE_FILES` below. Nothing is said twice: the
 * crop holds the table or the drawing, never the description above it.
 */
const SITUATION_TEXT: Record<number, string[]> = {
  1: [
    'A soil sample has a bulk unit weight of 19.86 kN/m³ at a water content of 10%. Assume Gs = 2.7',
  ],
  2: [
    'A wet sand sample has a volume of 4.64 × 10⁻⁴ m³ and weighs 8 N. After oven-drying, the weight reduces to 7.5 N. Assume Gs = 2.7',
  ],
  3: [
    'A soil sample of diameter 37.5 mm and length 75 mm has a wet weight of 1.32 N and dry weight of 1.1 N. Assume Gs = 2.7',
  ],
  4: [
    'A sand has a natural water content of 5% and bulk unit weight of 18.0 kN/m³. The void ratios corresponding to the densest and loosest state of this soil are 0.51 and 0.87. Assume Gs = 2.7',
  ],
  5: [
    'The field unit weight of soil sample is 1900 kg/m3 and the unit weight of the soil particle is 2600 kg/m3.',
  ],
  6: [
    'The saturated unit weight and the water content in the field are found to be 18.55 kN/m³ and 33%, respectively.',
  ],
  7: [
    'A cylindrical soil sample prepared for laboratory testing has a diameter of 71 mm, a height of 142 mm, and weighs 10.675 × 10⁻³ kN. If the degree of saturation is 93% and the specific gravity of soil solids is 2.71, determine:',
  ],
  8: [
    'For a compacted soil, specific gravity Gs = 2.72, water content = 18%, γd = 0.90γd,zav',
  ],
  9: ['A soil at a constant moisture content shows the following when compacted.'],
  10: [
    'A 0.0071 m³ moist soil weighs 13.9 kg. When dried in an oven, this soil weighs 12.7 kg. Use Gs = 2.67. Determine the',
  ],
  11: [
    'A soil has a void ratio of 0.72, moisture content = 12%, and Gs = 2.72. Determine the',
  ],
  12: [
    'The maximum and minimum dry unit weights of a sand are 17.1 kN/m³ and 14.2 kN/m³, respectively. The sand in the field has a relative density of 70% with a moisture content of 8%. Use Gs = 2.7. Determine the',
  ],
  13: [
    'A site test was carried out in order to check the compacting efficiency of a contractor. 1500 cm³ soil was removed and tested. The available results are:',
    '',
    '  Volume of sample: V = 1500 cm³',
    '  Dry Density: γd = 17 kN/m³',
    '  Degree of saturation: S = 53%',
    '  Specific gravity: Gs = 2.7',
  ],
  14: [
    'A layer of soft clay having an initial void ratio of 1.50 is 15 m thick. Under a compressive load applied above it,',
  ],
  15: [
    'In a fill section of a construction site, 1500 m³ of moist compacted soils is required. The design water content of the fill is 15%, and the design unit weight of the compacted soil is 18.5 kN/m³. Necessary soil is brought from a borrow site, with the soil having 12% natural water content, 17.5 kN/m³ wet unit weight, and Gs = 2.65.',
  ],
  16: [
    'The results of five Liquid Limit tests on a clay sample are tabulated below. Specific gravity was found to be 2.75.',
  ],
  17: [
    'The following results were obtained from a liquid limit test on a clay using the Casagrande cup device.',
  ],
  18: [
    'The results of cone penetrometer tests on clay are tabulated below. The natural moisture content was m = 38%.',
  ],
  19: ['The following data shows the result of the liquid limit and plastic limit test'],
  20: ['From the given data, shows a sieve analysis of soil samples.'],
  21: [
    'Classify the following soil to be used as a highway subgrade material using the AASHTO method.',
  ],
  22: ['Results of sieve analysis and the grain size curves are shown.'],
  23: ['The table below shows the laboratory results of the sieve analysis of a sample.'],
  24: [
    'A soil gradation curve is recorded as shown below. LL = 46% and PL = 35% were obtained.',
    '',
    '  From the gradation curve, the following values can be read.',
    '  Percentage passing No. 4 (4.75 mm) = 92%',
    '  Percentage passing No. 10 (2.0 mm) = 87%',
    '  Percentage passing No. 40 (0.425 mm) = 63%',
    '  Percentage passing No. 200 (0.075 mm) = 28%',
    '  D10 = 0.01 mm',
    '  D30 = 0.090 mm',
    '  D60 = 0.39 mm',
  ],
  25: [
    'Refer to the permeable soil layer shown in the figure. Given H = 8 m, H₁ = 3 m, h = 4 m, S = 50 m, α = 8°, and k = 0.08 cm/sec.',
  ],
  26: [
    'A permeability test was carried out on a specimen of sand and the results recorded as:',
    '',
    '  Cross sectional area of the specimen: A = 150 cm²',
    '  Length of the specimen: L = 30 cm',
    '  Prosity: n = 39%',
    '  Water collected in t = 22 seconds: q = 83 cm³',
    '  Pressure head: h = 19.2 cm',
    '  Specific gravity of sand: Gs = 2.66',
  ],
  27: [
    'For a constant laboratory permeability test on a fine sand, the following data are given:',
    '',
    '  Length of specimen = 16 cm',
    '  Diameter of specimen = 9.6 cm',
    '  Constant Head difference = 50 cm',
    '  Volume of the water collected in 4 min = 420 cc',
    '  Void ratio of the specimen = 0.55',
  ],
  28: [
    'A sample of coarse sand 150 mm high and 55 mm in diameter was tested in a constant head permeameter. Water percolated through the soil under a head of 400 mm for 6.0 s and the discharge water had a mass of 400 g.',
  ],
  29: [
    'For a constant head laboratory permeability test on a fine sand, the following values are given',
    '',
    '  Length of specimen = 250 mm',
    '  Diameter of specimen = 64 mm',
    '  Head difference = 460 mm',
    '  Water collected in 2 min = 0.51 cm³',
    '  The void ratio of the soil specimen is 0.46.',
  ],
  30: [
    'In a falling head permeameter test on a fine sand the sample had a diameter of 76 mm and a length of 152 mm with a stand pipe of 12.7 mm diameter. A stopwatch was started when h was 508 mm and read 19.6 s when h was 254 mm; the test was repeated for a drop from 254 mm to 127 mm and the time was 19.4 s.',
  ],
  31: [
    'For a falling head permeability test, the following are given. Length of specimen is 380 mm, area of specimen = 6.5 cm², hydraulic conductivity of soil specimen is 0.175 cm/min.',
  ],
  32: [
    'The figure shows three layers of soil in a tube that is 100 mm x 100 mm in cross section. Water is supplied to maintain a constant-head difference of 300 mm across the sample. The hydraulic conductivities of the soils in the direction of flow through them are as follows:',
  ],
  33: [
    'A horizontal layered soil has the following properties:',
    '',
    '  K1 = 2 × 10⁻⁴ cm/s, H1 = 3m',
    '  K2 = 3.2 × 10⁻² cm/s, H2 = 4m',
    '  K3 = 4.1 × 10⁻⁴ cm/s, H3 = 5 m',
  ],
  34: [
    'The soil under a dam has four layers of soil with different coefficients of permeability.',
  ],
  35: ['A layered soil is shown in the figure.'],
  36: [
    'A soil deposit consists of three horizontal layers of soil: an upper stratum A (1 m thick), a middle stratum B (2 m thick) and a lower stratum C (3 m thick).',
    '',
    'Permeability tests gave the following values:',
  ],
  37: [
    'In order to determine the average permeability of a bed of sand 12.5 m thick overlying an impermeable stratum, a well was sunk through the sand and a pumping test carried out. After some time, the discharge was 850 kg/min and the drawdowns in observation wells 15.2 m and 30.4 m from the pump were 1.625 m and 1.360 m respectively. If the original water table was at a depth of 1.95 m below ground level.',
  ],
  38: [
    'A permeability pumping test was carried out in a confined aquifer with the piezometric level before pumping is 2.18 m. below the ground surface. The aquiclude (impermeable layer) has a thickness of 5.7 m. measured from the ground surface and the confined aquifer is 7.6 m. deep until it reaches the aquiclude (impermeable layer) at the bottom. At a steady pumping rate of 15.6 m/hour the drawdown in the observation wells were respectively equal to 1.62 m. and 0.47 m. The distances of the observation wells from the center of the test well were 15 m. and 32 m. respectively.',
  ],
  39: [
    'A 300 mm diameter test well penetrates 24 m. below the static water table. After 24 hours of pumping at 69 liters per second, the water level in an observation well at a distance of 96 m. from the test well is lowered by 0.60 m. and the other observation well at a distance of 34 m. from the test well, the drawdown is 1.2 m.',
  ],
  40: [
    'Refer to the figure for field pumping from a well. For a steady state condition,',
    '',
    'given:',
    '  q = 0.68 m³/min',
    '  h1 = 5.6 m at r1 = 60 m',
    '  h2 = 5 m at r2 = 30 m',
  ],
  41: [
    'The figure shows the flow net for seepage of water around a single row of sheet piles driven into a permeable layer.',
  ],
  42: ['A flow net under a concrete dam is drawn in the figure.'],
};

/**
 * Which crops each situation renders, in the order the page prints them.
 *
 * A situation appears here only when its page prints a table or a drawing. The
 * two pasted reference panels are listed under every situation whose items
 * need them, not only the one they are printed beside — an item drilled alone
 * has to carry the chart it is answered from.
 */
const FIGURE_FILES: Record<number, string[]> = {
  9: ['sit-09'],
  16: ['sit-16'],
  17: ['sit-17'],
  18: ['sit-18'],
  19: ['sit-19'],
  20: ['sit-20', 'ref-aashto'],
  21: ['ref-aashto'],
  22: ['sit-22', 'ref-uscs'],
  23: ['sit-23', 'ref-uscs'],
  24: ['ref-aashto', 'ref-uscs'],
  25: ['sit-25'],
  32: ['sit-32tab', 'sit-32fig'],
  34: ['sit-34'],
  35: ['sit-35'],
  36: ['sit-36'],
  40: ['sit-40'],
  41: ['sit-41'],
  42: ['sit-42'],
};

/** Alt text for the two reference panels, which are not "Situation N" figures. */
const REFERENCE_ALT: Record<string, string> = {
  'ref-aashto': 'AASHTO M 145 classification table',
  'ref-uscs':
    'Unified Soil Classification symbol chart, laboratory classification criteria and plasticity chart',
};

/**
 * The situation's table and/or drawing, cropped to the printed block alone.
 *
 * Returns `undefined` when the page prints neither — the wording in
 * `situationText` is then the whole of what the item needs.
 */
function soilFigure(situation: number): string | undefined {
  const files = FIGURE_FILES[situation];
  if (!files) return undefined;
  const images = files
    .map((name) => {
      const alt = REFERENCE_ALT[name] ?? `Soil Mechanics — Situation ${situation} figure`;
      return `  <img
    src="/images/soil/${name}.jpg"
    alt="${alt}"
    class="max-w-2xl w-auto h-auto object-contain rounded-lg bg-white p-2 shadow-sm border border-slate-200"
    loading="lazy"
  />`;
    })
    .join('\n');
  return `<div class="flex flex-col items-center justify-center w-full py-2 gap-2">
${images}
</div>`;
}

/**
 * `opts` holds the four printed option texts in printed order.
 *
 * `page` is the booklet page the item is printed on, so a learner can find it.
 */
function soilItem(topicId: string, category: string) {
  return (
    number: number,
    text: string,
    opts: [string, string, string, string],
    page: number,
    situation: number
  ): TopicQuestion => ({
    id: `soil-${String(number).padStart(3, '0')}`,
    number,
    pageNumber: page,
    subject: 'HPGE',
    year: 0,
    month: 'May',
    category,
    /*
     * The situation's wording is repeated into `text` so the item still stands
     * on its own in a flat list — same arrangement as the RCD bank.
     */
    text: `${SITUATION_TEXT[situation].join('\n')}\n\n${text}`,
    situation,
    figureSvg: soilFigure(situation),
    figureCaption: `Situation ${situation}`,
    situationText: SITUATION_TEXT[situation].join('\n'),
    options: opts.map((t, i) => ({ label: 'ABCD'[i] as 'A', text: t })),
    /*
     * No printed key for this booklet yet. `'A'` is a placeholder that is
     * never compared: `grading.ts` treats a pending item as unknown, and the
     * drill refuses to score it. Replace this with `SOIL_KEY[number - 1]` and
     * drop `keyPending` the day the key arrives.
     */
    correctAnswer: 'A',
    keyPending: true,
    topicId,
    solution: {
      summary:
        'No printed answer key for this booklet yet — the item is recorded but not scored.',
      steps: [],
      finalAnswer: '',
    },
  });
}

const parameters = soilItem('soil-parameters', 'Soil Parameters');
const atterberg = soilItem('soil-atterberg', 'Atterberg Limit');
const classification = soilItem('soil-classification', 'Soil Classification');
const permeability = soilItem('soil-permeability', 'Permeability');
const aquifer = soilItem('soil-aquifer', 'Aquifer');
const flownets = soilItem('soil-flownets', 'Flow Nets');

export const SOIL_PARAMETERS: TopicQuestion[] = [
  parameters(1,
    'Determine the void ratio.',
    ['0.397', '0.647', '0.553', '0.467'], 1, 1),
  parameters(2,
    'Determine percentage air in the voids.',
    ['0.553', '0.422', '0.327', '0.145'], 1, 1),
  parameters(3,
    'Determine the degree of saturation of this sample.',
    ['0.447', '0.673', '0.578', '0.855'], 1, 1),
  parameters(4,
    'Calculate the water content in percent.',
    ['8.25', '6.67', '7.31', '5.28'], 1, 2),
  parameters(5,
    'Calculate the void ratio.',
    ['0.639', '0.552', '0.741', '0.433'], 1, 2),
  parameters(6,
    'Calculate the degree of saturation.',
    ['33%', '28%', '42%', '55%'], 1, 2),
  parameters(7,
    'Determine the degree of saturation.',
    ['67.9%', '33.2%', '40.1%', '54.3%'], 1, 3),
  parameters(8,
    'Determine the porosity.',
    ['0.499', '0.356', '0.228', '0.507'], 1, 3),
  parameters(9,
    'Determine the bulk unit weight in kN/m³.',
    ['15.9', '19.6', '16.2', '17.8'], 1, 3),
  parameters(10,
    'Find the relative density.',
    ['88.6%', '93.6%', '90.3%', '85.4%'], 2, 4),
  parameters(11,
    'Find degree of saturation.',
    ['51.2%', '33.6%', '24.8%', '49.7%'], 2, 4),
  parameters(12,
    'Compute the dry unit weight (kg/m³) if the moisture content is 11.5%.',
    ['2185', '1704', '1267', '2261'], 2, 5),
  parameters(13,
    'Compute the void ratio.',
    ['0.189', '1.05', '0.525', '0.150'], 2, 5),
  parameters(14,
    'Compute the degree of saturation (%).',
    ['15.82', '28.47', '19.93', '56.95'], 2, 5),
  parameters(15,
    'Determine the specific gravity of the soil solids.',
    ['2.67', '2.52', '2.81', '2.74'], 2, 6),
  parameters(16,
    'Determine the field void ratio.',
    ['0.504', '0.951', '0.883', '0.674'], 2, 6),
  parameters(17,
    'void ratio',
    ['0.769', '0.815', '0.932', '0.647'], 2, 7),
  parameters(18,
    'water content',
    ['25.1%', '26.3%', '24.7%', '23.6%'], 2, 7),
  parameters(19,
    'water content under fully saturated condition',
    ['27.5%', '29.2%', '28.3%', '30.3%'], 2, 7),
  parameters(20,
    'Compute the zero air void unit weight.',
    ['18.07', '16.54', '17.91', '15.66'], 2, 8),
  parameters(21,
    'Compute the degree of saturation.',
    ['74%', '53%', '68%', '44%'], 2, 8),
  parameters(22,
    'Determine the specific gravity of soil.',
    ['2.64', '2.13', '2.84', '2.51'], 2, 9),
  parameters(23,
    'Determine the moisture content of soil.',
    ['12.33%', '14.02%', '11.86%', '13.67%'], 2, 9),
  parameters(24,
    'Moist Unit weight (kN/m³)',
    ['18.41', '16.33', '17.55', '19.21'], 2, 10),
  parameters(25,
    'Dry unit weight (kN/m³)',
    ['18.41', '16.33', '17.55', '19.21'], 2, 10),
  parameters(26,
    'Porosity',
    ['0.492', '0.094', '0.970', '0.329'], 2, 10),
  parameters(27,
    'Dry unit weight (kN/m³)',
    ['17.38', '15.51', '23.82', '19.65'], 2, 11),
  parameters(28,
    'Moist unit weight (kN/m³)',
    ['17.38', '15.51', '23.82', '19.65'], 2, 11),
  parameters(29,
    'Weight of water to be added to make the soil saturated (kN/m³)',
    ['2.24', '1.95', '4.77', '1.78'], 2, 11),
  parameters(30,
    'Moist unit weight (kN/m³)',
    ['16.1', '17.4', '15.2', '14.6'], 2, 12),
  parameters(31,
    'Degree of Saturation',
    ['0.335', '0.643', '0.522', '0.413'], 2, 12),
  parameters(32,
    'Void Ratio',
    ['0.335', '0.643', '0.522', '0.413'], 2, 12),
  parameters(33,
    'Calculate the volume of air (cm³) in the sample.',
    ['393.4', '705.0', '252.5', '103.6'], 2, 13),
  parameters(34,
    'Calculate the weight of water (N) in the sample.',
    ['1.56', '3.33', '2.79', '2.05'], 2, 13),
  parameters(35,
    'Calculate the mass of water (grams) in the sample.',
    ['232.8', '284.7', '200.4', '315.3'], 2, 13),
  parameters(36,
    'Determine the reduction in the thickness (m) of the clay if the void ratio is decreased by one-fourth.',
    ['4.09', '2.25', '6.75', '2.55'], 2, 14),
  parameters(37,
    'Determine the thickness (m) of the clay if the void ratio is decreased to one-fourth.',
    ['8.25', '2.25', '6.75', '12.75'], 2, 14),
  parameters(38,
    'Determine the thickness (m) of the clay if the final void ratio is 0.80.',
    ['4.2', '4.8', '10.2', '10.8'], 2, 14),
  parameters(39,
    'How much (in cubic meters) of the borrow material is required to fill the construction fill section?',
    ['1544', '1369', '1778', '1936'], 3, 15),
  parameters(40,
    'And how heavy is it in kN?',
    ['24,369', '27,025', '21,500', '29,465'], 3, 15),
];

export const SOIL_ATTERBERG: TopicQuestion[] = [
  atterberg(41,
    'Estimate the Liquid Limit.',
    ['65.4', '62.3', '67.5', '64.7'], 3, 16),
  atterberg(42,
    'Determine the plasticity index when PL = 35%.',
    ['30.4', '27.3', '32.5', '29.7'], 3, 16),
  atterberg(43,
    'Determine the liquid limit of this clay.',
    ['45', '50', '35', '40'], 3, 17),
  atterberg(44,
    'If the natural water content is 38% and the plastic limit is 23%, calculate the liquidity index.',
    ['0.68', '0.56', '1.25', '0.88'], 3, 17),
  atterberg(45,
    'Estimate the Liquid Limit.',
    ['58.4', '62.8', '66.8', '55.4'], 3, 18),
  atterberg(46,
    'Estimate the penetration when m = 38%.',
    ['17.2', '16.8', '16.2', '17.4'], 3, 18),
  atterberg(47,
    'Compute the liquid limit.',
    ['43', '52', '38', '32'], 3, 19),
  atterberg(48,
    'Compute the plastic limit.',
    ['20.36', '23.34', '25.78', '27.14'], 3, 19),
  atterberg(49,
    'Compute the plasticity index.',
    ['19.66', '31.64', '12.22', '4.86'], 4, 19),
  atterberg(50,
    'Compute the liquidity index.',
    ['0.68', '0.76', '0.43', '0.51'], 4, 19),
];

export const SOIL_CLASSIFICATION: TopicQuestion[] = [
  classification(51,
    'Classify the soil A according to AASHTO.',
    ['A-7-5 (3)', 'A-7-5 (4)', 'A-7-6 (3)', 'A-7-6 (4)'], 4, 20),
  classification(52,
    'Classify the soil B according to AASHTO.',
    ['A-2-6 (1)', 'A-2-6 (2)', 'A-2-7 (1)', 'A-2-7 (2)'], 4, 20),
  classification(53,
    'Classify the soil C according to AASHTO.',
    ['A-4 (6)', 'A-5 (6)', 'A-4 (5)', 'A-5 (5)'], 4, 20),
  classification(54,
    'Sieve analysis: % finer\n  No. 10 sieve = 88%\n  No. 40 sieve = 75%\n  No. 200 sieve = 34%\n\nPlasticity for the minus No. 40 fraction\n  Liquid Limit = 39%\n  Plasticity index = 12%',
    ['A-2-6 (1)', 'A-2-6 (0)', 'A-2-7 (1)', 'A-2-7 (0)'], 4, 21),
  classification(55,
    'Classify the soil 1 according to USCS.',
    ['SW', 'SP', 'SM', 'SC'], 5, 22),
  classification(56,
    'Classify the soil 2 according to USCS.',
    ['SW-SM', 'SW-SC', 'SP-SM', 'SP-SC'], 5, 22),
  classification(57,
    'Classify the soil 3 according to USCS if LL = 44 and PL = 23',
    ['SW', 'SP', 'SM', 'SC'], 5, 22),
  classification(58,
    'Compute the nearest value of the effective size.',
    ['0.10', '0.18', '0.15', '0.22'], 5, 23),
  classification(59,
    'Compute the nearest value of the coefficient of uniformity, Cu.',
    ['13.36', '15.70', '14.67', '16.98'], 5, 23),
  classification(60,
    'Classify the soil by the Unified Soil Classification System.',
    ['GW', 'GP', 'SW', 'SP'], 5, 23),
  classification(61,
    'Classify the soil by AASHTO classification methods.',
    ['A-2-6 (1)', 'A-2-6 (0)', 'A-2-7 (1)', 'A-2-7 (0)'], 6, 24),
  classification(62,
    'Classify the soil by USCS classification methods.',
    ['SW', 'SP', 'SM', 'SC'], 6, 24),
];

export const SOIL_PERMEABILITY: TopicQuestion[] = [
  permeability(63,
    'Find the hydraulic gradient.',
    ['0.054', '0.011', '0.079', '0.086'], 6, 25),
  permeability(64,
    'Find the flow rate in m³/sec/m length.',
    ['0.19 × 10⁻³', '0.33 × 10⁻³', '0.54 × 10⁻³', '0.72 × 10⁻³'], 6, 25),
  permeability(65,
    'Determine coefficient of permeability of sand in cm/s.',
    ['0.0393', '0.0487', '0.0226', '0.0537'], 6, 26),
  permeability(66,
    'Discharge velocity in cm/s.',
    ['0.526', '0.0252', '0.0467', '0.0357'], 6, 26),
  permeability(67,
    'Seepage velocity in cm/s.',
    ['0.0774', '0.0645', '0.0827', '0.0996'], 6, 26),
  permeability(68,
    'Critical hydraulic gradient.',
    ['1.013', '1.225', '1.157', '1.308'], 6, 26),
  permeability(69,
    'Submerged unit weight of sand in kN/m³.',
    ['12.83', '11.35', '9.93', '12.02'], 6, 26),
  permeability(70,
    'Determine the coefficient of permeability k of the soil in cm/sec.',
    ['6.65 × 10⁻³', '7.74 × 10⁻³', '5.04 × 10⁻³', '4.33 × 10⁻³'], 6, 27),
  permeability(71,
    'Determine the discharge velocity in cm/sec.',
    ['0.024', '0.021', '0.016', '0.013'], 6, 27),
  permeability(72,
    'Determine the seepage velocity in cm/sec.',
    ['0.068', '0.044', '0.051', '0.078'], 6, 27),
  permeability(73,
    'Determine k in m/s.',
    ['1.83 × 10⁻²', '1.05 × 10⁻²', '2.23 × 10⁻²', '1.53 × 10⁻²'], 6, 28),
  permeability(74,
    'Determine the hydraulic conductivity, k, of the soil (cm/min)',
    ['0.431×10⁻⁴', '0.431×10⁻²', '0.431×10⁻³', '0.431×10⁻⁵'], 7, 29),
  permeability(75,
    'Determine the discharge velocity (cm/min)',
    ['0.793×10⁻³', '0.793×10⁻⁴', '0.793×10⁻²', '0.793×10⁻⁵'], 7, 29),
  permeability(76,
    'Determine the seepage velocity (cm/min)',
    ['2.52×10⁻²', '2.52×10⁻⁴', '2.52×10⁻³', '2.52×10⁻⁵'], 7, 29),
  permeability(77,
    'Determine an average value for k in m/s.',
    ['1.5 × 10⁻⁴', '2.3 × 10⁻⁴', '1.1 × 10⁻⁴', '2.5 × 10⁻⁴'], 7, 30),
  permeability(78,
    'What should be the area of the stand pipe for the head to drop from 650 cm to 300 cm in 8 min?',
    ['0.64 cm²', '0.87 cm²', '0.31 cm²', '0.14 cm²'], 7, 31),
  permeability(79,
    'Compute the interstitial velocity (cm/sec) under the test condition. If the soil specimen has a void ratio of 0.5.',
    ['0.099', '0.081', '0.064', '0.057'], 7, 31),
  permeability(80,
    'Compute the head difference at time equal to 6 min.',
    ['364.16 cm', '384.71 cm', '347.96 cm', '322.14 cm'], 7, 31),
  permeability(81,
    'Find the equivalent hydraulic conductivity in cm/sec.',
    ['0.001213', '0.003569', '0.005142', '0.007748'], 7, 32),
  permeability(82,
    'Find the rate of water supply in cm³/hr.',
    ['291.24', '252.61', '178.42', '143.36'], 7, 32),
  permeability(83,
    'Compute the equivalent horizontal coefficient of permeability.',
    ['217.3 ×10⁻⁴', '254.9 ×10⁻⁴', '174.5 ×10⁻⁴', '108.9×10⁻⁴'], 7, 33),
  permeability(84,
    'Compute the equivalent horizontal coefficient of permeability.',
    ['9.84 ×10⁻⁴', '6.47 ×10⁻⁴', '5.16 ×10⁻⁴', '4.39 ×10⁻⁴'], 7, 33),
  permeability(85,
    'Compute the ratio of the equivalent horizontal coefficient of permeability to the equivalent vertical coefficient of permeability.',
    ['29.08', '27.36', '21.47', '24.81'], 8, 33),
  permeability(86,
    'Compute the average vertical coefficient of permeability in meters/day.',
    ['0.74', '0.63', '0.52', '0.81'], 8, 34),
  permeability(87,
    'Compute the transmissibility of the soil when the water table is at the ground surface in m²/day.',
    ['11.64', '19.81', '17.77', '14.04'], 8, 34),
  permeability(88,
    'Compute the interstitial velocity of water moving through the soil if it has a void ratio of 0.60 and a hydraulic gradient of 0.0018. Express in cm/hr.',
    ['0.0104', '0.0248', '0.0364', '0.0412'], 8, 34),
  permeability(89,
    'Estimate the equivalent hydraulic conductivity (cm/sec) for flow in the vertical direction',
    ['0.000803', '0.000376', '0.0000376', '0.000803'], 8, 35),
  permeability(90,
    'Estimate the equivalent hydraulic conductivity (cm/sec) for flow in the horizontal direction.',
    ['0.000803', '0.000376', '0.0000376', '0.000803'], 8, 35),
  permeability(91,
    'Calculate the ratio of kV(eq)/kH(eq).',
    ['0.47', '0.0468', '2.14', '21.37'], 8, 35),
  permeability(92,
    'Determine the equivalent permeability in the horizontal direction in mm/s.',
    ['0.167', '0.267', '0.108', '0.239'], 8, 36),
  permeability(93,
    'Determine the equivalent permeability in the vertical direction.',
    ['0.153', '0.121', '0.138', '0.203'], 8, 36),
  permeability(94,
    'Determine the ratio of the average permeabilities in the horizontal and vertical directions.',
    ['0.8', '1.2', '1.6', '1.9'], 8, 36),
];

export const SOIL_AQUIFER: TopicQuestion[] = [
  aquifer(95,
    'Find the permeability of the sand (in m/s)',
    ['4.3 × 10⁻⁴', '5.8 × 10⁻⁴', '6.5 × 10⁻⁴', '7.6 × 10⁻⁴'], 8, 37),
  aquifer(96,
    'Compute the depth of water at the farthest observation well.',
    ['10.65 m', '11.53 m', '10.84 m', '11.78 m'], 9, 38),
  aquifer(97,
    'Compute the coefficient of permeability in m/s.',
    ['7.41 × 10⁻⁴', '5.97 × 10⁻⁵', '7.41 × 10⁻⁵', '5.97 × 10⁻⁴'], 9, 38),
  aquifer(98,
    'Compute the transmissibility of the impermeable layer in m²/s.',
    ['0.00074', '0.00069', '0.00045', '0.00034'], 9, 38),
  aquifer(99,
    'Compute the coefficient of permeability of the unconfined aquifer in m/day.',
    ['64.78', '71.06', '81.25', '94.71'], 9, 39),
  aquifer(100,
    'Compute the transmissivity of the unconfined aquifer in m2/day.',
    ['1748', '1844', '1642', '1963'], 9, 39),
  aquifer(101,
    'Compute the transmissivity if there is a confined aquifer of 8 m. thick below the unconfined aquifer in m²/day.',
    ['1748', '1844', '1642', '1963'], 9, 39),
  aquifer(102,
    'Calculate the hydraulic conductivity (cm/sec) of the permeable layer.',
    ['0.0236', '0.236', '0.000393', '0.00393'], 9, 40),
];

export const SOIL_FLOWNETS: TopicQuestion[] = [
  flownets(103,
    'Calculate the quantity of seepage loss (cm³/s) given that k = 2.6 × 10⁻⁵ m/s.',
    ['3.23 × 10⁻⁴', '2.05 × 10⁻⁴', '0.98 × 10⁻⁴', '1.47 × 10⁻⁴'], 10, 41),
  flownets(104,
    'Compute the pressure (kPa) at the heel.',
    ['77.25', '79.81', '81.23', '83.56'], 10, 42),
  flownets(105,
    'Compute the pressure (kPa) at the toe.',
    ['44.78', '40.47', '38.61', '36.99'], 10, 42),
  flownets(106,
    'Compute the resultant uplift force (kN) against the base of the dam.',
    ['934.3', '965.6', '926.2', '928.76'], 10, 42),
];
