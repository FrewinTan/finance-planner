// Keyword-based auto categorisation, plus rules learned from your edits.

export const EXPENSE_CATEGORIES = ['Food', 'Transport', 'Shopping', 'Travel', 'Gym', 'Others'];
export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Tuition', 'Allowance', 'Dividends', 'Interest', 'Miscellaneous'];
export const CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

// Colour slot per category (see --s1… in styles.css). Your own categories
// (custom) take the slots after the built-in ones.
const SLOTS = { Food: 1, Transport: 2, Shopping: 3, Others: 4, Tuition: 5, Miscellaneous: 6, Travel: 7, Gym: 9, Allowance: 10, Salary: 3, Freelance: 11, Dividends: 7, Interest: 9 };
export const categorySlot = (c, custom = []) => SLOTS[c] ?? [8, 11][Math.max(0, custom.indexOf(c)) % 2];

// Types are stored as debit/credit and shown as Expense/Income.
export const TYPE_LABEL = { debit: 'Expense', credit: 'Income' };

const KEYWORDS = {
  Food: [
    'fairprice',
    'ntuc',
    'cold storage',
    'giant',
    'sheng siong',
    'redmart',
    'don don donki',
    'supermarket',
    'grocer',
    'mart',
    '7-eleven',
    '7 eleven',
    'market',
    'grabfood',
    'grab food',
    'foodpanda',
    'deliveroo',
    'mcdonald',
    'kfc',
    'burger',
    'starbucks',
    'coffee',
    'cafe',
    'kopi',
    'toast box',
    'ya kun',
    'restaurant',
    'bistro',
    'pizza',
    'sushi',
    'ramen',
    'bakery',
    'food',
    'kitchen',
    'eatery',
    'hawker',
    'subway',
    'jollibee',
    'domino',
    'chagee',
    'koi',
    'liho',
    'gong cha',
    'canteen',
    'dining',
    'bbq',
    'bubble tea',
    'mixue',
    'udon',
    'mala',
    'diner',
    'snack',
    'snacks',
    'catering',
    'korean',
    'drinks',
    'kopitiam',
    'koufu',
    'foodfare',
    'food court',
    'foods',
  ],
  Transport: [
    'grab',
    'gojek',
    'tada',
    'ryde',
    'uber',
    'comfort',
    'cdg',
    'taxi',
    'smrt',
    'sbs transit',
    'transitlink',
    'simplygo',
    'ez-link',
    'ezlink',
    'bus/mrt',
    'mrt',
    'lrt',
    'parking',
    'carpark',
    'petrol',
    'shell',
    'esso',
    'caltex',
    'spc',
    'erp',
  ],
  Shopping: [
    'shopee',
    'lazada',
    'amazon',
    'taobao',
    'aliexpress',
    'temu',
    'shein',
    'qoo10',
    'zalora',
    'uniqlo',
    'h&m',
    'zara',
    'ikea',
    'courts',
    'harvey norman',
    'best denki',
    'challenger',
    'apple store',
    'decathlon',
    'muji',
    'daiso',
    'mustafa',
    'watsons',
    'guardian',
    'sephora',
    'popular',
    'instant checkout',
    'official store',
  ],
  Gym: [
    'activesg',
    'active sg',
    'gym',
    'gymm boxx',
    'anytime fitness',
    'fitness first',
    'virgin active',
    'true fitness',
    'pure fitness',
    'jetts',
    'ufit',
  ],
  Tuition: [
    'tuition',
    'tutor',
    'tutoring',
    'lesson',
    'lessons',
    'class fee',
    'education',
    'learning',
    'enrichment',
    'academy',
  ],
  // Other money in.
  Allowance: ['allowance', 'pocket money'],
  Salary: ['salary', 'payroll', 'sal ', 'bonus'],
  Freelance: ['freelance', 'freelancing', 'consulting fee'],
  Dividends: ['dividend'],
  Interest: ['interest', 'interest credit', 'interest earned'],
  Miscellaneous: ['cashback', 'cash back', 'rebate'],
};

// Money moving between your own accounts or paying off a card isn't spending
// or income: these start out not counted.
const NOT_COUNTED = [
  'maribank',
  'mari bank',
  'mari invest',
  'own account',
  'own acct',
  'dbs card',
  'posb card',
  'card centre',
  'payment - thank you',
  'payment thank you',
  'payment received',
  'credit card payment',
  'repay', // repayment, repaymt, ...
  'mari credit card',
  'bill payment',
  'atm',
  'cash withdrawal',
  'investment',
  'endowus',
  'syfe',
  'stashaway',
  'tiger brokers',
  'moomoo',
  'ibkr',
];

const toMatcher = (word) => {
  const w = word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Must start at a word boundary; short words must also end at one.
  return new RegExp(`(^|[^a-z])${w}${w.length <= 4 ? '(?![a-z])' : ''}`);
};

// Longest keyword first so "grabfood" beats "grab".
const KEYWORD_INDEX = Object.entries(KEYWORDS)
  .flatMap(([category, words]) =>
    words.map((word) => ({ word, re: toMatcher(word), category }))
  )
  .sort((a, b) => b.word.length - a.word.length);
// Repayments are matched anywhere in the text (e.g. "CARDREPAYMENT").
const NOT_COUNTED_RES = [...NOT_COUNTED.map(toMatcher), /repay/];

// A stable key for "the same merchant" across transactions, e.g.
// "GRAB*A-12345 SINGAPORE SG" -> "GRAB A".
export function merchantKey(description) {
  return description
    .toUpperCase()
    .replace(/[^A-Z&' ]+/g, ' ')
    .replace(
      /\b(SGP?|SG|MY|MYS|USA?|GB|AU|SINGAPORE|KUALA LUMPUR|PTE|LTD|SDN|BHD|INC|LLC|CO)\b/g,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .slice(0, 3)
    .join(' ');
}

export function isNotCounted(description) {
  const text = description.toLowerCase();
  return NOT_COUNTED_RES.some((re) => re.test(text));
}

// custom: expense categories you've added on the Budget tab.
export function categorize(description, type, rules = {}, custom = []) {
  const key = merchantKey(description);
  const ruled = key && rules[key];
  if (ruled)
    return type === 'debit' && !EXPENSE_CATEGORIES.includes(ruled) && !custom.includes(ruled)
      ? 'Others'
      : ruled;
  const text = description.toLowerCase();
  const hit = KEYWORD_INDEX.find(({ re }) => re.test(text));
  if (hit) {
    // Income keywords on money going out don't make sense.
    if (type === 'debit' && INCOME_CATEGORIES.includes(hit.category))
      return 'Others';
    // Money in from a shop is a refund and stays in the shop's category.
    return hit.category;
  }
  return type === 'credit' ? 'Miscellaneous' : 'Others';
}

// Maps categories from earlier versions of the app onto the current ones.
const OLD_TO_NEW = {
  Groceries: 'Food',
  Dining: 'Food',
  Income: 'Miscellaneous',
};
export function migrateCategory(c, type, custom = []) {
  if (custom.includes(c)) return c;
  const n = OLD_TO_NEW[c] || c;
  // Spending in an income category (e.g. the old expense "Miscellaneous") is "Others".
  if (type === 'debit' && !EXPENSE_CATEGORIES.includes(n)) return 'Others';
  if (type === 'credit' && !CATEGORIES.includes(n)) return 'Miscellaneous';
  return CATEGORIES.includes(n) ? n : 'Others';
}
