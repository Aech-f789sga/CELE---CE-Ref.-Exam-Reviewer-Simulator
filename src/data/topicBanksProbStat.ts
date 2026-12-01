/**
 * Probability & Statistics — items 1–111, transcribed from the printed set.
 *
 * Source: Margallo's Buckling Review Center, "[PROBABILITY | STATISTICS]"
 * practice problems, 8 landscape spreads — 16 booklet pages, single column —
 * numbered straight through 1–111 and ending with a printed "--- END ---" on
 * page 15. Page 16 is blank apart from its header. Same series as the Basic
 * Math, Calculus, Statics, Fluid Mechanics, Physics, Strength and Hydraulics
 * banks, so it lives beside them and is drawn by the same "By topics" machinery.
 *
 * ## Key status
 *
 * **No answer key has been supplied for this booklet.** Every item is therefore
 * `keyPending` and nothing here is scored: the drill reports the sitting as
 * unscoreable rather than marking every answer wrong. The arithmetic that keeps
 * a pending item out of a score, a pass mark and the leaderboard lives in
 * `grading.ts`; `keyPending` is the only switch, and it is set here once per
 * item by the factory below.
 *
 * When the key arrives it is encoded as a letters-only array in this module,
 * the way `FLUID_KEY` and `HYD_KEY` already are, and the `keyPending` flag comes
 * off the topic definitions in `topicBanks.ts`. Nothing else changes.
 *
 * ## Sections
 *
 * The booklet prints exactly two headings, so the drill offers exactly two
 * topics. It would be easy to split PROBABILITY into counting, conditional
 * probability, binomial and normal — the content falls that way — but the
 * booklet does not, and a learner comparing this screen with the page in front
 * of them should find the same two names.
 *
 *   STATISTICS        1–11    ps-statistics
 *   PROBABILITY      12–111   ps-probability
 *
 * ## Figures
 *
 * 2 items read off a printed table or sketch — a grouped-frequency table,
 * a probability distribution, a normal curve. Each is reproduced as a panel cut
 * from its own page into `public/images/probastat/item-NNN.jpg`, because the
 * data a stem needs is in the table, not in the words around it. The panel is
 * the whole block, item number to option row, so nothing is lost to a trim.
 *
 * ## Notation
 *
 * The booklet prints sigma, mu and pi; those are kept as Greek rather than
 * spelled out. Subscripts are flattened (`sx`, `mu0`) because there is no
 * subscript glyph for them, and fractions stay flat (`251/256`) rather than
 * stacked. No LaTeX: these strings are rendered as plain text.
 */
import type { TopicQuestion } from './topicBanks';

/**
 * A panel cut from the scanned page for an item that carries a table or sketch.
 *
 * `figureSvg` is injected with `dangerouslySetInnerHTML`, so it must be HTML
 * rather than a bare path — handing it a URL renders the path as text.
 */
function psPanel(number: number, caption: string): string {
  const file = String(number).padStart(3, '0');
  return `<div class="flex flex-col items-center justify-center w-full py-2">
  <img
    src="/images/probastat/item-${file}.jpg"
    alt="Probability and Statistics — ${caption}"
    class="max-w-2xl w-auto h-auto object-contain rounded-lg bg-white p-2 shadow-sm border border-slate-200"
    loading="lazy"
  />
</div>`;
}

function makePsItem(topicId: string, category: string) {
  return (
    number: number,
    text: string,
    opts: [string, string, string, string],
    page: number,
    figure: boolean
  ): TopicQuestion => ({
    id: `ps-${String(number).padStart(3, '0')}`,
    number,
    pageNumber: page,
    subject: 'MSTC',
    year: 0,
    month: 'May',
    category,
    text,
    figureSvg: figure ? psPanel(number, `item ${number}`) : undefined,
    figureCaption: figure ? `Item ${number}` : undefined,
    options: opts.map((t, i) => ({ label: 'ABCD'[i] as 'A', text: t })),
    /*
     * Placeholder only. `keyPending` below is what stops this letter from ever
     * being compared against a learner's answer, so it is deliberately not a
     * guess at the right one.
     */
    correctAnswer: 'A',
    keyPending: true,
    topicId,
    solution: { summary: '', steps: [], finalAnswer: '' },
  });
}

const statistics = makePsItem('ps-statistics', 'Statistics');
const probability = makePsItem('ps-probability', 'Probability');


/** Section: STATISTICS. */
export const PS_STATISTICS: TopicQuestion[] = [
  statistics(1,
    'Suppose a large number of people take a test, and every single student gets exactly half of the answers right. In this case, the standard deviation is',
    ['equal to the mean', 'equal to the median', 'equal to zero', 'impossible to determine without more information'], 1, false),
  statistics(2,
    'A tabulation of cumulative absolute frequency values is useful in determining',
    ['the mode', 'the variance', 'the median', 'the mean'], 1, false),
  statistics(3,
    'Imagine that 11 people take a 10-question test. Suppose one student gets 10 correct answers, one gets 9 correct, one gets 8 correct, and so on, all the way down to one student getting none correct. What is the mean score, accurate to three decimal places?',
    ['4.545', '5.000', '5.500', 'not defined'], 1, false),
  statistics(4,
    'You take a random sample of ten car owners and ask them, “To the nearest year, how old is your current car?” Their responses are as follows: 0 years, 1 year, 2 years, 4 years, 8 years, 3 years, 10 years, 17 years, 2 years, 7 years. To the nearest year, what is the standard deviation of this sample?',
    ['5', '6', '7', '8'], 1, false),
  statistics(5,
    'Calculate the standard deviation for these speeds of city traffic: 10 km/hr, 15 km/hr, 35 km/hr, 40 km/hr, 30 km/hr. Express your answers in the proper units of measurement and round to the nearest whole number.',
    ['13', '14', '15', '16'], 1, false),
  statistics(6,
    'Calculate the sample variance for the following measurements of weights of apples: 7 oz, 6 oz, 5 oz, 6 oz, 9 oz. Express your answers in the proper units of measurement and round to the nearest tenth.',
    ['3.2', '1.2', '2.3', '4.3'], 1, false),
  statistics(7,
    'Which of the following data sets has a mean of 15 and standard deviation of 0?',
    ['0, 15, 30', '15, 15, 15', '0, 0, 0', 'no data set'], 2, false),
  statistics(8,
    'Consider a data set consisting of 43 different numbers.',
    ['If the smallest data value is decreased by one unit, then the sample mean will decrease and the sample median will decrease.', 'If the smallest data value is decreased by one unit, then the sample mean will decrease and the sample median will stay the same.', 'If the smallest data value is decreased by one unit, then the sample mean will stay the same and the sample median will decrease.', 'If the smallest data value is decreased by one unit, then the sample mean will stay the same and the sample median will stay the same.'], 2, false),
  statistics(9,
    'Consider the data set 7, 9, 14, 15, 22. The sample standard deviation is:',
    ['5.86', '5.88', '5.90', '5.92'], 2, false),
  statistics(10,
    'Compute the sample standard deviation of the following grouped data.',
    ['5.366', '5.377', '5.388', '5.399'], 2, true),
  statistics(11,
    'A student receives hour-test grades of 86, 92, 68, and 75, a final exam grade of 82, and a project grade of 88. Find the weighted mean if each hour-test counts for 15% of his grade, the final exam counts for 30%, and the project counts for 10%.',
    ['85.11', '81.55', '80.55', '88.11'], 2, false),
];


/** Section: PROBABILITY. */
export const PS_PROBABILITY: TopicQuestion[] = [
  probability(12,
    'A person can select eight different colors for an automobile body, five different colors for the interior, and white or black sidewall tires. How many different color combinations are there for the automobile?',
    ['70', '80', '90', '100'], 2, false),
  probability(13,
    'How many different types of identification cards consisting of 4 letters can be made from the first five letters of the alphabet if repetitions are allowed?',
    ['625', '265', '562', '655'], 2, false),
  probability(14,
    'A license plate consists of 2 letters and 3 digits. How many different plates can be made if repetitions are permitted?',
    ['676,000', '677,000', '767,000', '766,000'], 3, false),
  probability(15,
    'In how many ways can a large retail store select 3 sites on which to build a new store if it has 12 sites to choose from?',
    ['220', '222', '200', '202'], 3, false),
  probability(16,
    'In how many ways can a nurse select three patients from 8 patients to visit in the next hour? The order of visitation is important.',
    ['366', '363', '333', '336'], 3, false),
  probability(17,
    'In how many ways can a committee of 3 elementary school teachers be selected from a school district which has 8 elementary school teachers?',
    ['54', '52', '56', '58'], 3, false),
  probability(18,
    'In a box of 10 calculators, one is defective. In how many ways can four calculators be selected if the defective calculator is included in the group?',
    ['81', '84', '83', '82'], 3, false),
  probability(19,
    'How many different signals using 6 flags can be made if 3 are red, 2 are blue, and 1 is white?',
    ['60', '55', '50', '45'], 3, false),
  probability(20,
    'How many different types of identification cards consisting of 4 letters can be made from the first 5 letters of the alphabet if repetitions are not allowed?',
    ['100', '105', '110', '120'], 3, false),
  probability(21,
    'In how many ways can Mary select two friends to go to a movie with if she has 7 friends to choose from?',
    ['20', '21', '22', '23'], 3, false),
  probability(22,
    'A committee consists of 10 members. How many ways are there of selecting, from this group, a chair, vice-chair, and secretary? Assume that no person can fill more than one position.',
    ['710', '730', '720', '740'], 3, false),
  probability(23,
    'A company has 15 applicants to interview, and 3 are to be invited on each day of the working week. In how many ways can the applicants be scheduled?',
    ['168,168,000', '186,168,000', '188,168,000', '166,168,000'], 3, false),
  probability(24,
    'How many license plates can be made using two different letters followed by four different digits if the first digit cannot be 0 and the letter O is not used?',
    ['1,814,400', '2,419,200', '3,888,000', '2,721,600'], 4, false),
  probability(25,
    'How many lines are determined by 8 points if no 3 points lie on a straight line?',
    ['28', '27', '26', '25'], 4, false),
  probability(26,
    'In how many ways can 2 men, 4 women, 3 boys, and 3 girls be selected from 6 men, 8 women, 4 boys and 5 girls if a particular man and woman must be selected?',
    ['6,000', '8,000', '7,000', '9,000'], 4, false),
  probability(27,
    'A box contains a $1 bill, a $2 bill, a $5 bill, a $10 bill, and a $20 bill. A person selects a bill at random. Find the probability that the bill selected is of an odd denomination.',
    ['1/5', '2/5', '3/5', '4/5'], 4, false),
  probability(28,
    'A single die is rolled. Find the probability that the number shown on the face is greater than 2.',
    ['1/3', '3/4', '2/3', '1/2'], 4, false),
  probability(29,
    'Two coins are tossed. Find the probability of getting at least one head.',
    ['1/2', '3/4', '1/4', '2/3'], 4, false),
  probability(30,
    'On a roulette wheel there are 38 sectors. Of these sectors, 18 are red, 18 are black, and 2 are green. When the wheel is spun, find the probability that the ball will land on red.',
    ['9/19', '10/19', '11/19', '12/19'], 4, false),
  probability(31,
    'Six women and three men are employed in a real estate office. If a person is selected at random to get lunch for the group, find the probability that the person is a man.',
    ['2/3', '1/3', '1/2', '3/4'], 4, false),
  probability(32,
    'In a sample of 50 people, 19 had type O blood, 22 had type A blood, 7 had type B blood, and 2 had type AB blood. If a person is selected at random, find the probability that the person has neither type A nor type O blood.',
    ['41/50', '9/50', '13/50', '37/50'], 4, false),
  probability(33,
    'In a classroom of 36 students, 8 were liberal arts majors and 7 were history majors. If a student is selected at random, find the probability that the student is neither a liberal arts nor a history major.',
    ['5/12', '5/17', '12/17', '7/12'], 5, false),
  probability(34,
    'A recent survey found that 74% of those questioned get some of the news from the Internet. If a person is selected at random, find the probability that the person does not get any news from the Internet.',
    ['0.46', '0.16', '0.36', '0.26'], 5, false),
  probability(35,
    'A box contains a $1 bill, a $5 bill, and a $10 bill. Two bills are selected in succession with replacement. Find the probability that the total amount of money selected is Greater than $10.',
    ['5/9', '4/9', '6/9', '7/9'], 5, false),
  probability(36,
    'Consider a sample space for the genders of the children in a family consisting of 3 children. Assume the genders are equiprobable. Find the probability of At least two boys.',
    ['1/3', '2/3', '1/2', '1/4'], 5, false),
  probability(37,
    'A box contains a white marble (W), a blue marble (B), and a green marble (G). Two marbles are selected without replacement. Find the probability that one marble is white.',
    ['1/3', '1/2', '2/3', '3/4'], 5, false),
  probability(38,
    'A coin is tossed and a die is rolled. Find the probability that the coin falls heads up or that there is a 4 on the die.',
    ['7/12', '6/12', '5/12', '8/12'], 5, false),
  probability(39,
    'In a psychology class, there are 15 sophomores and 18 juniors. Six of the sophomores are males and 10 of the juniors are males. If a student is selected at random, find the probability that the student is a sophomore or a female.',
    ['10/33', '13/33', '23/33', '20/33'], 5, false),
  probability(40,
    'The probabilities that a typist makes 0, 1, 2, 3, 4, 5, or 6 mistakes on a page are, respectively. 0.05, 0.1, 0.3, 0.25, 0.15, 0.1, and 0.05. Find the probability that the typist makes an even number of mistakes.',
    ['0.50', '0.55', '0.60', '0.65'], 5, false),
  probability(41,
    'It is known that 60% of adults favor capitalism punishment. Find the probability that on a jury of twelve members there will be a tie.',
    ['0.117', '0.711', '0.771', '0.177'], 5, false),
  probability(42,
    'The number of passengers in a car on a freeway has the following probability function. Find the expected number of passengers in a car.',
    ['2.1', '2.2', '1.2', '1.1'], 6, true),
  probability(43,
    'A petroleum company exploring for oil has decided to drill two wells, one after the other. The probability of striking oil in the first well is 0.2. Given that the first attempt is successful, the probability of striking oil on the second attempt is 0.8. What is the probability of striking oil in both wells?',
    ['0.15', '0.16', '0.17', '0.18'], 6, false),
  probability(44,
    'The probability that a plane arrives at the airport before 11:00 AM is 0.7. The probability that a passenger leaving from downtown by bus arrives at the airport by 11:00 AM is 0.6. Find the probability that the plane arrives by 11:00 AM and the passenger arrives after 11:00 AM.',
    ['0.22', '0.82', '0.28', '0.88'], 6, false),
  probability(45,
    'A nuclear power plant has a fail-safe mechanism consisting of six protective devices that function independently. The probabilities of failure for the six devices are 0.3, 0.2, 0.2, 0.2, 0.1, and 0.1. If an accident will take place if all the devices fail, find the probability of an accident.',
    ['0.000024', '0.000022', '0.000044', '0.000042'], 6, false),
  probability(46,
    'On a true-false test, the probability that a student knows the answer to a question is 0.7. If she knows the answer, she checks the correct answer; otherwise, she answers the question by flipping a fair coin. Given that she answers the question correctly, what is the probability that she knew the answer?',
    ['0.842', '0.428', '0.824', '0.482'], 6, false),
  probability(47,
    'From six married couples, five people are selected at random. Find the probability of selecting two men and three women.',
    ['0.397', '0.379', '0.793', '0.739'], 6, false),
  probability(48,
    'Past records have led a bank to believe that the probability that a customer opens a savings account is 0.4, the probability that a customer opens a checking account is 0.7, and the probability that a customer opens a savings and a checking account is 0.25. What is the probability that a customer will open neither a savings account nor a checking account?',
    ['0.11', '0.51', '0.55', '0.15'], 6, false),
  probability(49,
    'A card is drawn from a deck, then replaced, and a second card is drawn. Find the probability that two kings are selected.',
    ['1/169', '1/196', '1/166', '1/199'], 7, false),
  probability(50,
    'In a study, there are 8 guinea pigs; 5 are black and 3 are white. If 2 pigs are selected without replacement, find the probability that both are white.',
    ['1/28', '3/28', '5/28', '7/28'], 7, false),
  probability(51,
    'In a classroom there are 8 freshmen and 6 sophomores. If three students are selected at random for a class project, find the probability that all 3 are freshmen.',
    ['11/13', '3/13', '2/13', '10/13'], 7, false),
  probability(52,
    'A box contains 12 calculators of which 5 are defective. If two calculators are selected without replacement, find the probability that both are good.',
    ['7/22', '15/22', '5/22', '17/22'], 7, false),
  probability(53,
    'When two dice are rolled, find the probability that one die is a 6 given that the sum of the spots is 8.',
    ['3/5', '1/5', '4/5', '2/5'], 7, false),
  probability(54,
    'Two coins are tossed. Find the probability of getting two tails if it is known that one of the coins is a tail.',
    ['1/2', '2/3', '1/3', '1/4'], 7, false),
  probability(55,
    'Suppose an urn contains 8 balls. Find the number of ordered samples of size 3 with replacement.',
    ['425', '512', '336', '297'], 7, false),
  probability(56,
    'Three light bulbs are chosen at random from 15 bulbs of which 5 are defective. Find the probability p that at least one is defective.',
    ['24/91', '45/91', '67/91', '80/91'], 7, false),
  probability(57,
    'A point is selected at random inside a circle. Find the probability p that the point is closer to the center of the circle than to its circumference.',
    ['2/3', '1/3', '1/2', '1/4'], 7, false),
  probability(58,
    'The probability that a family visits the Sand Crab Water Park and the Rainbow Gardens Amusement Park is 0.20. The probability that a family visits the Rainbow Gardens Amusement Park is 0.80. Find the probability that a family visits the Sand Crab Water Park if it is known that they have already visited Rainbow Gardens Amusement Park.',
    ['0.52', '0.25', '0.55', '0.22'], 8, false),
  probability(59,
    'In a certain town, 40% of the people have brown hair, 25% have brown eyes, and 15% have both brown hair and brown eyes. A person is selected at random from the town. If he has brown eyes, what is the probability that he does not have brown hair?',
    ['1/5', '2/5', '3/5', '4/5'], 8, false),
  probability(60,
    'In a certain college, 25% of the boys and 10% of the girls are studying mathematics. The girls constitute 60% of the student body. If a student is selected at random and is studying mathematics, determine the probability that the student is a girl.',
    ['5/8', '3/8', '7/8', '1/8'], 8, false),
  probability(61,
    'A class has 10 boys and 5 girls. Three students are selected from the class at random, one after the other. Find the probability that the first two are boys and the third is a girl,',
    ['15/91', '19/91', '15/51', '19/51'], 8, false),
  probability(62,
    'In a box of 12 shirts there are 5 defective ones. If 5 shirts are sold at random, find the probability that exactly two are defective.',
    ['0.442', '0.424', '0.224', '0.242'], 8, false),
  probability(63,
    'A basketball player makes three-fourths of his free throws. Assume each shot is independent of another shot. Find the probability that he makes the next four free throws.',
    ['0.4163', '0.6134', '0.3164', '0.1463'], 8, false),
  probability(64,
    'A box contains 4 red marbles and 2 white marbles. A marble is drawn and replaced four times. Find the probability of getting exactly 3 red marbles and one white marble.',
    ['0.195', '0.295', '0.395', '0.495'], 8, false),
  probability(65,
    'A committee has 8 male members and 12 female members. Choose 5 representatives in this committee at random and find the probability that at least 3 of the 5 representatives are females.',
    ['0.8307', '0.7038', '0.3078', '0.0387'], 8, false),
  probability(66,
    'Approximately 0.4% of the people in the United States are living with HIV infection. Modern HIV testing is highly accurate. The HIV screening detects 99.7% of the people who have HIV and shows a negative result for 98.5% of the people who do not have HIV. Suppose a person had a positive test result. What is the probability that the individual has HIV infection?',
    ['0.31', '0.41', '0.51', '0.21'], 9, false),
  probability(67,
    'A manufacturer has the following quality control check at the end of a production line: If at least eight of ten randomly picked articles meet all specifications, the whole shipment is approved. If, in reality, 85% of a particular shipment meet all specifications, what is the probability that the shipment will make it through the control check?',
    ['0.820', '0.802', '0.280', '0.208'], 9, false),
  probability(68,
    'Suppose that, in a certain part of the world, in any 50-year period the probability of a major plague is .39, the probability of a major famine is .52, and the probability of both a plague and a famine is .15. What is the probability of a famine given that there is a plague?',
    ['0.538', '0.835', '0.385', '0.853'], 9, false),
  probability(69,
    'On the average, how many times must a die be thrown until one gets a 6?',
    ['5', '6', '7', '12'], 9, false),
  probability(70,
    'There is a 4% probability that the plane used for a commercial flight has technical problems, and this causes a delay in the flight. If there are no technical problems with the plane, then there is still a 33% probability that the flight is delayed due to all other reasons. What is the probability that the flight is delayed?',
    ['0.5683', '0.3568', '0.6835', '0.8356'], 9, false),
  probability(71,
    'If a fair die is rolled five times, what is the probability that the numbers obtained are all even numbers?',
    ['1/36', '1/40', '1/32', '1/28'], 9, false),
  probability(72,
    'A company\'s revenue is considerably below expectation with probability 0.08, is slightly below expectation with probability 0.19, exactly meets expectation with probability 0.26, is slightly above expectation with probability 0.36, and is considerably above expectation with probability 0.11. What is the probability that the company\'s revenue is not below expectation?',
    ['0.77', '0.33', '0.37', '0.73'], 9, false),
  probability(73,
    'An experiment has three outcomes, I, II, and III. If outcome I is twice as likely as outcome II, and outcome II is three times as likely as outcome III, what is the probability of outcome I?',
    ['0.6', '0.3', '0.1', '0.8'], 10, false),
  probability(74,
    'An advertising campaign is canceled before launch with probability 0.10, is launched but canceled early with probability 0.18, is launched and runs its targeted length with probability 0.43, and is launched and is extended beyond its targeted length with probability 0.29. What is the probability that the advertising campaign is launched?',
    ['0.72', '0.83', '0.90', '0.64'], 10, false),
  probability(75,
    'A car repair can be performed either on time or late and either satisfactorily or unsatisfactorily. The probability of a repair being on time and satisfactory is 0.26. The probability of a repair being on time is 0.74. The probability of a repair being satisfactory is 0.41. What is the probability of a repair being late and unsatisfactory?',
    ['0.11', '0.21', '0.31', '0.41'], 10, false),
  probability(76,
    'A box contains 40 batteries, 5 of which have low lifetimes, 30 of which have average lifetimes, and 5 of which have high lifetimes. A consumer requires 8 batteries to run an appliance and randomly selects them all from the box. What is the probability that among the 8 batteries fitted into the consumer\'s appliance, there are exactly 2 low, 4 average and 2 high lifetimes batteries?',
    ['0.0365', '0.0536', '0.0356', '0.0563'], 10, false),
  probability(77,
    'There are 17 broken lightbulbs in a box of 100 lightbulbs. A random sample of 3 lightbulbs is chosen without replacement. What is the probability that the sample contains no more than 1 broken lightbulb?',
    ['0.629', '0.692', '0.962', '0.926'], 10, false),
  probability(78,
    'In a batch of 20 tires, 2 are known to be defective. If 4 tires are chosen at random, find the probability that all 4 tires are good.',
    ['12/19', '10/19', '9/19', '7/19'], 10, false),
  probability(79,
    'A student takes a 5-question true-false quiz. Since the student has not studied, he decides to flip a coin to determine the answers. What is the probability that the student guesses exactly 3 out of 5 correctly?',
    ['0.2135', '0.3125', '0.1235', '0.1325'], 11, false),
  probability(80,
    'A circuit has 6 breakers. The probability that each breaker will fail is 0.1. If the circuit is activated, find the probability that exactly two breakers will fail. Each breaker is independent of any other breaker.',
    ['0.09842', '0.08942', '0.09942', '0.8842'], 11, false),
  probability(81,
    'Eight coins are tossed; find the probability of getting exactly 3 heads.',
    ['0.28175', '0.21875', '0.12875', '0.18275'], 11, false),
  probability(82,
    'Investments are made in ten companies, and for each company there is a probability of 0.65 that the investment will deliver a profit. What is the probability that at least half of the investments will deliver a profit?',
    ['0.950', '0.509', '0.590', '0.905'], 11, false),
  probability(83,
    'Investments are made in ten companies, and for each company there is a probability of 0.65 that the investment will deliver a profit. What is the probability that at least half of the investments will deliver a profit?',
    ['0.950', '0.509', '0.590', '0.905'], 11, false),
  probability(84,
    'When a company receives an order, there is a probability of 0.42 that its value is over $1000. What is the probability that exactly four out of the next seven orders will be valued at over $1000?',
    ['0.212', '0.232', '0.252', '0.272'], 11, false),
  probability(85,
    'A certain multiple-choice test has 20 questions, each of which has four choices, only one of which is correct. If a student were to guess every answer, what is the probability of getting 10 correct?',
    ['0.02099', '0.00299', '0.00992', '0.09092'], 11, false),
  probability(86,
    'In a certain college, 4% of the men and 1% of the women are taller than 6 feet. Furthermore, 60% of the students are women. Now if a student is selected at random and is taller than 6 feet, what is the probability that the student is a woman?',
    ['5/11', '3/11', '8/11', '6/11'], 11, false),
  probability(87,
    'Team A has probability 2/3 of winning whenever it plays. If A plays 4 games, find the probability that A wins more than half of the games.',
    ['11/27', '13/27', '16/27', '14/27'], 11, false),
  probability(88,
    'A machine produces a total of 12,000 bolts a day, which are on the average 3% defective. Find the probability that out of 600 bolts chosen at random, 12 will be defective.',
    ['0.0374', '0.0347', '0.0437', '0.0473'], 12, false),
  probability(89,
    'A family has 6 children. Find the probability P that there are fewer boys than girls. Assume that the probability of any particular child being a boy is 1/2.',
    ['5/16', '11/32', '5/32', '11/16'], 12, false),
  probability(90,
    'The probabilities that an office will receive, in a half-hour period, 0, 1, 2, 3, 4, or 5 calls are 0.05, 0.1, 0.25, 0.3, 0.1, and 0.2, respectively. Find the probability that in a half-hour period more than two calls will be received.',
    ['0.5', '0.6', '0.7', '0.8'], 12, false),
  probability(91,
    'A survey of adults who go out once a week showed 60% choose a movie, 30% choose dinner and a play, and 10% go shopping. If 10 people are selected, find the probability that 5 will go to a movie, 4 will go to dinner and a play, and one will go shopping.\nHint: (n!/a!b!c!) (pᵃ)(qᵇ)(rᶜ)',
    ['0.09367', '0.07936', '0.03679', '0.06793'], 12, false),
  probability(92,
    'At a swimming pool snack bar, the probabilities that a person buys one item, two items, or three items are 0.3, 0.4, and 0.3. If six people are selected at random, find the probability that 2 will buy one item, 3 will buy two items, and 1 will buy three items.\nHint: (n!/a!b!c!) (pᵃ)(qᵇ)(rᶜ)',
    ['0.10368', '0.13068', '0.16308', '0.18360'], 12, false),
  probability(93,
    'Suppose the scores on an examination are normally distributed with mean 76 and standard deviation 15. The top 15% of the students receive A\'s and the bottom 10% receive F\'s. Find the minimum score to receive an A.',
    ['90', '92', '94', '96'], 12, false),
  probability(94,
    'To qualify to attend a fire academy, an applicant must take a written exam. If the mean of all test scores is 80 and the standard deviation is 5, find the probability that a randomly selected applicant scores between 75 and 95. Assume the test scores are normally distributed.',
    ['0.48', '0.84', '0.88', '0.44'], 12, false),
  probability(95,
    'The average time it takes an emergency service to respond to calls in a certain municipality is 13 minutes. If the standard deviation is 3 minutes, find the probability that for a randomly selected call, the service takes less than 10 minutes. Assume the times are normally distributed.',
    ['0.11', '0.61', '0.16', '0.66'], 13, false),
  probability(96,
    'If the measure of systolic blood pressure is normally distributed with a mean of 120 and a standard deviation of 10, find the probability that a randomly selected person will have a systolic blood pressure below 140. Assume systolic blood pressure is normally distributed.',
    ['0.90', '0.93', '0.95', '0.98'], 13, false),
  probability(97,
    'If an automobile gets an average of 25 miles per gallon on a trip and the standard deviation is 2 miles per gallon, find the probability that on a randomly selected trip, the automobile will get between 21 and 29 miles per gallon. Assume the variable is normally distributed.',
    ['0.95', '0.90', '0.93', '0.98'], 13, false),
  probability(98,
    'If adult Americans spent on average $60 per year for books and the standard deviation of the variable is $5, find the probability that a randomly selected adult spent between $50 and $65 last year on books. Assume the variable is normally distributed.',
    ['0.28', '0.82', '0.22', '0.88'], 13, false),
  probability(99,
    'Is your breathing rate normal? Actually, there is no standard breathing rate for humans. It can vary from as low as 4 breaths per minute to as high as 70 or 75 for a person engaged in strenuous exercise. Suppose that the resting breathing rates for college-age students have a relative frequency distribution that is mound-shaped, with a mean equal to 12 and a standard deviation of 2.3 breaths per minute. What fraction of all students would have breathing rates is more than 18.9 or less than 5.1 breaths per minute?',
    ['0.22%', '0.77%', '0.27%', '0.72%'], 13, false),
  probability(100,
    'Suppose that the average height of adult males in a particular locality is 70 inches with a standard deviation of 2.5 inches. If the distribution is normal, the middle 95% of males are between what two heights?',
    ['61.5 to 79.4 in', '61.5 to 74.9 in', '65.1 to 79.4 in', '65.1 to 74.9 in'], 13, false),
  probability(101,
    'Suppose a certain mechanical component produced by a company has a width that is normally distributed with a mean μ = 2600 and a standard deviation σ = 0.6. What proportion of the components have a width outside the range 2599 to 2601?',
    ['0.0569', '0.0956', '0.0695', '0.0609'], 14, false),
  probability(102,
    'A company manufactures concrete blocks that are used for construction purposes. Suppose that the weights of the individual concrete blocks are normally distributed with a mean value of μ = 11.0 kg and a standard deviation of σ = 0.3 kg. The probability that a concrete block weighs less than 10.5 kg is',
    ['0.0574', '0.0457', '0.0475', '0.0547'], 14, false),
  probability(103,
    'Suppose the heights H of 800 students are normally distributed with mean 66 inches and standard deviation 5 inches. Find the number N of students with heights between 65 and 70 inches.',
    ['294', '249', '492', '429'], 14, false),
  probability(104,
    'A company receives on average 9 calls every time it airs its commercial. Find the probability of getting 20 calls if the commercial is aired four times a day.\nHint: Use Poisson Distribution\ne⁻ᵘ uˣ/x!',
    ['0.0013', '0.0031', '0.0024', '0.0042'], 14, false),
  probability(105,
    'A trucking firm experiences breakdowns for its trucks on the average of 3 per week. Find the probability that for a given week 5 trucks will experience breakdowns.\nHint: Use Poisson Distribution\ne⁻ᵘ uˣ/x!',
    ['0.011', '0.101', '0.110', '0.001'], 14, false),
  probability(106,
    'The local weather forecaster says “no rain” and his record is 2/3 accuracy of prediction. But the Federal Meteorological Service predicts rain and their record is 3/4. With no other data available, what is the chance of rain?',
    ['2/5', '3/5', '1/5', '4/5'], 14, false),
  probability(107,
    'All the members of a fraternity play basketball white all but one play ice hockey; yet the number of possible basketball teams (5 members) is the same as the number of possible ice hockey teams (6 members). Assuming there are enough members to for either type of team, how many are in the fraternity?',
    ['15', '10', '12', '13'], 14, false),
  probability(108,
    'There are three families, each with two sons and two daughters. In how many ways can all these young people be married?',
    ['80', '90', '70', '60'], 15, false),
  probability(109,
    'A coin is so unbalance that you are likely to get two heads in two successive throws as you are to get tails in one. What is the probability of getting heads in a single throw?',
    ['0.681', '0.861', '0.816', '0.618'], 15, false),
  probability(110,
    'Assume that a depth charge has a probability of 1/2 of sinking a submarine, 1/4 of damage and 1/4 missing. Assume also that two damaging explosions sink the sub. What is that probability that 4 depth charge will sink the sub?',
    ['251/256', '215/256', '251/265', '215/265'], 15, false),
  probability(111,
    'If a chord is selected at random on a fixed circle, what is the probability that its length exceeds the radius of the circle?',
    ['1/3', '2/3', '1/2', '2/5'], 15, false),
];
