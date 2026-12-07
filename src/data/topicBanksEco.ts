/**
 * Engineering Economics — items 1–85, transcribed from the printed set.
 *
 * Source: Margallo's Buckling Review Center, "[ENGINEERING ECONOMY]" practice
 * problems, 9 landscape spreads at 1008×612 pt — two columns per page, numbered
 * straight through 1–85 and ending with a printed "--- END ---" on page 9. The
 * running foot names the board area it belongs to ("APPLIED MATHEMATICS,
 * SURVEYING, PRINCIPLES OF TRANSPORTATION AND HIGHWAY ENGINEERING, CONSTRUCTION
 * MANAGEMENT AND METHODS"), which is MSTC, so that is the `boardArea` every
 * topic carries.
 *
 * ## Key status
 *
 * Keyed. The booklet's own printed key — "[ENGINEERING ECONOMY] / ANSWER KEY",
 * one page, items 1–85 in five columns — is encoded in `ECO_KEY` below,
 * indexed by item number. Every item is therefore scorable and nothing in this
 * module sets `keyPending`.
 *
 * The key is letters only; the booklet prints no worked solutions, so
 * `solution` says exactly that rather than inventing a derivation for an answer
 * we only know the letter of.
 *
 * ## Sections
 *
 * The booklet prints exactly five headings, so the drill offers exactly five
 * topics — no finer split into nominal/effective rate, perpetuity, sinking fund
 * or annual worth, even though the content falls that way. A learner comparing
 * this screen with the page in front of them should find the same five names.
 *
 *   SIMPLE AND COMPOUND INTEREST    1–20   eco-interest
 *   ANNUITY AND GRADIENT           21–54   eco-annuity
 *   DEPRECIATION                   55–62   eco-depreciation
 *   PW, FW, EUAS/EUAC              63–78   eco-worth
 *   B/C RATIO                      79–85   eco-bc-ratio
 *
 * The ANNUITY heading sits at the top of page 2's right column, halfway through
 * the page, and DEPRECIATION, PW/FW and B/C RATIO each start mid-column too —
 * the booklet does not give a section a fresh page.
 *
 * ## Figures
 *
 * One item, 77, reads off a printed table (two lease locations, four rows), so
 * the table is reproduced as a panel cut from its page into
 * `public/images/eco/item-077.jpg`. The panel is the whole block, header rule to
 * bottom rule, so no row can be lost to a trim. Items 71, 79 and 81 print their
 * givens as a stack of lines rather than a table; those stay as text, with the
 * line breaks preserved, because there is no grid to reproduce.
 *
 * ## Editorial notes
 *
 * Transcription is literal, including the booklet's own slips, because a learner
 * checking an item against the page must find the page:
 *
 * - Item 23 prints the same value ($13256.69) for both c and d.
 * - Item 64 says a used machine "costs $20 000" and also has "an annual
 *   maintenance cost of $20 000"; the answer choices only reconcile with a much
 *   larger first cost.
 * - Item 57 prints "P 10,00,000" and item 58 "P 10,00,000" — the Indian-style
 *   grouping, not a typo of ours.
 * - Item 84 reads "annual use estimated at P400,000", which is almost certainly
 *   "annual upkeep" in the original.
 * - Item 82 prints option b as ".842", with no leading zero.
 * - Item 7 asks "By how much is (ii) better than (i)?" — the parentheticals are
 *   the booklet's, and they are not a misprint of the OCR.
 */
import type { TopicQuestion } from './topicBanks';

/**
 * A panel cut from the scanned page for an item that carries a table.
 *
 * `figureSvg` is injected with `dangerouslySetInnerHTML`, so it must be HTML
 * rather than a bare path — handing it a URL renders the path as text.
 */
function ecoPanel(number: number, caption: string): string {
  const file = String(number).padStart(3, '0');
  return `<div class="flex flex-col items-center justify-center w-full py-2">
  <img
    src="/images/eco/item-${file}.jpg"
    alt="Engineering Economics — ${caption}"
    class="max-w-2xl w-auto h-auto object-contain rounded-lg bg-white p-2 shadow-sm border border-slate-200"
    loading="lazy"
  />
</div>`;
}

export const ECO_KEY: string[] = [
  'B', 'B', 'B', 'C', 'A', 'A', 'B', 'B', 'C', 'C',
  'B', 'C', 'A', 'B', 'D', 'A', 'B', 'C', 'A', 'A',
  'D', 'C', 'C', 'A', 'A', 'C', 'D', 'C', 'B', 'A',
  'B', 'C', 'B', 'D', 'B', 'D', 'B', 'C', 'A', 'D',
  'B', 'B', 'C', 'C', 'B', 'A', 'D', 'B', 'D', 'C',
  'A', 'C', 'A', 'B', 'A', 'C', 'C', 'D', 'B', 'B',
  'A', 'C', 'A', 'B', 'C', 'A', 'D', 'C', 'B', 'D',
  'C', 'D', 'C', 'D', 'A', 'C', 'B', 'D', 'B', 'D',
  'C', 'B', 'B', 'C', 'D',
];

function makeEcoItem(topicId: string, category: string) {
  /**
   * Escape the dollar signs.
   *
   * `MathView` reads `$...$` as inline math, and this booklet is priced in
   * dollars, so a stem quoting two amounts ("$6000 ... $500") would otherwise
   * be swallowed by KaTeX as one math span — the words between the amounts
   * disappear from the screen. `\$` is the escape the splitter already honours;
   * escaping here rather than in the strings keeps the transcriptions readable
   * and diffable against the page.
   */
  const esc = (s: string) => s.replace(/\$/g, '\\$');

  return (
    number: number,
    text: string,
    opts: [string, string, string, string],
    page: number,
    figure: boolean
  ): TopicQuestion => ({
    id: `eco-${String(number).padStart(3, '0')}`,
    number,
    pageNumber: page,
    subject: 'MSTC',
    year: 0,
    month: 'May',
    category,
    text: esc(text),
    figureSvg: figure ? ecoPanel(number, `item ${number}`) : undefined,
    figureCaption: figure ? `Item ${number}` : undefined,
    options: opts.map((t, i) => ({ label: 'ABCD'[i] as 'A', text: esc(t) })),
    /*
     * `ECO_KEY` is complete for 1–85. A new item outside that range has no key,
     * and silently inheriting the `'A'` fallback would score it wrongly —
     * extend the array with the printed letter first.
     */
    correctAnswer: (ECO_KEY[number - 1] ?? 'A') as 'A' | 'B' | 'C' | 'D',
    topicId,
    solution: {
      summary: 'Printed key only — this booklet carries no worked solutions.',
      steps: [],
      finalAnswer: ECO_KEY[number - 1] ?? '',
    },
  });
}

const interest = makeEcoItem('eco-interest', 'Simple and Compound Interest');
const annuity = makeEcoItem('eco-annuity', 'Annuity and Gradient');
const depreciation = makeEcoItem('eco-depreciation', 'Depreciation');
const worth = makeEcoItem('eco-worth', 'PW, FW, EUAS/EUAC');
const benefitCost = makeEcoItem('eco-bc-ratio', 'B/C Ratio');

/** Section: SIMPLE AND COMPOUND INTEREST. */
export const ECO_INTEREST: TopicQuestion[] = [
  interest(1,
    'What is the annual rate of interest if P265 is earned in four months on an investment of P15,000?',
    ['4.2%', '5.3%', '6.1%', '3.0%'], 1, false),
  interest(2,
    'The ABC Company deposited $100,000 in a bank account on June 15 and withdrew a total of $115,000 exactly one year later. Compute the annual interest rate which the ABC Company was paid.',
    ['10%', '15%', '12%', '17%'], 1, false),
  interest(3,
    'Determine the principal that would have to be invested to provide $200 of simple interest income at the end of two years if the annual interest rate is 9%',
    ['$2222.22', '$1111.11', '$3333.33', '$4444.44'], 1, false),
  interest(4,
    'Suppose that the interest rate is 10% per year, compounded annually. What is the minimum amount of money that would have to be invested for a two-year period in order to earn $300 in interest?',
    ['$1248.57', '$1578.42', '$1428.57', '$1758.42'], 1, false),
  interest(5,
    'How long would it take for an investor to double his money at 10% interest per year, compounded annually?',
    ['7.27 yrs', '8.27 yrs', '9.27 yrs', '6.27 yrs'], 1, false),
  interest(6,
    'Let the inflation rate be 6% per year. If a person deposits $50,000 in a bank account at 9% per annum simple interest for 10 years, will this effectively protect the purchasing power of the original principal?',
    ['Yes', 'No', "Can't Determine", 'Insufficient Data'], 1, false),
  interest(7,
    'Mr. Doe borrowed $1000 from his bank at 8% per year, compounded annually. He can (i) repay the $1000 together with the interest at the end of 3 years, or (ii) pay the interest at the end of each year and repay the $1000 at the end of 3 years. By how much is (ii) better than (i)?',
    ['$17.19', '$19.71', '$18.61', '$16.18'], 1, false),
  interest(8,
    'A student borrows $3000 from his uncle in order to finish school. His uncle agrees to charge him simple interest at the rate of 5 1/2 % per year. Suppose the student waits two years and then repays the entire loan. How much will he have to repay?',
    ['$2,220', '$3,330', '$5,550', '$4,440'], 1, false),
  interest(9,
    'Compare the interest earned from an investment of $1000 for 15 years at 10% per annum simple interest, with the amount of interest that could be earned if these funds were invested for 15 years at 10% per year, compounded annually.',
    ['$2,677.5', '$3,677.5', '$1,677.5', '$4,677.5'], 1, false),
  interest(10,
    'Suppose that the interest rate is 10% per year, compounded annually. What is the minimum amount of money that would have to be invested for a two-year period in order to earn $300 in interest?',
    ['$1248.57', '$1578.24', '$1428.57', '$1758.24'], 1, false),
  interest(11,
    'What is the effective annual interest rate if the nominal interest rate is 6%, compounded monthly?',
    ['6.8761%', '6.1678%', '7.1668%', '7.8661%'], 1, false),
  interest(12,
    'What amount of money is equivalent to receiving $8000 three years from today, if the interest rate is 8% per year, compounded semiannually?',
    ['$6,223.52', '$5,322.62', '$6,322.52', '$5,223.62'], 1, false),
  interest(13,
    'How much money must be deposited in a savings account each month to accumulate $12 000 at the end of 5 years, if the bank pays interest at the rate of 6% per year, compounded monthly?',
    ['$171.99', '$117.99', '$199.71', '$119.71'], 1, false),
  interest(14,
    'A man wishes his son to receive P200, 000 ten years from now. What amount should he invest if it will earn interest of 10% compounded annually during the first 5 years and 12% compounded quarterly during the next 5 years?',
    ['P67,578.8', 'P68,757.8', 'P65,787.8', 'P67,875.8'], 1, false),
  interest(15,
    'Suppose that $2000 is invested now, $2500 is invested two years from now, and $1200 is invested four years from now, all at 8% per year, compounded continuously. What will be the total amount 10 years from now?',
    ['$13111.57', '$15731.11', '$17531.11', '$11,131.57'], 1, false),
  interest(16,
    'The First National Bank advertises it will pay $3869.70 in cash at the end of 20 years to anyone who deposits $1000. Federal Savings, a competitor, advertises that it pays 10% per year, compounded annually, on all deposits left one year or more. Which bank is paying the higher interest rate, and by how much?',
    ['Federal Savings, by 3%', 'First National Bank, by 3%', 'Federal Savings, by 5%', 'First National Bank, by 5%'], 1, false),
  interest(17,
    "A person wishes to have a future sum of Php 100,000 for his son's education after 10 years from now. What is the single-payment that he should deposit now so that he gets the desired amount after 10 years? The bank gives 15% interest rate compounded annually.",
    ['P27,420', 'P24,720', 'P27,720', 'P24,420'], 2, false),
  interest(18,
    'A company in Texas will "buy" inheritances before they are actually received. If you will receive $20,000 when a rich aunt dies, how much would you accept now for this future inheritance? Money is worth 8% to you, and you "guesstimate" that your aunt will live 6 more years.',
    ['$16.2K', '$12.2K', '$12.60K', '$16.6K'], 2, false),
  interest(19,
    'A man deposits P50, 000 in a bank account at 6% compounded monthly for 5 years. If the inflation rate of 6.5% per year continues for this period, will this effectively protect the purchasing power of the original principal?',
    ['P49,225.0', 'P42,259.0', 'P42,592.0', 'P45,922.0'], 2, false),
  interest(20,
    'Mr. Doe is trying to decide whether to put his money in the XYZ Bank or the ABC Bank. The XYZ Bank pays 6% per annum interest, compounded annually; the ABC Bank pays 5% per annum interest, compounded quarterly. Mr. Doe expects to keep his money in the bank for 5 years. Which bank should he select?',
    [
      'He should choose XYZ, which offers the greater return per dollar of 1.3382',
      'He should choose XYZ, which offers the greater return per dollar of 1.3823',
      'He should choose ABC, which offers the greater return per dollar of 1.8233',
      'He should choose ABC, which offers the greater return per dollar of 1.2338',
    ], 2, false),
];

/** Section: ANNUITY AND GRADIENT. */
export const ECO_ANNUITY: TopicQuestion[] = [
  annuity(21,
    'Find the principal of a loan in which the interest rate is 1.5% per month, payable monthly, and in which the borrower has just made the first monthly interest payment of $50.',
    ['$2222.22', '$1111.11', '$4444.44', '$3333.33'], 2, false),
  annuity(22,
    'On the first day of the year, a man deposits $1000 in a bank at 8% per year, compounded annually. He withdraws $80.00 at the end of the first year, $90.00 at the end of the second year, and the remaining balance at the end of the third year. How much does he withdraw at the end of the third year?',
    ['$1609.19', '$1960.19', '$1069.19', '$1196.19'], 2, false),
  annuity(23,
    'A new machine is expected to cost $6000 and have a life of 5 years. Maintenance costs will be $1500 the first year, $1700 the second year, $1900 the third year, $2100 the fourth year, and $2300 the fifth year. To pay for the machine, how much should be budgeted and deposited in a fund that earns 9% per year, compounded annually?',
    ['$12356.69', '$16523.69', '$13256.69', '$13256.69'], 2, false),
  annuity(24,
    'Ms. Brown deposits $750 in a savings account at the beginning of each year, starting now, for the next 10 years. If the bank pays 7%, per year, compounded annually, how much money will Ms. Brown have accumulated by the end of the 10th year?',
    ['$11,087.7', '$11,870.7', '$10,187.7', '$10,871.7'], 2, false),
  annuity(25,
    'How much money must initially be deposited in a savings account paying 5% per year, compounded annually, to provide for ten annual withdrawals that start at $6000 and decrease by $500 each year?',
    ['$30,504.2', '$35,004.2', '$30,054.2', '$35,400.2'], 2, false),
  annuity(26,
    'A man has deposited $50 000 in a retirement income plan with a local bank. This bank pays 9% per year, compounded annually, on such deposits. What is the maximum amount the man can withdraw at the end of each year and still have the funds last for 12 years?',
    ['$5,982.5', '$4,982.5', '$6,982.5', '$7,982.5'], 2, false),
  annuity(27,
    'Slick Oil Company is considering the purchase of a new machine that will last 5 years and cost $50 000; maintenance will cost $6000 the first year, decreasing by $1000 each year to $2000 the fifth year. If the interest rate is 8% per year, compounded annually, how much money should the company set aside for this machine?',
    ['$65,583.8', '$55,583.8', '$56,583.8', '$66,583.8'], 2, false),
  annuity(28,
    'An engineer wishes to purchase an $80 000 home by making a down payment of $20 000 and borrowing the remaining $60 000, which he will repay on a monthly basis over the next 30 years. If the bank charges interest at the rate of 9 1/2 % per year, compounded monthly, how much money must the engineer repay each month?',
    ['$540.51', '$405.51', '$504.51', '$450.51'], 3, false),
  annuity(29,
    'Frank is trying to determine whether or not he can afford to borrow $10000 for 2 years. The bank charges 1% per month on the unpaid balance. Frank wants to repay the loan in 24 equal monthly installments, but feels he cannot pay more than $450 per month. Can he afford the loan?',
    ['Yes', 'No', 'Insufficient Data', 'No comment'], 3, false),
  annuity(30,
    'Mr. Williams deposits $200 in the bank at the beginning of each quarter. If the bank pays 6% compounded quarterly, how much money will Mr. Williams have accumulated at the end of 12 years?',
    ['$14,122', '$14,221', '$12,144', '$12,441'], 3, false),
  annuity(31,
    'A person borrows $5000 for 3 years, to be repaid in 36 equal monthly installments. The interest rate is 10% per year, compounded continuously. How much money must be repaid at the end of each month?',
    ['$116.43', '$161.43', '$143.16', '$134.16'], 3, false),
  annuity(32,
    'A series of 10 annual payments of $2000 is equivalent to two equal payments, one at the end of 15 years and the other at the end of 20 years. The interest rate is 8%, compounded annually. What is the amount of the two equal payments?',
    ['$23,531.1', '$32,531.1', '$25,331.1', '$35,231.1'], 3, false),
  annuity(33,
    'A person is considering entering into an agreement with an investment company to deposit $1000 into a special account at the end of the first year, $1100 at the end of the second year, etc, increasing by $100 each year. At the end of 15 years the person would be able to withdraw a lump sum of $36 000. At what rate would the person earn interest, if the interest was compounded annually?',
    ['4.55%', '5.54%', '3.36%', '6.33%'], 3, false),
  annuity(34,
    "On the day of his son's birth, a father decided to establish a fund for the boy's college education. The father wants the son to be able to withdraw $4000 from the fund on his 18th birthday, again on his 19th birthday, again on his 20th birthday, and again on his 21st birthday. If the fund earns interest at 9% per year, compounded quarterly, how much should the father deposit at the end of each year, up through the 17th year?",
    ['$383.41', '$438.31', '$483.31', '$338.41'], 3, false),
  annuity(35,
    'Mr. Frank is planning for a 25-year retirement period, during which he wants to withdraw a portion of his savings at the end of each year. He plans to withdraw $10 000 at the end of the first year, and to then increase the amount of the withdrawal by $1000 each year (to offset inflation). How much money should he have in his savings account at the start of his retirement period in order to achieve these goals, if the bank pays 9% per year, compounded quarterly?',
    ['$196,740', '$169,740', '$174,960', '$147,960'], 3, false),
  annuity(36,
    'A recent engineering graduate intends to purchase a new car. He plans to pay $2000 down and to finance the balance over a 4-year period. The maximum amount that he can repay each month is $200. What is the most expensive car that he can afford, assuming an interest rate of 12% per year, compounded monthly?',
    ['$9955', '$5599', '$5959', '$9595'], 3, false),
  annuity(37,
    'A consulting firm has a continuous cash inflow of $5 million a year. If this money is accumulated in an account that earns 13.50% per year, compounded continuously, how much money ($) will have accumulated after 7 years?',
    ['$52.85 M', '$58.25 M', '$55.28 M', '$52.58 M'], 3, false),
  annuity(38,
    "A mine is for sale. A mining engineer estimates that, at current production levels, the mine will yield an annual net income of $80000 for 15 years, after which the mineral will be exhausted. If an investor's MARR is 15%, what is the maximum amount he can bid on this property?",
    ['$476,760', '$466,760', '$467,760', '$477,760'], 3, false),
  annuity(39,
    'The ABD Company is building a new plant, whose equipment maintenance costs are expected to be $500 the first year, $150 the second year, $200 the third year, $250 the fourth year, etc., increasing by $50 per year through the 10th year. The plant is expected to have a 10-year life. Assuming the interest rate is 8%, compounded annually, how much should the company plan to set aside now in order to pay for the maintenance?',
    ['$2340.20', '$2430.2', '$3240.2', '$3420.2'], 4, false),
  annuity(40,
    'The ABC Company has contracted to make the following payments: $10,000 immediately; $1000 at the end of year 1; $1500 at the end of year 2; $2000 at the end of year 3; $2500 at the end of year 4; $3000 at the end of year 5. What fixed amount of money should the company plan to set aside each year, at 8% interest per year, compounded annually, in order to make the above payments?',
    ['$4274.82', '$4742.82', '$4824.82', '$4427.82'], 4, false),
  annuity(41,
    'Suppose that someone deposits $2500 in a savings account at the end of each year for the next 15 years. How much money will the person have by the end of the 15th year if the bank pays 6 3/4%, per year, compounded annually?',
    ['$66,126', '$61,626', '$61,126', '$66,626'], 4, false),
  annuity(42,
    'Machine A will save $5000 per year for 6 years; machine B will save $6000 per year for 5 years. If the interest rate is 10%, compounded annually, do these two machines have equal future values at the end of the sixth year?',
    ['Yes', 'No', 'Maybe', 'This time'], 4, false),
  annuity(43,
    'Assuming that money earns 10% a year, which would be the better arrangement for leasing an electron microscope: (1) paying a deposit of $100 000, to be returned at the end of the lease period; or (2) paying $10 000 a year for as long as the device is kept?',
    ['Option 1', 'Option 2', 'Both Options', "Can't do this anymore"], 4, false),
  annuity(44,
    'A company has to replace a present facility after 15 years at an outlay of Php 500,000. It plans to deposit an equal amount at the end of every year for the next 15 years at an interest rate of 18% compounded annually. Find the equivalent amount that must be deposited at the end of every year for the next 15 years.',
    ['Php 7,200', 'Php 6,200', 'Php 8,200', 'Php 9,200'], 4, false),
  annuity(45,
    'A person is planning for his retired life. He has 10 more years of service. He would like to deposit 20% of his salary, which is Php 4,000, at the end of the first year, and thereafter he wishes to deposit the amount with an annual increase of Php 500 for the next 9 years with an interest rate of 15%. Find the total amount at the end of the 10th year of the above series.',
    ['Php 116,562.25', 'Php 115,562.25', 'Php 117,562.25', 'Php 118,562.25'], 4, false),
  annuity(46,
    "Bob and Mary Johnson are expecting their first child. They have decided to deposit $1000 into a savings account that pays 6% interest compounded annually on the day the child is born. They will then deposit $1000 on each birthday through the child's 18th birthday. How much money will be in the account on the child's 19th birthday to finance a college education?",
    ['$35,786', '$57,863', '$78,635', '$86,357'], 4, false),
  annuity(47,
    'Nichols Electric expects to replace a $500,000 piece of equipment in 4 years. It plans to accumulate the necessary funds by making equal monthly deposits into a bank fund that earns 3/4% per month. What is the monthly deposit?',
    ['$7,700', '$9,700', '$6,700', '$8,700'], 4, false),
  annuity(48,
    'What is the present worth (at 8%) of an inheritance that begins at $8000 per year next year and then falls by $500 per year over its 16-year life?',
    ['$54,767', '$44,676', '$64,767', '$74,767'], 4, false),
  annuity(49,
    'What is the future worth of P600 deposited at the end of every month for 4 years if the interest rate is 12% compounded quarterly?',
    ['P31,664.0', 'P34,166.0', 'P36,416.0', 'P36,641.0'], 4, false),
  annuity(50,
    'An asphalt road requires no upkeep until the end of 2 years when P60, 000 will be needed for repairs. After this P90, 000 will be needed for repairs at the end of each year for the next 5 years, then P120, 000 at the end of each year for the next 5 years. If money is worth 14% compounded annually, what was the equivalent uniform annual cost for the 12-year period?',
    ['P75,924.8', 'P74,592.8', 'P79,245.8', 'P72,459.8'], 4, false),
  annuity(51,
    'A man wishes to provide a fund for his retirement such that from his 60th to 70th birthdays he will be able to withdraw equal sums of P18, 000 for his yearly expenses. He invests equal amount for his 41st to 59th birthdays in a fund earning 10% compounded annually. How much should each of these amounts be?',
    ['P2,285', 'P2,852', 'P2,528', 'P2,582'], 5, false),
  annuity(52,
    'An engineering technology group just purchased new CAD software for $5000 now and annual payments of $500 per year for 6 years starting 3 years from now for annual upgrades. What is the present worth of the payments if the interest rate is 8% per year?',
    ['$6160.98', '$6816.09', '$6981.60', '$6609.81'], 5, false),
  annuity(53,
    'The Highway Department expects the cost of maintenance for a piece of heavy construction equipment to be $5000 in year 1, to be $5500 in year 2, and to increase annually by $500 through year 10. At an interest rate of 10% per year, determine the present worth of 10 years of maintenance costs.',
    ['$42,169', '$41,692', '$46,921', '$49,216'], 5, false),
  annuity(54,
    'Dr. Anderson plans to make a series of gradient-type withdrawals from her savings account over a 10-year period, beginning at the end of the second year. What equal annual withdrawals would be equivalent to a withdrawal of $1000 at the end of the second year, $2000 at the end of the third year, . . . $9000 at the end of the 10th year, if the bank pays 9% per year, compounded annually?',
    ['$3,978.70', '$3,797.80', '$3,787.90', '$3,879.70'], 5, false),
];

/** Section: DEPRECIATION. */
export const ECO_DEPRECIATION: TopicQuestion[] = [
  depreciation(55,
    'An underwater camera is purchased for $1000; it has an expected life of 12 years, at the end of which the estimated salvage value is $730. Using straight-line depreciation, find the book value of the camera at the end of 8 years.',
    ['$420', '$240', '$200', '$400'], 5, false),
  depreciation(56,
    'A piece of equipment used in a business has a basis of $50,000 and is expected to have a $10,000 SV when replaced after 30,000 hours of use. Find BV after 10,000 hours of operation.',
    ['$46,667', '$26,667', '$36,667', '$16,667'], 5, false),
  depreciation(57,
    'A company has purchased a bus for its officers for P 10,00,000. The expected life of the bus is eight years. The salvage value of the bus at the end of its life is P 1,500,000. Using the sinking fund method of depreciation, find the book value at the end of the sixth year. Use i = 10%',
    ['$4.72 M', '$2.47 M', '$4.27 M', '$7.24 M'], 5, false),
  depreciation(58,
    'An automobile company has purchased a wheel alignment device for P 10,00,000. The device can be used for 15 years. The salvage value at the end of the life of the device is 10% of the purchase value. Find the following using the double declining balance method, determine the depreciation during the seventh year.',
    ['$5.33 M', '$4.33 M', '$7.33 M', '$6.33 M'], 5, false),
  depreciation(59,
    'Underwater electroacoustic transducers were purchased for use in SONAR applications. The equipment will be DDB depreciated over an expected life of 12 years. There is a first cost of $25,000 and an estimated salvage of $2500. Calculate the book value for Year 4.',
    ['10,254', '12,054', '15,420', '14,520'], 5, false),
  depreciation(60,
    'A company has purchased an equipment whose first cost is Php 100,000 with an estimated life of eight years. The estimated salvage value of the equipment at the end of its lifetime is Php 20,000. Find the book value for the 5th year using the sum-of-the-years-digits method of depreciation.',
    ['44,444.48', '33,333.36', '55,555.59', '22,222.21'], 5, false),
  depreciation(61,
    'A computer costs $9500, and its salvage value in 8 years is negligible. If the machine is sold for $3500 in year 5, how much of a gain or recaptured depreciation is there? Use SOYD.',
    ['$1917', '$1719', '$1197', '$1179'], 5, false),
  depreciation(62,
    'An industrial plant bought a generator set for 90,000. Other expenses including installation amounted to 10,000. The generator set is to have a life of 17 years with a salvage value at the end of life of 5,000. Determine the book value at the end of 13 years by the sinking fund method at 12%.',
    ['42,955', '45,295', '45,529', '49,552'], 5, false),
];

/** Section: PW, FW, EUAS/EUAC. */
export const ECO_WORTH: TopicQuestion[] = [
  worth(63,
    'A machine costs $30 000 to purchase and $12 000 per year to operate. The machine has a 10-year life and no salvage value. Determine the EUAC of this machine at annual interest rates of 5%.',
    ['$15,885.0', '$15,588.0', '$18,558.0', '$18,855.0'], 6, false),
  worth(64,
    'A used machine costs $20 000 to purchase. It has an annual maintenance cost of $20 000, a salvage value of $5000, and a 10-year life. If the interest rate is 10% per year, compounded annually, what is the present-worth cost of the machine?',
    ['$140,690', '$140,960', '$160,490', '$160,940'], 6, false),
  worth(65,
    'A machine which costs $100 000 when new has a lifetime of 15 years and a salvage value equal to 20% of its original cost. Determine the capital recovery for this machine, if the interest rate is 10% per year, compounded annually.',
    ['$15,217.6', '$17,516.2', '$12,517.6', '$16,751.2'], 6, false),
  worth(66,
    'The offshore design group at Bechtel just purchased upgraded CAD software for $5000 now and annual payments of $500 per year for 6 years starting 3 years from now for annual upgrades. What is the present worth in year 0 of the payments if the interest rate is 8% per year?',
    ['$6981.60', '$6189.60', '$8169.60', '$8961.60'], 6, false),
  worth(67,
    'An engineering company in Wyoming that owns 50 hectares of valuable land has decided to lease the mineral rights to a mining company. The primary objective is to obtain long-term income to finance ongoing projects 6 and 16 years from the present time. The engineering company makes a proposal to the mining company that it pay $20,000 per year for 20 years beginning 1 year from now, plus $10,000 six years from now and $15,000 sixteen years from now. If the mining company wants to pay off its lease immediately, how much should it pay now if the investment is to make 16% per year?',
    ['$142,075', '$175,024', '$157,024', '$124,075'], 6, false),
  worth(68,
    'The Haverty County Transportation Authority (HCTA) has just installed new software to charge and track toll fees. The director wants to know the total equivalent cost of all future costs incurred to purchase the software system. If the new system will be used for the indefinite future, find the equivalent cost ($) now, a CC value. The system has an installed cost of $150,000 and an additional cost of $50,000 after 10 years. The annual software maintenance contract cost is $5000 for the first 4 years and $8000 thereafter. In addition, there is expected to be a recurring major upgrade cost of $15,000 every 13 years. Assume that i = 5% per year for county funds.',
    ['$364,997', '$397,964', '$346,997', '$379,964'], 6, false),
  worth(69,
    'Lockheed Martin is increasing its booster thrust power in order to win more satellite launch contracts from European companies interested in opening up new global communications markets. A piece of earth-based tracking equipment is expected to require an investment of $13 million, with $8 million committed now and the remaining $5 million expended at the end of year 1 of the project. Annual operating costs for the system are expected to start the first year and continue at $0.9 million per year. The useful life of the tracker is 8 years with a salvage value of $0.5 million. Calculate the AW values for the system, if the corporate MARR is 12% per year.',
    ['$2.27 M', '$3.37 M', '$1.17 M', '$4.47 M'], 6, false),
  worth(70,
    'Novel Investment Ltd. accepts Php 10,000 at the end of every year for 20 years and pays the investor Php 800,000 at the end of the 20th year. Innovative Investment Ltd. accepts Php 10,000 at the end of every year for 20 years and pays the investor Php 1,500,000 at the end of the 25th year. Which is the best investment alternative? Use present worth base with i = 12%.',
    [
      "The present worth of Innovative Investment Ltd's plan is less than that of Novel Investment Ltd's plan. Therefore, Innovative Investment Ltd's plan is the best from investor's point of view.",
      "The present worth of Innovative Investment Ltd's plan is less than that of Novel Investment Ltd's plan. Therefore, Novel Investment Ltd's plan is the best from investor's point of view.",
      "The present worth of Innovative Investment Ltd's plan is more than that of Novel Investment Ltd's plan. Therefore, Novel Investment Ltd's plan is the best from investor's point of view.",
      "The present worth of Innovative Investment Ltd's plan is more than that of Novel Investment Ltd's plan. Therefore, Innovative Investment Ltd's plan is the best from investor's point of view.",
    ], 6, false),
  worth(71,
    'Hollingsworth Machine Group needs a new precision grinding wheel. If 12% is the acceptable return for Hollingsworth, determine the net present worth of one of the best alternatives.\nCost $80,000\nUseful life 5 years\nAnnual cost $12,000\nSalvage value $10,000',
    ['-$171.6K', '-$161.7K', '-$117.6K', '-$116.7K'], 7, false),
  worth(72,
    "The Shout Soap Company's annual revenues will be $320,000 for 15 years from its new soap, Rub-A-Dub-Dub. The soap requires an initial investment of $900,000. The annual expenses of manufacturing and selling the soap equal $73,500. Determine the EAW if the interest rate is 15%.",
    ['$69,200', '$96,200', '$62,900', '$92,600'], 7, false),
  worth(73,
    "A new roof will be needed for the civil engineering labs at the 30-year point of the labs' 50-year life. If the new roof will cost $140,000, what is the roof's EAC at i = 5%?",
    ['$1874', '$1674', '$1774', '$1974'], 7, false),
  worth(74,
    'The will of a wealthy philanthropist left P5, 000,000 to establish a perpetual charitable foundation. The foundation trustees decided to spend P1, 200,000 to provide facilities immediately and to provide P100, 000 of capital replacement at the end of each 5-year period. If the invested funds earned 12% per annum, what would be the year end amount available in perpetuity from the endowment for charitable purposes?',
    ['P459,402', 'P425,940', 'P402,594', 'P440,259'], 7, false),
  worth(75,
    'A contract has been signed to lease a building at P20,000 per year with an annual increase of P1,500 for 8 years. Payments are to be made at the end of each year, starting one year from now. The prevailing interest rate is 7%. What lump sum paid today would be equivalent to the 8-year lease-payment plan?',
    ['P147,609', 'P146,097', 'P140,976', 'P149,760'], 7, false),
  worth(76,
    'Boeing has purchased composite wing fixtures for the assembly of its new Dreamliner commercial airliner. Assume this system costs $3 million to install and an estimated $200,000 per year for all materials, operating, personnel, and maintenance costs. The expected life is 10 years. An engineer wants to estimate the total revenue requirement for each 6-month period that is necessary to recover the investment, interest, and annual costs. Find this semiannual A value if capital funds are evaluated at 8% per year compounded semiannually.',
    ['$377,818', '$387,781', '$318,778', '$378,187'], 7, false),
  worth(77,
    'A project engineer with EnvironCare is assigned to start up a new office in a city where a 6-year contract has been finalized to collect and analyze ozone-level readings. Two lease options are available, each with a first cost, annual lease cost, and deposit-return estimates shown below. The MARR is 15% per year.\nEnvironCare has a practice of evaluating all projects over a 5-year period. If the deposit returns are not expected to change, which location should be selected?',
    [
      'Location B is the better economic choice with a PW of 27,397',
      'Location A is the better economic choice with a PW of 26,236',
      'Location A is the better economic choice with a PW of 27,397',
      'Location B is the better economic choice with a PW of 26,236',
    ], 7, true),
  worth(78,
    'Determine the approximate size of the annual payment needed to retire $70,000,000 in bonds issued by a city to build a dam. The bonds must be repaid over a 50-year period, and they earn interest at an annual rate of 6%, compounded annually.',
    ['$4.8 M', '$4.6 M', '$4.4 M', '$4.2 M'], 8, false),
];

/** Section: B/C RATIO. */
export const ECO_BC_RATIO: TopicQuestion[] = [
  benefitCost(79,
    "In the past, the Afram Foundation has awarded many grants to improve the living and medical conditions of people in war-torn and poverty-stricken countries throughout the world. In a proposal for the foundation's board of directors to construct a new hospital and medical clinic complex in a deprived central African country, the project manager has developed some estimates. These are developed, so she states, in a manner that does not have a major negative effect on prime agricultural land or living areas for citizens.\nAward amount: $20 million (end of) first year, decreasing by $5 million per year for 3 additional years; local government will fund during the first year only\nAnnual costs: $2 million per year for 10 years, as proposed\nBenefits: Reduction of $8 million per year in health-related expenses for citizens\nDisbenefits: $0.1 to $0.6 million per year for removal of arable land and commercial Districts\nUse the conventional B/C methods to determine if this grant proposal is economically justified over a 10-year study period. The foundation's discount rate is 6% per year. Determine B/C.",
    ['0.40', '0.50', '0.60', '0.70'], 8, false),
  benefitCost(80,
    'A new highway has been proposed to join two cities, at a total construction cost of $70,000,000. The new highway has a 20-year life. It would render obsolete the current railroad system connecting the two cities, which would be dismantled at a cost of $100,000,000. This would put the 4,000 railroad employees out of work; they would each be paid $6000 per year in damages, for a total of 20 years. The railroad would require a $1,000,000 annual maintenance program if it is kept. The railroad property has an assessed valuation of $30,000,000; the property would be purchased at that figure and used as the new roadbed. The highway is estimated to yield, in taxes on the trucks using it, $0.005 per ton-mile more than the railroad, a total of 500 million annual ton-miles of use is expected. It is also estimated that the general tax revenues would increase by $10,000 each year because of the new highway. On the other hand, it is estimated that the new highway would cost $2,000,000 per year to maintain. What is the BCR for the new highway, relative to the current railroad, assuming the project would be financed by 7% per year interest bearing bonds, with the interest compounded annually?',
    ['0.2490', '0.4290', '0.9420', '0.0249'], 8, false),
  benefitCost(81,
    'A state government is planning a hydroelectric project for a river basin. In addition to the production of electric power, this project will provide flood control, irrigation and recreation benefits. The estimated benefits and costs that are expected to be derived from this project are as follows:\nInitial cost = Php 80,000,000\nAnnual power sales = Php 6,000,000\nAnnual flood control savings = Php 3,000,000\nAnnual irrigation benefits = Php 5,000,000\nAnnual recreation benefits = Php 2,000,000\nAnnual operating and maintenance costs = Php 3,000,000\nLife of the project = 50 years\nCheck whether the state government should implement the project. (Assume i = 12%)',
    [
      'Since, the BC ratio is 0.815, the state government can implement the hydroelectric project.',
      'Since, the BC ratio is 1.508, the state government cannot implement the hydroelectric project.',
      'Since, the BC ratio is 1.508, the state government can implement the hydroelectric project.',
      'Since, the BC ratio is 0.815, the state government cannot implement the hydroelectric project.',
    ], 8, false),
  benefitCost(82,
    'ABC Block Co. may buy a new machine that has a first cost of $10K. It will produce benefits for each of the next 6 years of $3000 while requiring $1400 to operate. ABC uses a PW index that is calculated by dividing the PW of benefits by the PW of costs. Determine the PW index at 8%.',
    ['0.824', '.842', '0.492', '0.429'], 9, false),
  benefitCost(83,
    'A public works project is proposed that has total present-worth benefits of $75 million and total present-worth costs of $55 million. In deliberating this proposal, some members of the town council have suggested that the project has a total present-worth disbenefit of $15 million; other members feel the $15 million should be treated as a cost. How should the proposal be evaluated?',
    ['1.90', '1.09', '0.91', '0.19'], 9, false),
  benefitCost(84,
    'The Department of Public Works and Highways (DPWH) is considering the construction of a new highway through a scenic rural area. The road is expected to cost P50 million with annual use estimated at P400,000. The improved accessibility is expected to result in additional income from tourists of P7 million per year. The road is expected to have a useful life of 25 years. If the rate of interest is 15%, should the road be constructed?',
    [
      'Since B/C = 0.3385, the project should be constructed',
      'Since B/C = 0.5338, the project should not be constructed',
      'Since B/C = 0.8533, the project should not be constructed',
      'Since B/C = 0.3853, the project should be constructed',
    ], 9, false),
  benefitCost(85,
    'The Ford Foundation expects to award $15 million in grants to public high schools to develop new ways to teach the fundamentals of engineering that prepare students for university-level material. The grants will extend over a 10-year period and will create an estimated savings of $1.5 million per year in faculty salaries and student-related expenses. The Foundation uses a discount rate of 6% per year. This grants program will share Foundation funding with ongoing activities, so an estimated $200,000 per year will be removed from other program funding. To make this program successful, a $500,000 per year operating cost will be incurred from the regular M&O budget. Use the B/C method to determine if the grants program is economically justified.',
    [
      'B/C = 0.51: The project is justified, since B/C < 1.0.',
      'B/C = 1.05: The project is justified, since B/C > 1.0.',
      'B/C = 1.05: The project is not justified, since B/C > 1.0.',
      'B/C = 0.51: The project is not justified, since B/C < 1.0.',
    ], 9, false),
];
