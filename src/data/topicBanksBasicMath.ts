import { makeBmItem } from './basicMathItems';
import type { TopicQuestion } from './topicBanks';

const q = makeBmItem('bm-algebra', 'Algebra', 'bm-alg');

export const BM_ALGEBRA: TopicQuestion[] = [
  q(
    1,
    'Solve for $x$ in the linear equation $3(2x - 4) + 5 = 2(x + 3) + 7$.',
    ['5', '4', '6', '3'],
    1
  ),
  q(
    2,
    'If $f(x) = 2x^2 - 3x + 4$, evaluate $f(3) - f(-1)$.',
    ['2', '4', '6', '8'],
    1
  ),
  q(
    3,
    'Find the sum of the roots of the quadratic equation $3x^2 - 12x + 7 = 0$.',
    ['7/3', '4', '-4', '12'],
    1
  ),
  q(
    4,
    'Find the 10th term of the arithmetic progression $3, 7, 11, 15, \\dots$',
    ['35', '37', '39', '43'],
    2
  ),
  q(
    5,
    'Find the sum of the infinite geometric series $12 + 4 + \\frac{4}{3} + \\frac{4}{9} + \\dots$',
    ['18', '16', '20', '24'],
    2
  ),
  q(
    6,
    'Solve for $x$: $\\log_2(x - 1) + \\log_2(x + 1) = 3$.',
    ['2', '4', '5', '3'],
    3
  ),
  q(
    7,
    'Pipe A can fill a tank in 6 hours and Pipe B can fill it in 4 hours. Working together, how long will both pipes take to fill the tank?',
    ['2.0 hr', '2.2 hr', '2.4 hr', '3.0 hr'],
    3
  ),
  q(
    8,
    'How many liters of a 30% salt solution must be mixed with 20 liters of a 15% salt solution to obtain a 20% salt solution?',
    ['6 L', '8 L', '10 L', '12 L'],
    4
  ),
  q(
    9,
    'Find the coefficient of the $x^3$ term in the binomial expansion of $(x + 2)^5$.',
    ['40', '20', '80', '10'],
    4
  ),
  q(
    10,
    'Mary is 3 times as old as John. In 6 years, Mary will be twice as old as John. How old is John now?',
    ['4 years', '5 years', '6 years', '8 years'],
    5
  ),
  q(
    11,
    'If $y$ varies directly as $x^2$ and inversely as $z$, and $y = 12$ when $x = 2$ and $z = 3$, find $y$ when $x = 3$ and $z = 9$.',
    ['9', '6', '12', '18'],
    5
  ),
  q(
    12,
    'Find the remainder when $P(x) = x^3 - 4x^2 + 5x - 2$ is divided by $x - 3$.',
    ['0', '2', '4', '6'],
    6
  ),
];
