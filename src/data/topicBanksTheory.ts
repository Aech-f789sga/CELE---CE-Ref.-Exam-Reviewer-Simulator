/**
 * Theory of Structures — items 1–154, transcribed from the printed set.
 *
 * Source: Margallo's Buckling Review Center, "[THEORY OF STRUCTURES]"
 * practice problems, 15 landscape pages, two columns, 50 numbered
 * "Situation N" blocks, numbered straight through 1–154 and ending with a
 * printed "--- END ---" on page 15. Same series as the Basic Math, Calculus,
 * Statics, Fluid Mechanics, Physics, Strength, Hydraulics and Probability
 * banks, so it lives beside them and is drawn by the same "By topics"
 * machinery.
 *
 * ## Key status
 *
 * Keyed. The booklet's own printed key — "[THEORY OF STRUCTURES] / ANSWER KEY",
 * one page, items 1–154 in five columns — is encoded in `TOS_KEY` below,
 * indexed by item number. Every item is therefore scorable and nothing in this
 * module sets `keyPending`.
 *
 * The key is letters only; the booklet prints no worked solutions, so
 * `solution` says exactly that rather than inventing a derivation for an answer
 * we only know the letter of.
 *
 * ## Sections
 *
 *   DETERMINACY                          1–19    tos-determinacy
 *   STATICALLY DETERMINATE STRUCTURES   20–25    tos-determinate
 *   DEFLECTION OF DETERMINATE STRUCTURES 26–60   tos-deflection
 *   INFLUENCE LINE FOR BEAMS            61–89    tos-il-beams
 *   INFLUENCE LINE FOR TRUSSES          90–110   tos-il-trusses
 *   ABSOLUTE MAXIMUM RESPONSE          111–121   tos-abs-max
 *   INDETERMINATE STRUCTURES           122–154   tos-indeterminate
 *
 * The seven headings are the booklet's own. The drill offers them as topics
 * because a learner who wants influence lines should not have to sit forty
 * deflection problems to reach them.
 *
 * ## Situations
 *
 * Items stay contiguous by situation and repeat the shared wording at the head
 * of `text`, as the Statics and Fluid banks do, so a paired item is never shown
 * without the data it needs. `situationText` carries the same wording for
 * callers that want it separately.
 *
 * The classification situations (1–6) are different: their "items" are little
 * more than a reference to a drawing — "Figure (a)", "Figure II" — and the
 * question lives entirely in the situation's instruction. Items 5–7 print no
 * stem at all, only a beam under the item number. Their stem is the situation's
 * own instruction, repeated, because an empty stem renders as a blank card.
 *
 * ## Figures
 *
 * Every situation carries at least one drawing, and most drawings carry data
 * the prose does not repeat — a span, an overhang, a support fixity, a member
 * label. Each is reproduced as a panel cut from the scanned page and stored at
 * `public/images/theory/sit-<n>.jpg`; the item's `figureSvg` points at it.
 *
 * The panel runs from the situation heading to the first item number, which is
 * where the booklet puts the drawing. That means it repeats the situation's
 * prose, which is already shown as text. Trimming the prose away was tried and
 * abandoned for the reason the Strength bank gives: in a two-column scan the
 * drawing's dimension labels sit a few pixels clear of its body, and every rule
 * that isolated the body either clipped a label or swallowed the item stem
 * below it.
 *
 * Three situations needed their panel measured by hand rather than derived,
 * because the booklet does not put the drawing where the rule expects it:
 *
 *   Situation 2   draws one beam under each of items 5, 6 and 7, so it yields
 *                 three panels rather than one.
 *   Situation 3   is headed on page 1 and drawn at the top of page 2.
 *   Situations 7, 36 and 49
 *                 are headed in one column and drawn in the other, or on the
 *                 next page; each was cropped from the drawing's own page.
 *   Situation 18  has no drawing at all. Its two beams are described in prose
 *                 and the deflection formulae are printed as a "Hint:". It
 *                 renders without a figure rather than with a misleading one.
 *
 * ## Watermarks
 *
 * The source scan is watermarked: "MARGALLO'S BUCKLING REVIEW CENTER" is
 * printed across every page in light grey. A panel carrying it would look like
 * a photocopy, so each crop is thresholded at luminance 200 — the watermark's
 * grey sits above that line, the ink below it — which removes the watermark
 * without touching a drawing's lines or labels. The threshold was checked
 * against both the lightest printed strokes (thin dimension lines) and the
 * darkest watermark strokes.
 *
 * ## Notation
 *
 * The booklet prints superscripts and Greek; those are kept as Unicode
 * (`10¹²`, `δmax`, `q₀`) rather than flattened, because these strings are
 * rendered as plain text and "10^12" reads worse than "10¹²". Fractions stay
 * flat (`520/EI`) as printed. No LaTeX.
 *
 * ## Board area
 *
 * Every topic is filed under PSAD, which is the booklet's own footer grouping
 * ("PRINCIPLE OF STRUCTURAL DESIGN AND ANALYSIS"). As with the other banks the
 * real classification is `topicId`/`category` and `subject` is only carried to
 * satisfy the type.
 *
 * ## Transcription notes
 *
 * Text is as printed, including the booklet's own slips; nothing was silently
 * corrected, because an option that quietly disagrees with the page is worse
 * than one that looks odd. Where an item looked wrong it was re-read off the
 * page at 2× rather than guessed at. The following are the page's own:
 *
 *   Item 78       prints "a. 1.0  b. -2.0  c. 1.0  d. -2.0" — a and c, b and d
 *                 identical. Verified at 2×; kept as printed.
 *   Items 94/95   print the same four values for the tensile and the
 *                 compressive force in member BF.
 *   Items 96/97   likewise for the compressive and tensile force in CH.
 *   Item 99       offers "1.424" beside "1.667" where the other options carry
 *                 three decimals.
 *   Item 144      says "R_A at right support" while the figure labels the right
 *                 support B and the left one A. Transcribed as printed.
 *   Item 147      asks for the "nearest location ... from the support" without
 *                 saying which support; the figure has two.
 */
import type { TopicQuestion } from './topicBanks';

/**
 * A panel cut from the scanned page for a situation that carries a drawing.
 *
 * `figureSvg` is injected with `dangerouslySetInnerHTML`, so it must be HTML
 * rather than a bare path — handing it a URL renders the path as text.
 *
 * `file` overrides the situation-numbered filename for the one situation that
 * draws a different beam under each of its items.
 */
function tosPanel(file: string, caption: string): string {
  return `<div class="flex flex-col items-center justify-center w-full py-2">
  <img
    src="/images/theory/sit-${file}.jpg"
    alt="Theory of Structures — ${caption}"
    class="block w-full max-w-2xl h-auto object-contain rounded-lg bg-white p-2 shadow-sm border border-slate-200"
    loading="lazy"
  />
</div>`;
}

/** Which panel an item points at: the situation's, or one of its own. */
type TosFigure = boolean | { file: string; caption: string };

export const TOS_KEY: string[] = [
  'B', 'A', 'D', 'A', 'C', 'A', 'B', 'B', 'A', 'B',
  'C', 'B', 'B', 'B', 'B', 'B', 'A', 'D', 'B', 'A',
  'C', 'A', 'C', 'B', 'C', 'D', 'B', 'C', 'A', 'C',
  'B', 'B', 'C', 'D', 'A', 'C', 'B', 'A', 'B', 'B',
  'A', 'B', 'A', 'A', 'D', 'B', 'D', 'A', 'D', 'B',
  'C', 'A', 'A', 'A', 'A', 'A', 'A', 'B', 'B', 'B',
  'B', 'A', 'C', 'A', 'B', 'A', 'B', 'B', 'C', 'C',
  'B', 'D', 'C', 'B', 'C', 'B', 'C', 'B', 'C', 'C',
  'B', 'D', 'D', 'C', 'A', 'D', 'D', 'A', 'C', 'A',
  'A', 'A', 'B', 'D', 'D', 'D', 'A', 'C', 'A', 'A',
  'B', 'B', 'A', 'B', 'B', 'B', 'D', 'B', 'A', 'A',
  'A', 'B', 'A', 'C', 'A', 'D', 'B', 'A', 'D', 'B',
  'B', 'A', 'C', 'D', 'C', 'B', 'B', 'B', 'C', 'D',
  'C', 'D', 'D', 'B', 'B', 'A', 'A', 'B', 'B', 'C',
  'A', 'A', 'B', 'B', 'D', 'C', 'C', 'B', 'C', 'B',
  'A', 'A', 'A', 'B',
];

function makeTosItem(topicId: string, category: string) {
  return (
    number: number,
    text: string,
    opts: [string, string, string, string],
    page: number,
    situation: number,
    situationText: string,
    figure: TosFigure
  ): TopicQuestion => {
    const panel =
      typeof figure === 'object'
        ? { file: figure.file, caption: figure.caption }
        : figure
        ? { file: String(situation).padStart(2, '0'), caption: `Situation ${situation}` }
        : null;
    return {
      id: `tos-${String(number).padStart(3, '0')}`,
      number,
      pageNumber: page,
      subject: 'PSAD',
      year: 0,
      month: 'May',
      category,
      text: situationText ? `${situationText}\n\n${text}` : text,
      figureSvg: panel ? tosPanel(panel.file, panel.caption) : undefined,
      figureCaption: panel?.caption,
      options: opts.map((t, i) => ({ label: 'ABCD'[i] as 'A', text: t })),
      /*
       * `TOS_KEY` is complete for 1–154. A new item outside that range has no
       * key, and silently inheriting the `'A'` fallback would score it wrongly —
       * extend the array with the printed letter first.
       */
      correctAnswer: (TOS_KEY[number - 1] ?? 'A') as 'A' | 'B' | 'C' | 'D',
      topicId,
      situation,
      situationText: situationText || undefined,
      solution: {
        summary: 'Printed key only — this booklet carries no worked solutions.',
        steps: [],
        finalAnswer: TOS_KEY[number - 1] ?? '',
      },
    };
  };
}

const det = makeTosItem('tos-determinacy', 'Determinacy');
const detStruct = makeTosItem('tos-determinate', 'Statically Determinate Structures');
const defl = makeTosItem('tos-deflection', 'Deflection of Determinate Structures');
const ilBeam = makeTosItem('tos-il-beams', 'Influence Line for Beams');
const ilTruss = makeTosItem('tos-il-trusses', 'Influence Line for Trusses');
const absMax = makeTosItem('tos-abs-max', 'Absolute Maximum Response');
const indet = makeTosItem('tos-indeterminate', 'Indeterminate Structures');

/** The four options every classification item in Situations 1, 3 and 4 offers. */
const CLASSIFY_DEG: [string, string, string, string] = [
  'Unstable',
  'Determinate',
  'Indeterminate, 1°',
  'Indeterminate, 2°',
];

/** The same four, as Situations 2 and 5 print them. */
const CLASSIFY_DEGREE: [string, string, string, string] = [
  'Determinate',
  'Indeterminate, 1st degree',
  'Indeterminate, 2nd degree',
  'Indeterminate, 3rd degree',
];

const S1 =
  'Classify each of the structures shown as externally unstable, statically determinate, or statically indeterminate. If the structure is statically indeterminate externally, then determine the degree of external indeterminacy.';
const S2 =
  'Classify each of the beams shown in the figure as statically determinate or statically indeterminate. If statically indeterminate, report the number of degrees of indeterminacy. The beams are subjected to external loadings that are assumed to be known and can act anywhere on the beams.';

/** Section: DETERMINACY — items 1–19. */
export const TOS_DETERMINACY: TopicQuestion[] = [
  det(1, 'Figure (a)', CLASSIFY_DEG, 1, 1, S1, true),
  det(2, 'Figure (b)', CLASSIFY_DEG, 1, 1, S1, true),
  det(3, 'Figure (c)', CLASSIFY_DEG, 1, 1, S1, true),
  det(4, 'Figure (d)', CLASSIFY_DEG, 1, 1, S1, true),
  det(5, 'Classify the beam shown.', CLASSIFY_DEGREE, 1, 2, S2, { file: '02', caption: 'Beam 1' }),
  det(6, 'Classify the beam shown.', CLASSIFY_DEGREE, 1, 2, S2, { file: '02b', caption: 'Beam 2' }),
  det(7, 'Classify the beam shown.', CLASSIFY_DEGREE, 1, 2, S2, { file: '02c', caption: 'Beam 3' }),
  det(8, 'Figure (a)', CLASSIFY_DEG, 2, 3, S1, true),
  det(9, 'Figure (b)', CLASSIFY_DEG, 2, 3, S1, true),
  det(10, 'Figure (c)', CLASSIFY_DEG, 2, 3, S1, true),
  det(
    11,
    'Figure (a)',
    CLASSIFY_DEG,
    2,
    4,
    'Classify each of the plane trusses shown as unstable, statically determinate, or statically indeterminate. If the truss is statically indeterminate, then determine the degree of static indeterminacy.',
    true
  ),
  det(
    12,
    'Figure (b)',
    CLASSIFY_DEG,
    2,
    4,
    'Classify each of the plane trusses shown as unstable, statically determinate, or statically indeterminate. If the truss is statically indeterminate, then determine the degree of static indeterminacy.',
    true
  ),
  det(
    13,
    'Figure (c)',
    CLASSIFY_DEG,
    2,
    4,
    'Classify each of the plane trusses shown as unstable, statically determinate, or statically indeterminate. If the truss is statically indeterminate, then determine the degree of static indeterminacy.',
    true
  ),
  det(
    14,
    'Figure (a)',
    ['Indeterminate, 22°', 'Indeterminate, 24°', 'Indeterminate, 26°', 'Indeterminate, 28°'],
    2,
    5,
    'Classify each of the plane frames shown as unstable, statically determinate, or statically indeterminate. If statically indeterminate, then determine the degree of static indeterminacy.',
    true
  ),
  det(
    15,
    'Figure (b)',
    ['Indeterminate, 8°', 'Indeterminate, 9°', 'Indeterminate, 10°', 'Indeterminate, 11°'],
    2,
    5,
    'Classify each of the plane frames shown as unstable, statically determinate, or statically indeterminate. If statically indeterminate, then determine the degree of static indeterminacy.',
    true
  ),
  det(
    16,
    'Figure (c)',
    ['Indeterminate, 8°', 'Indeterminate, 9°', 'Indeterminate, 10°', 'Indeterminate, 11°'],
    2,
    5,
    'Classify each of the plane frames shown as unstable, statically determinate, or statically indeterminate. If statically indeterminate, then determine the degree of static indeterminacy.',
    true
  ),
  det(
    17,
    'Figure I',
    ['Determinate', 'Indeterminate, 1°', 'Indeterminate, 2°', 'Indeterminate, 3°'],
    3,
    6,
    'Classify each of the structures shown as externally unstable, statically determinate, or statically indeterminate. If the structure is statically indeterminate, then determine the degree of external indeterminacy.',
    true
  ),
  det(
    18,
    'Figure II',
    ['Determinate', 'Indeterminate, 1°', 'Indeterminate, 2°', 'Indeterminate, 3°'],
    3,
    6,
    'Classify each of the structures shown as externally unstable, statically determinate, or statically indeterminate. If the structure is statically indeterminate, then determine the degree of external indeterminacy.',
    true
  ),
  det(
    19,
    'Figure III',
    ['Indeterminate, 104°', 'Indeterminate, 105°', 'Indeterminate, 107°', 'Indeterminate, 108°'],
    3,
    6,
    'Classify each of the structures shown as externally unstable, statically determinate, or statically indeterminate. If the structure is statically indeterminate, then determine the degree of external indeterminacy.',
    true
  ),
];

/** Section: STATICALLY DETERMINATE STRUCTURES — items 20–25. */
export const TOS_DETERMINATE: TopicQuestion[] = [
  detStruct(
    20,
    'Determine the vertical reaction (kN) at A.',
    ['22.9', '19.6', '21.3', '30.5'],
    3,
    7,
    'The three-hinged spandrel arch is subjected to the loading shown.',
    true
  ),
  detStruct(
    21,
    'Determine the horizontal reaction (kN) at B.',
    ['7.4', '11.7', '12.6', '24.8'],
    3,
    7,
    'The three-hinged spandrel arch is subjected to the loading shown.',
    true
  ),
  detStruct(
    22,
    'Determine the reaction (kN) at C.',
    ['22.9', '19.1', '25.7', '24.2'],
    3,
    7,
    'The three-hinged spandrel arch is subjected to the loading shown.',
    true
  ),
  detStruct(
    23,
    'Determine the reaction at A in kN.',
    ['158.05', '85.55', '234.47', '269.51'],
    3,
    8,
    'The three-hinged spandrel arch is subjected to the loading shown.',
    true
  ),
  detStruct(
    24,
    'Determine the horizontal reaction at B in kN.',
    ['218.3', '173.2', '253.7', '137.8'],
    3,
    8,
    'The three-hinged spandrel arch is subjected to the loading shown.',
    true
  ),
  detStruct(
    25,
    'Determine the vertical reaction at the internal hinge.',
    ['59.45', '303.05', '230.55', '158.05'],
    3,
    8,
    'The three-hinged spandrel arch is subjected to the loading shown.',
    true
  ),
];

/** Section: DEFLECTION OF DETERMINATE STRUCTURES — items 26–60. */
export const TOS_DEFLECTION: TopicQuestion[] = [
  defl(
    26,
    'Determine the deflection (mm) at the free end.',
    ['87.5', '32.8', '73.8', '98.4'],
    4,
    9,
    'Refer to the given figure',
    true
  ),
  defl(
    27,
    'Determine the force (kN) to be applied at the free end of the beam to prevent its deflection.',
    ['67.5', '101.3', '151.9', '168.8'],
    4,
    9,
    'Refer to the given figure',
    true
  ),
  defl(
    28,
    'Determine the force (kN) to be applied at the free end of the beam to minimize its deflection by 10 mm.',
    ['20.6', '90.96', '10.3', '23.5'],
    4,
    9,
    'Refer to the given figure',
    true
  ),
  defl(
    29,
    'Determine the deflection (mm) at the midspan.',
    ['31.64', '22.78', '6.33', '32.91'],
    4,
    10,
    'Refer to the given figure. I = 120 x 10⁶ mm⁴',
    true
  ),
  defl(
    30,
    'Determine the deflection (mm) of the beam at a point 1 m from A.',
    ['8.59', '1.64', '16.0', '15.2'],
    4,
    10,
    'Refer to the given figure. I = 120 x 10⁶ mm⁴',
    true
  ),
  defl(
    31,
    'Determine the force (kN) to be applied at the midspan of the beam to prevent its deflection.',
    ['337.5', '168.8', '84.4', '50.6'],
    4,
    10,
    'Refer to the given figure. I = 120 x 10⁶ mm⁴',
    true
  ),
  defl(
    32,
    'Determine the deflection at B in mm.',
    ['52', '59', '62', '22'],
    4,
    11,
    'Refer to the given beam below.',
    true
  ),
  defl(
    33,
    'Determine the deflection at C in mm.',
    ['91', '38', '43', '53'],
    4,
    11,
    'Refer to the given beam below.',
    true
  ),
  defl(
    34,
    'Determine the location of maximum deflection from left support (m).',
    ['5.49', '5.81', '6.00', '6.19'],
    4,
    11,
    'Refer to the given beam below.',
    true
  ),
  defl(
    35,
    'Determine the deflection at point B in mm.',
    ['3.87', '2.74', '1.17', '0.59'],
    4,
    12,
    'Refer to the given beam below.',
    true
  ),
  defl(
    36,
    'Determine the deflection at point C in mm.',
    ['2.89', '8.49', '3.81', '4.12'],
    4,
    12,
    'Refer to the given beam below.',
    true
  ),
  defl(
    37,
    'Determine the maximum deflection in mm.',
    ['2.36', '4.19', '5.66', '3.90'],
    4,
    12,
    'Refer to the given beam below.',
    true
  ),
  defl(
    38,
    'Determine the maximum deflection (mm) when P = 20 kN and a = 3 m.',
    ['27.7', '20.8', '6.92', '13.8'],
    5,
    13,
    'A cantilever beam (L = 5m) supports a concentrated load, P, located at a distance "a" from the fixed support. EI = 13 x 10¹² N-mm²',
    true
  ),
  defl(
    39,
    'Determine the distance "a" (in meters) so that maximum deflection is 35 mm when P = 16 kN.',
    ['4.40', '3.93', '3.44', '4.80'],
    5,
    13,
    'A cantilever beam (L = 5m) supports a concentrated load, P, located at a distance "a" from the fixed support. EI = 13 x 10¹² N-mm²',
    true
  ),
  defl(
    40,
    'Determine the magnitude of the load "P" (kN) so that maximum deflection is 10 mm when a = 2.1 m.',
    ['28.8', '13.7', '7.22', '14.4'],
    5,
    13,
    'A cantilever beam (L = 5m) supports a concentrated load, P, located at a distance "a" from the fixed support. EI = 13 x 10¹² N-mm²',
    true
  ),
  defl(
    41,
    'Determine the distance "a" (in meters) so that deflection at mid-length of the beam is 8 mm when P = 16 kN.',
    ['2.44', '2.69', '3.39', '1.54'],
    5,
    14,
    'A cantilever beam (L = 6m) supports a concentrated load, P, located at a distance "a" from the fixed support. EI = 13 x 10¹² N-mm²',
    true
  ),
  defl(
    42,
    'Determine the force (kN) to be applied at the free end of the beam to minimize the maximum deflection by 10 mm when P = 12 kN and a = 4m.',
    ['6.36', '1.81', '8.03', '4.42'],
    5,
    14,
    'A cantilever beam (L = 6m) supports a concentrated load, P, located at a distance "a" from the fixed support. EI = 13 x 10¹² N-mm²',
    true
  ),
  defl(
    43,
    'Determine the force (kN) to be applied at the mid-length of the beam to minimize its deflection to 10 mm (deflection at mid span) when P = 14 kN and a = 5m.',
    ['13.6', '42.4', '36.4', '18.2'],
    5,
    14,
    'A cantilever beam (L = 6m) supports a concentrated load, P, located at a distance "a" from the fixed support. EI = 13 x 10¹² N-mm²',
    true
  ),
  defl(
    44,
    'Determine the maximum deflection when w = 30 kN/m and a = 3 m.',
    ['35.4', '15.2', '50.6', '23.6'],
    5,
    15,
    'A cantilever beam (L = 6m) supports a uniform load, w, partially distributed within a distance of "a" from the fixed support. Given: EI = 20 x 10¹² N-mm²',
    true
  ),
  defl(
    45,
    'Determine the distance "a" (in meters) so that maximum deflection is 90 mm when w = 35 kN/m.',
    ['4.17', '5.83', '5.43', '3.95'],
    5,
    15,
    'A cantilever beam (L = 6m) supports a uniform load, w, partially distributed within a distance of "a" from the fixed support. Given: EI = 20 x 10¹² N-mm²',
    true
  ),
  defl(
    46,
    'Determine the magnitude of the load "w" so that maximum deflection is 20 mm when a = 4.5 m.',
    ['12.2', '5.4', '10.0', '23.4'],
    5,
    15,
    'A cantilever beam (L = 6m) supports a uniform load, w, partially distributed within a distance of "a" from the fixed support. Given: EI = 20 x 10¹² N-mm²',
    true
  ),
  defl(
    47,
    'Determine the maximum deflection in mm.',
    ['32.2', '33.3', '19.1', '34.4'],
    5,
    16,
    'A cantilever beam is loaded as shown. EI = 180 x 10¹³ N-mm².',
    true
  ),
  defl(
    48,
    'Determine the deflection at point B in mm.',
    ['11.2', '10.1', '8.2', '9.3'],
    5,
    16,
    'A cantilever beam is loaded as shown. EI = 180 x 10¹³ N-mm².',
    true
  ),
  defl(
    49,
    'What force (kN) must be applied at the free end to prevent its deflection?',
    ['37.6', '63.4', '65.5', '67.7'],
    6,
    16,
    'A cantilever beam is loaded as shown. EI = 180 x 10¹³ N-mm².',
    true
  ),
  defl(
    50,
    'Determine the deflection at point D.',
    ['520/EI', '493.33/EI', '490/EI', '466.67/EI'],
    6,
    17,
    'A symmetric beam ABCD with overhangs at both ends supports a uniform load of intensity q. Given: q = 20 kN/m; L = 8 m',
    true
  ),
  defl(
    51,
    'Determine the deflection at the midspan of the beam.',
    ['750/EI', '720/EI', '746.67/EI', '533.33/EI'],
    6,
    17,
    'A symmetric beam ABCD with overhangs at both ends supports a uniform load of intensity q. Given: q = 20 kN/m; L = 8 m',
    true
  ),
  defl(
    52,
    'Determine the upward force (kN) that should be applied at midspan to prevent its deflection.',
    ['70', '67.5', '50', '87.5'],
    6,
    17,
    'A symmetric beam ABCD with overhangs at both ends supports a uniform load of intensity q. Given: q = 20 kN/m; L = 8 m',
    true
  ),
  defl(
    53,
    'Find the maximum bending moment (kN-m) in beam ABC when the load is applied.',
    ['4.11', '5.76', '2.06', '3.96'],
    6,
    18,
    'The end of the cantilever beam BD rests on the simply supported beam ABC. The two beams have identical cross sections and are made of the same material. Given: Load, P = 6 kN; a = 2.4 m, b = 1.2 m, L = 2.4 m. Hint: Cantilever: δmax = PL³/3EI. Simply supported: δ(under the point load) = (Pa²b²/3LEI)',
    false
  ),
  defl(
    54,
    'Find the maximum bending moment (kN-m) in beam BD when the load is applied.',
    ['2.06', '2.88', '8.23', '2.51'],
    6,
    18,
    'The end of the cantilever beam BD rests on the simply supported beam ABC. The two beams have identical cross sections and are made of the same material. Given: Load, P = 6 kN; a = 2.4 m, b = 1.2 m, L = 2.4 m. Hint: Cantilever: δmax = PL³/3EI. Simply supported: δ(under the point load) = (Pa²b²/3LEI)',
    false
  ),
  defl(
    55,
    'Find the deflection (mm) at point B when EI = 69 x 10¹⁰ N-mm².',
    ['5.72', '8.01', '2.86', '5.51'],
    6,
    18,
    'The end of the cantilever beam BD rests on the simply supported beam ABC. The two beams have identical cross sections and are made of the same material. Given: Load, P = 6 kN; a = 2.4 m, b = 1.2 m, L = 2.4 m. Hint: Cantilever: δmax = PL³/3EI. Simply supported: δ(under the point load) = (Pa²b²/3LEI)',
    false
  ),
  defl(
    56,
    'Determine the contact force (kN) between the beams when the 15 kN load is applied at the crossover point.',
    ['9.62', '15.0', '5.49', '2.37'],
    6,
    19,
    'The two simply supported timber beams are mounted so that they just make contact at their midpoints when unloaded. Given: Beam AB: 75 mm wide and 150 mm deep. Beam CD: 50 mm wide and 250 mm deep',
    true
  ),
  defl(
    57,
    'Determine the vertical reaction (kN) at A.',
    ['2.69', '7.5', '6.32', '4.76'],
    6,
    19,
    'The two simply supported timber beams are mounted so that they just make contact at their midpoints when unloaded. Given: Beam AB: 75 mm wide and 150 mm deep. Beam CD: 50 mm wide and 250 mm deep',
    true
  ),
  defl(
    58,
    'Determine the deflection (mm) at the midpoint. Use E = 11,000 MPa for both beams.',
    ['94.3', '60.4', '34.5', '14.9'],
    6,
    19,
    'The two simply supported timber beams are mounted so that they just make contact at their midpoints when unloaded. Given: Beam AB: 75 mm wide and 150 mm deep. Beam CD: 50 mm wide and 250 mm deep',
    true
  ),
  defl(
    59,
    'Determine the support reaction (kN) at B after the couple is applied.',
    ['13.78', '6.22', '4.97', '1.96'],
    7,
    20,
    'Before the 20-kN-m couple is applied to the beam, there is a gap d₀ = 4.25 mm between the beam and the support at B. The beam is a W200 x 22.5 (I = 20 x 10⁶ mm⁴) shape with E = 200 GPa.',
    true
  ),
  defl(
    60,
    'Determine the support reaction (kN) at A after the couple is applied.',
    ['10.22', '6.44', '5.81', '4.31'],
    7,
    20,
    'Before the 20-kN-m couple is applied to the beam, there is a gap d₀ = 4.25 mm between the beam and the support at B. The beam is a W200 x 22.5 (I = 20 x 10⁶ mm⁴) shape with E = 200 GPa.',
    true
  ),
];

/** Section: INFLUENCE LINE FOR BEAMS — items 61–89. */
export const TOS_IL_BEAMS: TopicQuestion[] = [
  ilBeam(
    61,
    'Determine the maximum reaction (kN) at A.',
    ['65.4', '64.8', '44.8', '43.0'],
    7,
    21,
    'The beam is subjected to a uniform dead load of 1.2 kN/m and a single live load of 40 kN. Assume A is a pin, and B is a roller.',
    true
  ),
  ilBeam(
    62,
    'Determine the maximum positive shear (kN) at C.',
    ['20.0', '21.2', '40.0', '20.6'],
    7,
    21,
    'The beam is subjected to a uniform dead load of 1.2 kN/m and a single live load of 40 kN. Assume A is a pin, and B is a roller.',
    true
  ),
  ilBeam(
    63,
    'Determine the maximum moment (kN-m) created at C.',
    ['20.0', '37.6', '40.0', '42.4'],
    7,
    21,
    'The beam is subjected to a uniform dead load of 1.2 kN/m and a single live load of 40 kN. Assume A is a pin, and B is a roller.',
    true
  ),
  ilBeam(
    64,
    'Determine the maximum positive shears at point C in kN.',
    ['117.5', '137.5', '105.0', '87.5'],
    7,
    22,
    'The beam shown is subjected to a concentrated live load of 100 kN, a uniformly distributed live load of 50 kN/m, and a uniformly distributed dead load of 20 kN/m.',
    true
  ),
  ilBeam(
    65,
    'Determine the maximum positive bending moment at point C in kN-m.',
    ['760', '740', '460', '710'],
    7,
    22,
    'The beam shown is subjected to a concentrated live load of 100 kN, a uniformly distributed live load of 50 kN/m, and a uniformly distributed dead load of 20 kN/m.',
    true
  ),
  ilBeam(
    66,
    'Determine the maximum negative bending moment at point C in kN-m.',
    ['10', '170', '230', '290'],
    7,
    22,
    'The beam shown is subjected to a concentrated live load of 100 kN, a uniformly distributed live load of 50 kN/m, and a uniformly distributed dead load of 20 kN/m.',
    true
  ),
  ilBeam(
    67,
    'Determine the maximum positive shear (kN) at A due to uniform loads only.',
    ['133.5', '72.9', '75.2', '70.2'],
    7,
    23,
    'The beam shown carries the following loads: Concentrated live loads = 20 kN and 50 kN (1.5 m apart); Uniformly distributed live load = 32 kN/m; Uniformly distributed dead load = 15 kN/m.',
    true
  ),
  ilBeam(
    68,
    'Determine the maximum negative moment (kN-m) at C due to all loads.',
    ['23.5', '73.5', '43.5', '97.0'],
    8,
    23,
    'The beam shown carries the following loads: Concentrated live loads = 20 kN and 50 kN (1.5 m apart); Uniformly distributed live load = 32 kN/m; Uniformly distributed dead load = 15 kN/m.',
    true
  ),
  ilBeam(
    69,
    'Determine the absolute maximum moment (kN-m) due to concentrated live loads only.',
    ['59.3', '19.97', '42.0', '24.8'],
    8,
    23,
    'The beam shown carries the following loads: Concentrated live loads = 20 kN and 50 kN (1.5 m apart); Uniformly distributed live load = 32 kN/m; Uniformly distributed dead load = 15 kN/m.',
    true
  ),
  ilBeam(
    70,
    'Determine the maximum reaction (kN) due to a concentrated live load of 150 kN, a uniformly distributed live load of 50 kN/m, and a uniformly distributed dead load of 25 kN/m.',
    ['1230', '1393', '1211', '1191'],
    8,
    24,
    'A beam is supported as shown.',
    true
  ),
  ilBeam(
    71,
    'Determine the maximum positive moment (kN-m) at point C due to a concentrated live load of 150 kN, a uniformly distributed live load of 50 kN/m, and a uniformly distributed dead load of 25 kN/m.',
    ['2375', '2688', '3000', '1488'],
    8,
    24,
    'A beam is supported as shown.',
    true
  ),
  ilBeam(
    72,
    'Determine the absolute maximum positive moment (kN-m) in the beam due to moving concentrated loads 8 kN and 35 kN, 2 m apart.',
    ['217.8', '138.8', '271.6', '164.1'],
    8,
    24,
    'A beam is supported as shown.',
    true
  ),
  ilBeam(
    73,
    'Determine the maximum ordinate from the influence line for moment at point C.',
    ['2', '2.4', '-4.2', '-3.5'],
    8,
    25,
    'Draw the influence lines for the shear and bending moment at point C and the shears just to the left and just to the right of support D of the beam shown in the figure.',
    true
  ),
  ilBeam(
    74,
    'For the maximum shear just to the left of support D, what length (meters) of the beam should be applied with uniformly distributed load?',
    ['5.0', '17.0', '10.0', '12.0'],
    8,
    25,
    'Draw the influence lines for the shear and bending moment at point C and the shears just to the left and just to the right of support D of the beam shown in the figure.',
    true
  ),
  ilBeam(
    75,
    'For the maximum shear just to the right of support D, what length (meters) of the beam should be applied with uniformly distributed load?',
    ['12.0', '10.0', '7.0', '0'],
    8,
    25,
    'Draw the influence lines for the shear and bending moment at point C and the shears just to the left and just to the right of support D of the beam shown in the figure.',
    true
  ),
  ilBeam(
    76,
    'Determine the ordinate at point B from the influence line for vertical reaction at support A.',
    ['1.0', '0.5', '-1.0', '-0.5'],
    8,
    26,
    'Refer to the given figure.',
    true
  ),
  ilBeam(
    77,
    'Determine the maximum ordinate from the influence line for vertical reaction at support C.',
    ['1.0', '1.5', '2.0', '4.0'],
    8,
    26,
    'Refer to the given figure.',
    true
  ),
  ilBeam(
    78,
    'Determine the maximum ordinate from the influence line for bending moment at point B.',
    ['1.0', '-2.0', '1.0', '-2.0'],
    8,
    26,
    'Refer to the given figure.',
    true
  ),
  ilBeam(
    79,
    'Determine the maximum ordinate from the influence line for vertical reaction at support C.',
    ['1.00', '1.33', '1.50', '1.67'],
    8,
    27,
    'Draw the influence lines for the vertical reactions at supports of the beam shown in the figure.',
    true
  ),
  ilBeam(
    80,
    'For maximum vertical reaction at support E, what length (meters) of the beam should be applied with uniformly distributed load?',
    ['30.0', '12.0', '18.0', '24.0'],
    9,
    27,
    'Draw the influence lines for the vertical reactions at supports of the beam shown in the figure.',
    true
  ),
  ilBeam(
    81,
    'For maximum positive vertical shear at point B, what length (meters) of the beam should be applied with uniformly distributed load?',
    ['12', '18', '24', '6'],
    9,
    27,
    'Draw the influence lines for the vertical reactions at supports of the beam shown in the figure.',
    true
  ),
  ilBeam(
    82,
    'For maximum vertical reaction at support A, what length (meters) of the beam should be applied with uniformly distributed load?',
    ['8 m', '6 m', '10 m', '14 m'],
    9,
    28,
    'Draw the influence lines.',
    true
  ),
  ilBeam(
    83,
    'For maximum vertical reaction at support B, what length (meters) of the beam should be applied with uniformly distributed load?',
    ['20 m', '18 m', '28 m', '22 m'],
    9,
    28,
    'Draw the influence lines.',
    true
  ),
  ilBeam(
    84,
    'For maximum shear at midspan of AB, what length (meters) of the beam should be applied with uniformly distributed load?',
    ['4 m', '10 m', '18 m', '14 m'],
    9,
    28,
    'Draw the influence lines.',
    true
  ),
  ilBeam(
    85,
    'Determine the maximum vertical positive reaction at A.',
    ['27', '33', '30', '15'],
    9,
    29,
    'The beam supports a distributed live load of 2 kN/m and single concentrated load of 6 kN. The dead load is 4 kN/m.',
    true
  ),
  ilBeam(
    86,
    'Determine the maximum vertical positive reaction at C.',
    ['30', '36', '42', '48'],
    9,
    29,
    'The beam supports a distributed live load of 2 kN/m and single concentrated load of 6 kN. The dead load is 4 kN/m.',
    true
  ),
  ilBeam(
    87,
    'Determine the maximum ordinate from the influence line for reaction at point E.',
    ['1.00', '1.33', '1.67', '1.50'],
    9,
    30,
    'Refer to the given beam as shown.',
    true
  ),
  ilBeam(
    88,
    'Determine the maximum ordinate from the influence line for reaction at point A.',
    ['1.00', '1.33', '1.67', '1.50'],
    9,
    30,
    'Refer to the given beam as shown.',
    true
  ),
  ilBeam(
    89,
    'For the maximum reaction at support A, what length (meters) of the beam should be applied with uniformly distributed load?',
    ['2', '3', '4', '5'],
    9,
    30,
    'Refer to the given beam as shown.',
    true
  ),
];

const S31 =
  'A truss is provided as shown.';
const S32 =
  'The truss shown is subjected to a concentrated live load of 120 kN, a uniformly distributed live load of 28 kN/m, and a uniformly distributed dead load of 14 kN/m.';

/** Section: INFLUENCE LINE FOR TRUSSES — items 90–110. */
export const TOS_IL_TRUSSES: TopicQuestion[] = [
  ilTruss(
    90,
    'Determine the maximum ordinate of influence line for the reaction at support A.',
    ['1.0', '1.33', '0.67', '1.50'],
    9,
    31,
    S31,
    true
  ),
  ilTruss(
    91,
    'Determine the maximum ordinate of influence line for the axial force in the member EF.',
    ['1/2', '1/4', '8/9', '4/9'],
    10,
    31,
    S31,
    true
  ),
  ilTruss(
    92,
    'Determine the maximum ordinate of influence line for the axial force in the member BC.',
    ['0.5', '1.0', '0.25', '0.75'],
    10,
    31,
    S31,
    true
  ),
  ilTruss(
    93,
    'Determine the maximum ordinate of influence line for the axial force in the member BE.',
    ['0.42', '0.67', '0.33', '0.50'],
    10,
    31,
    S31,
    true
  ),
  ilTruss(
    94,
    'Determine the maximum tensile axial force in member BF due to a concentrated live load of 160 kN, a uniformly distributed live load of 56 kN/m, and a uniformly distributed dead load of 28 kN/m.',
    ['145.4', '238.3', '182.2', '119.2'],
    10,
    31,
    S31,
    true
  ),
  ilTruss(
    95,
    'Determine the maximum compressive axial force in member BF due to a concentrated live load of 160 kN, a uniformly distributed live load of 56 kN/m, and a uniformly distributed dead load of 28 kN/m.',
    ['145.4', '238.3', '182.2', '119.2'],
    10,
    31,
    S31,
    true
  ),
  ilTruss(
    96,
    'Determine the maximum compressive axial force in member CH.',
    ['271.1', '221.1', '84.4', '34.4'],
    10,
    32,
    S32,
    true
  ),
  ilTruss(
    97,
    'Determine the maximum tensile axial force in member CH.',
    ['271.1', '221.1', '84.4', '34.4'],
    10,
    32,
    S32,
    true
  ),
  ilTruss(
    98,
    'Determine the maximum axial force in member CD.',
    ['456 (C)', '372 (T)', '456 (T)', '372 (C)'],
    10,
    32,
    S32,
    true
  ),
  ilTruss(
    99,
    'Determine the maximum ordinate of influence line for the axial force in the member FG.',
    ['1.424', '1.667', '0.712', '1.521'],
    10,
    33,
    'Refer to the given truss below.',
    true
  ),
  ilTruss(
    100,
    'For maximum axial force of CF, what length (meters) of the beam should be applied with uniformly distributed load?',
    ['8.0', '6.0', '4.0', '10.0'],
    10,
    33,
    'Refer to the given truss below.',
    true
  ),
  ilTruss(
    101,
    'The truss shown is subjected to a uniformly distributed live load of 14 kN/m. Determine the maximum axial force (kN) in member CF.',
    ['29.9', '79.7', '46.7', '39.9'],
    10,
    33,
    'Refer to the given truss below.',
    true
  ),
  ilTruss(
    102,
    'Determine the maximum ordinate of influence line for the compressive axial force in member CJ.',
    ['0.417', '0.625', '0.556', '0.833'],
    10,
    34,
    'Construct the influence line of member. Load is applied only at the level of lower chord members.',
    true
  ),
  ilTruss(
    103,
    'Determine the maximum ordinate of influence line for the tensile axial force in member CJ.',
    ['0.417', '0.625', '0.556', '0.833'],
    10,
    34,
    'Construct the influence line of member. Load is applied only at the level of lower chord members.',
    true
  ),
  ilTruss(
    104,
    'Determine the maximum ordinate of influence line for the axial force in member CD.',
    ['1.50', '1.25', '1.33', '1.67'],
    10,
    34,
    'Construct the influence line of member. Load is applied only at the level of lower chord members.',
    true
  ),
  ilTruss(
    105,
    'Determine the maximum force (kN) that can be developed in member BC.',
    ['6.0', '12.0', '18.0', '9.0'],
    11,
    35,
    'The truss is subjected to a uniform live load of 3 kN/m that acts on the bridge deck along the bottom cord of the truss.',
    true
  ),
  ilTruss(
    106,
    'Determine the maximum tensile force (kN) that can be developed in member GD.',
    ['6.76', '5.79', '2.70', '3.09'],
    11,
    35,
    'The truss is subjected to a uniform live load of 3 kN/m that acts on the bridge deck along the bottom cord of the truss.',
    true
  ),
  ilTruss(
    107,
    'Determine the maximum compressive force (kN) that can be developed in member GD.',
    ['6.76', '5.79', '2.70', '3.09'],
    11,
    35,
    'The truss is subjected to a uniform live load of 3 kN/m that acts on the bridge deck along the bottom cord of the truss.',
    true
  ),
  ilTruss(
    108,
    'Determine the maximum ordinate of influence line for the axial force in the member KL.',
    ['-1.001', '-1.509', '-3.018', '-2.012'],
    11,
    36,
    'A truss is provided as shown. Given: h₁ = 3 m; h₂ = 2 m; s = 3 m',
    true
  ),
  ilTruss(
    109,
    'Determine the maximum ordinate of influence line for the axial force in the member CD.',
    ['-0.669', '-0.502', '+0.669', '+0.502'],
    11,
    36,
    'A truss is provided as shown. Given: h₁ = 3 m; h₂ = 2 m; s = 3 m',
    true
  ),
  ilTruss(
    110,
    'Determine the maximum ordinate of influence line for the axial force in the member DL.',
    ['1.500', '1.125', '1.000', '1.333'],
    11,
    36,
    'A truss is provided as shown. Given: h₁ = 3 m; h₂ = 2 m; s = 3 m',
    true
  ),
];

/** Section: ABSOLUTE MAXIMUM RESPONSE — items 111–121. */
export const TOS_ABS_MAX: TopicQuestion[] = [
  absMax(
    111,
    'Determine the maximum reaction (kN) at the right support located 16 m from A.',
    ['16.0', '14.0', '10.7', '9.3'],
    11,
    37,
    'A girder is subjected by a moving load which travels along the center of the bridge. Distance between the loads is 4m.',
    true
  ),
  absMax(
    112,
    'Determine the maximum downward reaction (kN) at A.',
    ['4.0', '5.0', '11.0', '8.0'],
    11,
    37,
    'A girder is subjected by a moving load which travels along the center of the bridge. Distance between the loads is 4m.',
    true
  ),
  absMax(
    113,
    'Determine the maximum positive shear (kN) at the splice C.',
    ['5.0', '4.0', '10.0', '8.0'],
    12,
    37,
    'A girder is subjected by a moving load which travels along the center of the bridge. Distance between the loads is 4m.',
    true
  ),
  absMax(
    114,
    'Determine the maximum positive moment (kN-m) at the splice C.',
    ['36', '32', '40', '30'],
    12,
    37,
    'A girder is subjected by a moving load which travels along the center of the bridge. Distance between the loads is 4m.',
    true
  ),
  absMax(
    115,
    'Determine the absolute maximum positive moment (kN-m) acting in the beam.',
    ['40.33', '64.22', '22.91', '33.33'],
    12,
    37,
    'A girder is subjected by a moving load which travels along the center of the bridge. Distance between the loads is 4m.',
    true
  ),
  absMax(
    116,
    'Determine the reaction (kN) at the front wheel.',
    ['39.24', '9.81', '6.54', '13.08'],
    12,
    38,
    'The truck has a mass of 2 Mg and a center of gravity at G as shown in the figure. The bridge has a length of 10 m.',
    true
  ),
  absMax(
    117,
    "Determine the absolute maximum moment (kN-m) developed in the simply supported bridge deck due to the truck's weight.",
    ['31.4', '39.7', '35.4', '49.5'],
    12,
    38,
    'The truck has a mass of 2 Mg and a center of gravity at G as shown in the figure. The bridge has a length of 10 m.',
    true
  ),
  absMax(
    118,
    "Determine the absolute maximum shear (kN) developed in the simply supported bridge deck due to the truck's weight.",
    ['17.7', '19.6', '15.6', '14.4'],
    12,
    38,
    'The truck has a mass of 2 Mg and a center of gravity at G as shown in the figure. The bridge has a length of 10 m.',
    true
  ),
  absMax(
    119,
    'Determine the maximum reaction (kN) at A.',
    ['14.3', '16.0', '15.1', '15.4'],
    12,
    39,
    'A girder is subjected to three moving loads as shown.',
    true
  ),
  absMax(
    120,
    'Determine the maximum positive shear (kN) at point C.',
    ['5.0', '6.4', '7.7', '10.4'],
    12,
    39,
    'A girder is subjected to three moving loads as shown.',
    true
  ),
  absMax(
    121,
    'Determine the maximum positive moment (kN-m) at point C.',
    ['26.5', '32', '25', '33.5'],
    12,
    39,
    'A girder is subjected to three moving loads as shown.',
    true
  ),
];

/** Section: INDETERMINATE STRUCTURES — items 122–154. */
export const TOS_INDETERMINATE: TopicQuestion[] = [
  indet(
    122,
    'Determine the moment reaction (kN-m) at A.',
    ['79.2', '67.5', '52.8', '158.4'],
    12,
    40,
    'Refer to the given figure. Given: w = 15 kN/m and L = 6.5 m',
    true
  ),
  indet(
    123,
    'Determine the maximum positive moment (kN-m).',
    ['37.9', '10.3', '44.6', '12.3'],
    12,
    40,
    'Refer to the given figure. Given: w = 15 kN/m and L = 6.5 m',
    true
  ),
  indet(
    124,
    'Determine the distance of point of inflection from A.',
    ['4.88', '2.44', '4.06', '1.63'],
    12,
    40,
    'Refer to the given figure. Given: w = 15 kN/m and L = 6.5 m',
    true
  ),
  indet(
    125,
    'Determine the maximum shear (kN) in the beam.',
    ['20', '40', '50', '30'],
    12,
    41,
    'Refer to the given figure. Given: w = 16 kN/m, L = 5 m, EI = 5 x 10¹² N-mm²',
    true
  ),
  indet(
    126,
    'Determine the distance (m) of point of inflection from point B.',
    ['3.12', '3.75', '1.88', '1.25'],
    12,
    41,
    'Refer to the given figure. Given: w = 16 kN/m, L = 5 m, EI = 5 x 10¹² N-mm²',
    true
  ),
  indet(
    127,
    'Determine its maximum deflection (mm).',
    ['6.7', '10.8', '2.4', '11.7'],
    12,
    41,
    'Refer to the given figure. Given: w = 16 kN/m, L = 5 m, EI = 5 x 10¹² N-mm²',
    true
  ),
  indet(
    128,
    'Determine the vertical reaction (kN) at the support A.',
    ['3.6', '4.2', '5.1', '3.2'],
    13,
    42,
    'Refer to the propped cantilever beam as shown. Given: w₁ = 4 kN/m; w₂ = 1.6 kN/m; L = 5 m',
    true
  ),
  indet(
    129,
    'Determine the moment reaction (kN-m) at support B.',
    ['11.8', '4.5', '9.0', '14.0'],
    13,
    42,
    'Refer to the propped cantilever beam as shown. Given: w₁ = 4 kN/m; w₂ = 1.6 kN/m; L = 5 m',
    true
  ),
  indet(
    130,
    'Determine the maximum positive moment (kN-m).',
    ['2.97', '3.42', '3.91', '4.56'],
    13,
    42,
    'Refer to the propped cantilever beam as shown. Given: w₁ = 4 kN/m; w₂ = 1.6 kN/m; L = 5 m',
    true
  ),
  indet(
    131,
    'Determine the moment reaction (kN-m) at support A.',
    ['115.2', '50.4', '57.6', '34.5'],
    13,
    43,
    'Refer to the given beam. Given: w = 24 kN/m; L = 6 m. Hint: 7wL²/60 and 8wL³/60',
    true
  ),
  indet(
    132,
    'Determine the vertical reaction (kN) at support A.',
    ['14.4', '15.6', '56.4', '57.6'],
    13,
    43,
    'Refer to the given beam. Given: w = 24 kN/m; L = 6 m. Hint: 7wL²/60 and 8wL³/60',
    true
  ),
  indet(
    133,
    'Determine the maximum deflection (mm) when EI = 69 x 10¹¹ N-mm².',
    ['2.68', '4.03', '12.77', '10.75'],
    13,
    43,
    'Refer to the given beam. Given: w = 24 kN/m; L = 6 m. Hint: 7wL²/60 and 8wL³/60',
    true
  ),
  indet(
    134,
    'Determine the tension (kN) in the cable.',
    ['67.5', '66.3', '68.8', '65.1'],
    13,
    44,
    'A beam is supported by a fixed support A and a cable BC, as shown. Given: E(beam) = E(cable) = 200 GPa',
    true
  ),
  indet(
    135,
    'Determine the moment reaction (kN-m) at A.',
    ['135.0', '142.4', '127.2', '149.4'],
    13,
    44,
    'A beam is supported by a fixed support A and a cable BC, as shown. Given: E(beam) = E(cable) = 200 GPa',
    true
  ),
  indet(
    136,
    'Determine the displacement (mm) at point B.',
    ['2.2', '2.9', '3.2', '1.9'],
    13,
    44,
    'A beam is supported by a fixed support A and a cable BC, as shown. Given: E(beam) = E(cable) = 200 GPa',
    true
  ),
  indet(
    137,
    'Determine the moment reaction (kN-m) at support B.',
    ['57.8', '54.0', '38.6', '96.3'],
    14,
    45,
    'A continuous beam is loaded as shown.',
    true
  ),
  indet(
    138,
    'Determine the vertical reaction (kN) at B.',
    ['35.4', '102.9', '83.5', '61.7'],
    14,
    45,
    'A continuous beam is loaded as shown.',
    true
  ),
  indet(
    139,
    'Determine the maximum positive moment (kN-m) within BC.',
    ['41.7', '19.7', '32.7', '69.4'],
    14,
    45,
    'A continuous beam is loaded as shown.',
    true
  ),
  indet(
    140,
    'Find the moment reaction (kN-m) at B.',
    ['64.7', '75.9', '70.3', '59.1'],
    14,
    46,
    'Refer to the given propped beam subjected to the concentrated loads as shown.',
    true
  ),
  indet(
    141,
    'Find the support reaction (kN) at A.',
    ['13.7', '14.4', '10.3', '15.1'],
    14,
    46,
    'Refer to the given propped beam subjected to the concentrated loads as shown.',
    true
  ),
  indet(
    142,
    'Find the support reaction (kN) at B.',
    ['40.3', '39.6', '43.7', '38.9'],
    14,
    46,
    'Refer to the given propped beam subjected to the concentrated loads as shown.',
    true
  ),
  indet(
    143,
    'Determine the moment reaction (kN-m), M(A) at left support.',
    ['63', '42', '154', '161'],
    14,
    47,
    'A fixed-end beam of length L is loaded by triangularly distributed load of maximum intensity q₀ at B. Given: q₀ = 35 kN/m; L = 6 m',
    true
  ),
  indet(
    144,
    'Determine the vertical reaction (kN), R(A) at right support.',
    ['87.5', '73.5', '31.5', '52.5'],
    14,
    47,
    'A fixed-end beam of length L is loaded by triangularly distributed load of maximum intensity q₀ at B. Given: q₀ = 35 kN/m; L = 6 m',
    true
  ),
  indet(
    145,
    'Determine the maximum positive moment (kN-m) in the beam.',
    ['203.9', '13.4', '111.0', '27.0'],
    14,
    47,
    'A fixed-end beam of length L is loaded by triangularly distributed load of maximum intensity q₀ at B. Given: q₀ = 35 kN/m; L = 6 m',
    true
  ),
  indet(
    146,
    'Determine the maximum moment (kN-m) in the beam.',
    ['64.8', '51.9', '58.3', '87.5'],
    14,
    48,
    'Refer to the beam with built-in ends as shown. Given: P = 35 kN; a = 2.5 m',
    true
  ),
  indet(
    147,
    'Determine the nearest location (meters) of point of inflection from the support.',
    ['1.85', '1.48', '1.67', '2.50'],
    14,
    48,
    'Refer to the beam with built-in ends as shown. Given: P = 35 kN; a = 2.5 m',
    true
  ),
  indet(
    148,
    'Determine the maximum deflection (mm). Use EI = 12 x 10¹² N-mm².',
    ['7.6', '9.5', '10.4', '13.3'],
    14,
    48,
    'Refer to the beam with built-in ends as shown. Given: P = 35 kN; a = 2.5 m',
    true
  ),
  indet(
    149,
    'Determine the moment (kN-m) at support A.',
    ['19.9', '23.2', '35.7', '32.4'],
    15,
    49,
    'Refer to the given fully restrained beam below. Given: AD = 2 m; DB = 3 m; BC = 6 m',
    true
  ),
  indet(
    150,
    'Determine the moment (kN-m) at support B.',
    ['104.7', '101.5', '111.3', '108.0'],
    15,
    49,
    'Refer to the given fully restrained beam below. Given: AD = 2 m; DB = 3 m; BC = 6 m',
    true
  ),
  indet(
    151,
    'Determine the moment (kN-m) at support C.',
    ['174.3', '171.0', '172.6', '169.4'],
    15,
    49,
    'Refer to the given fully restrained beam below. Given: AD = 2 m; DB = 3 m; BC = 6 m',
    true
  ),
  indet(
    152,
    'Determine the moment reaction (kN-m) at support B.',
    ['171.9', '343.8', '156.3', '137.5'],
    15,
    50,
    'A propped cantilever beam of length 2L with support at B is loaded by a uniformly distributed load with intensity q. Given: q = 55 kN/m; L = 2.5 m',
    true
  ),
  indet(
    153,
    'Determine the moment reaction (kN-m) at support A.',
    ['42.97', '128.9', '8.59', '171.8'],
    15,
    50,
    'A propped cantilever beam of length 2L with support at B is loaded by a uniformly distributed load with intensity q. Given: q = 55 kN/m; L = 2.5 m',
    true
  ),
  indet(
    154,
    'Determine the deflection at C.',
    ['2775.1/EI', '492.35/EI', '1253.25/EI', '778.8/EI'],
    15,
    50,
    'A propped cantilever beam of length 2L with support at B is loaded by a uniformly distributed load with intensity q. Given: q = 55 kN/m; L = 2.5 m',
    true
  ),
];
