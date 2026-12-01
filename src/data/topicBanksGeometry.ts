import { makeBmItem } from './basicMathItems';
import type { TopicQuestion } from './topicBanks';

const q = makeBmItem('bm-geometry', 'Geometry', 'bm-geo');

export const BM_GEOMETRY: TopicQuestion[] = [
  q(
    192,
    'Find the sum of the interior angles of a regular octagon.',
    ['1080°', '900°', '1260°', '720°'],
    17
  ),
  q(
    193,
    'Two chords intersect inside a circle. The segments of the first chord are 4 cm and 9 cm. If one segment of the second chord is 6 cm, find the length of the other segment.',
    ['4 cm', '5 cm', '6 cm', '8 cm'],
    17
  ),
  q(
    194,
    'Find the area of a rhombus whose diagonals measure 12 m and 16 m.',
    ['48 m²', '80 m²', '96 m²', '192 m²'],
    18
  ),
  q(
    195,
    'A sector of a circle of radius 12 cm has a central angle of $60^\\circ$. Find the area of the sector.',
    ['75.40 cm²', '37.70 cm²', '150.80 cm²', '12.57 cm²'],
    18
  ),
  q(
    196,
    'Find the volume of a right circular cone of base radius 6 cm and height 10 cm.',
    ['188.50 cm³', '376.99 cm³', '1130.97 cm³', '753.98 cm³'],
    19
  ),
  q(
    197,
    'Find the distance between the points $(-2, 5)$ and $(4, -3)$.',
    ['6', '8', '10', '14'],
    20
  ),
  q(
    198,
    'Find the equation of the line passing through $(2, 3)$ and perpendicular to $2x + y = 5$.',
    ['2x + y - 7 = 0', 'x + 2y - 8 = 0', '2x - y - 1 = 0', 'x - 2y + 4 = 0'],
    21
  ),
  q(
    199,
    'Find the center and radius of the circle $x^2 + y^2 - 6x + 4y - 12 = 0$.',
    ['(-3, 2), r = 5', '(3, -2), r = 5', '(3, -2), r = 25', '(6, -4), r = 5'],
    22
  ),
  q(
    200,
    'Find the total surface area of a cube whose volume is $64\\text{ cm}^3$.',
    ['64 cm²', '96 cm²', '48 cm²', '128 cm²'],
    22
  ),
  q(
    201,
    'Find the coordinates of the focus of the parabola $y^2 = 12x$.',
    ['(0, 3)', '(6, 0)', '(3, 0)', '(12, 0)'],
    23
  ),
];
