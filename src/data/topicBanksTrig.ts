import { makeBmItem } from './basicMathItems';
import type { TopicQuestion } from './topicBanks';

const q = makeBmItem('bm-trig', 'Trigonometry', 'bm-trig');

export const BM_TRIG: TopicQuestion[] = [
  q(
    126,
    'Convert $\\frac{5\\pi}{12}$ radians to degrees.',
    ['75°', '60°', '80°', '105°'],
    11
  ),
  q(
    127,
    'If $\\sin\\theta = \\frac{5}{13}$ and $\\theta$ is in Quadrant II, find $\\cos\\theta$.',
    ['12/13', '5/12', '-5/12', '-12/13'],
    11
  ),
  q(
    128,
    'Evaluate $\\sin 75^\\circ \\cos 15^\\circ + \\cos 75^\\circ \\sin 15^\\circ$.',
    ['0', '1', '1/2', '√3/2'],
    12
  ),
  q(
    129,
    'Simplify the trigonometric expression $(\\sec^2 x - 1)\\cot^2 x$.',
    ['0', 'sin²x', '1', 'sec²x'],
    12
  ),
  q(
    130,
    'In triangle $ABC$, $a = 10\\text{ m}$, $b = 10\\text{ m}$, and angle $C = 60^\\circ$. Find the length of side $c$.',
    ['10 m', '12 m', '14.14 m', '17.32 m'],
    13
  ),
  q(
    131,
    'From a point on level ground 40 m from the base of a vertical tower, the angle of elevation of the top is $30^\\circ$. Find the height of the tower.',
    ['20.00 m', '23.09 m', '34.64 m', '46.19 m'],
    13
  ),
  q(
    132,
    'What is the period of $y = 3\\sin\\left(4x - \\frac{\\pi}{2}\\right)$?',
    ['π/4', 'π/2', 'π', '2π'],
    14
  ),
  q(
    133,
    'Solve for $x \\in [0^\\circ, 90^\\circ]$ if $2\\cos(2x) = 1$.',
    ['15°', '22.5°', '30°', '60°'],
    14
  ),
  q(
    134,
    'Find the area of a triangle with sides $a = 7\\text{ cm}$, $b = 10\\text{ cm}$, and included angle $C = 30^\\circ$.',
    ['17.5 cm²', '30.3 cm²', '35.0 cm²', '70.0 cm²'],
    15
  ),
  q(
    135,
    'If $\\tan\\theta = \\frac{3}{4}$ and $\\theta$ is acute, find $\\sin(2\\theta)$.',
    ['7/25', '12/25', '18/25', '24/25'],
    15
  ),
];
