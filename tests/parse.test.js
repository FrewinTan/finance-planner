import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStatementLines, detectAccount, detectOwnAccounts, mentionsAccount, statementMonth } from '../src/lib/parseStatement.js';
import { categorize, merchantKey, isNotCounted } from '../src/lib/categorize.js';

const pick = (t) => t.map(({ date, description, amount, type }) => [date, description, amount, type]);

test('credit card statement with day-month dates and CR credits', () => {
  const lines = [
    'Statement Date 05 Jan 2027',
    'Previous Balance   1,200.00',
    '18 DEC   GRABFOOD*A-8812 SINGAPORE SG   23.40',
    '20 DEC   NETFLIX.COM   17.98',
    '28 DEC   PAYMENT - THANK YOU   1,200.00 CR',
    '02 JAN   FAIRPRICE FINEST   54.10',
    'TOTAL   1,295.48',
  ];
  assert.deepEqual(pick(parseStatementLines(lines)), [
    ['2026-12-18', 'GRABFOOD*A-8812 SINGAPORE SG', 23.4, 'debit'],
    ['2026-12-20', 'NETFLIX.COM', 17.98, 'debit'],
    ['2026-12-28', 'PAYMENT - THANK YOU', 1200, 'credit'],
    ['2027-01-02', 'FAIRPRICE FINEST', 54.1, 'debit'],
  ]);
});

test('bank account statement uses running balance for direction', () => {
  const lines = [
    'Date   Description   Withdrawal   Deposit   Balance',
    'Balance Brought Forward   2,000.00',
    '01/11/2026   SALARY ACME PTE LTD   5,000.00   7,000.00',
    '03/11/2026   GIRO - SP SERVICES   120.55   6,879.45',
    '03/11/2026   FAST PAYMENT TO ALEX   300.00   6,579.45',
    '15/11/2026   Interest Earned   0.45   6,579.90',
  ];
  assert.deepEqual(pick(parseStatementLines(lines)), [
    ['2026-11-01', 'SALARY ACME PTE LTD', 5000, 'credit'],
    ['2026-11-03', 'GIRO - SP SERVICES', 120.55, 'debit'],
    ['2026-11-03', 'FAST PAYMENT TO ALEX', 300, 'debit'],
    ['2026-11-15', 'Interest Earned', 0.45, 'credit'],
  ]);
});

test('US style dates, two dates per line, negative credits', () => {
  const lines = [
    'Closing Date 12/31/2026',
    '12/03 12/04 AMAZON MKTPLACE PMTS   45.99',
    '12/15 12/16 AMAZON REFUND   -45.99',
    'Dec 20, 2026   UBER TRIP   12.30',
  ];
  assert.deepEqual(pick(parseStatementLines(lines)), [
    ['2026-12-03', 'AMAZON MKTPLACE PMTS', 45.99, 'debit'],
    ['2026-12-15', 'AMAZON REFUND', 45.99, 'credit'],
    ['2026-12-20', 'UBER TRIP', 12.3, 'debit'],
  ]);
});

test('foreign amount inside description is not taken as the amount', () => {
  const [t] = parseStatementLines(['05 Dec 2026   HOTEL TOKYO JPY 12,000.00   108.20']);
  assert.equal(t.amount, 108.2);
  assert.equal(t.description, 'HOTEL TOKYO JPY 12,000.00');
});

test('identical transactions on the same day are kept, re-parse gives the same ids', () => {
  const lines = ['05 Dec 2026  STARBUCKS  6.50', '05 Dec 2026  STARBUCKS  6.50'];
  const a = parseStatementLines(lines);
  assert.equal(a.length, 2);
  assert.notEqual(a[0].id, a[1].id);
  assert.deepEqual(parseStatementLines(lines).map((t) => t.id), a.map((t) => t.id));
});

test('categorisation', () => {
  assert.equal(categorize('GRABFOOD*A-8812', 'debit'), 'Food');
  assert.equal(categorize('NTUC FAIRPRICE', 'debit'), 'Food');
  assert.equal(categorize('GRAB*RIDE 1234', 'debit'), 'Transport');
  assert.equal(categorize('BUS/MRT 123456 Card Payment', 'debit'), 'Transport');
  assert.equal(categorize('SHOPEE SINGAPORE', 'debit'), 'Shopping');
  assert.equal(categorize('Acme Official Store Instant Checkout', 'debit'), 'Shopping');
  assert.equal(categorize('SHOPEE REFUND', 'credit'), 'Shopping');
  assert.equal(categorize('NETFLIX.COM', 'debit'), 'Others');
  assert.equal(categorize('SPACE COWORKING', 'debit'), 'Others');
  assert.equal(categorize('PAYNOW TUITION FEE JAN', 'credit'), 'Tuition');
  assert.equal(categorize('BRIGHT LEARNING CO PayNow Transfer', 'credit'), 'Tuition');
  assert.equal(categorize('SALARY ACME', 'credit'), 'Salary');
  assert.equal(categorize('Interest Interest', 'credit'), 'Interest');
  assert.equal(categorize('PAYNOW FROM ALEX DOE', 'credit'), 'Miscellaneous');
  assert.equal(categorize('MYSTERY SHOP', 'debit', { [merchantKey('MYSTERY SHOP')]: 'Shopping' }), 'Shopping');
  assert.equal(categorize('MYSTERY SHOP', 'debit', { [merchantKey('MYSTERY SHOP')]: 'Tuition' }), 'Others');
  assert.ok(isNotCounted('PAYMENT - THANK YOU'));
  assert.ok(isNotCounted('Repayment Mari Credit Card'));
  assert.ok(isNotCounted('FAST PAYMENT Transfer to MARIBANK'));
  assert.ok(!isNotCounted('SAMPLE CAFE Card Payment'));
  assert.ok(!isNotCounted('GRAB*RIDE 1234'));
});

test('withdrawal / deposit columns decide direction when there is no balance', () => {
  const line = (text, xs) => ({ text, cells: xs.map(([start, xCenter]) => ({ start, x: xCenter, xCenter })) });
  const lines = [
    line('Date   Description   Withdrawal   Deposit', [[0, 60], [7, 153], [21, 362], [34, 435]]),
    line('02 Nov 2026   NTUC FAIRPRICE   86.20', [[0, 64], [14, 192], [31, 361]]),
    line('06 Nov 2026   AMAZON REFUND   25.00', [[0, 64], [14, 196], [30, 436]]),
  ];
  assert.deepEqual(parseStatementLines(lines).map((t) => t.type), ['debit', 'credit']);
});

test('merchant on the line after the amount (DBS style) joins the description', () => {
  const lines = [
    'Balance Brought Forward   1,000.00',
    '05/12/2026   Debit Card Transaction   12.30   987.70',
    'GRAB*A-7XYZ SINGAPORE SG',
    '06/12/2026   FAST Payment / Receipt   200.00   1,187.70',
    'Transfer from MARIBANK',
    'Page 1 of 3',
  ];
  const t = parseStatementLines(lines);
  assert.deepEqual(t.map((x) => [x.description, x.type]), [
    ['Debit Card Transaction GRAB*A-7XYZ SINGAPORE SG', 'debit'],
    ['FAST Payment / Receipt Transfer from MARIBANK', 'credit'],
  ]);
  assert.equal(categorize(t[0].description, 'debit'), 'Transport');
  assert.ok(isNotCounted(t[1].description));
});


test('statement month and account', () => {
  const lines = ['DBS Bank Ltd', 'Credit Limit 5,000.00', 'Statement Date 05 Jan 2027', '18 DEC  NETFLIX.COM  17.98', '20 DEC  GRAB  9.00', '02 JAN  NTUC  5.00'];
  assert.equal(statementMonth(parseStatementLines(lines), lines), '2026-12');
  assert.equal(detectAccount(lines), 'DBS Credit Card');
  assert.equal(detectAccount(['MariBank Singapore Private Limited', 'Savings Account']), 'MariBank');
  assert.equal(statementMonth([], ['Statement Date 05 Jan 2027']), '2027-01');
});

// Made-up rows laid out like a positioned PDF: the date and amount sit on the
// middle line of each row, with description lines above and below.
const at = (page, y, ...cells) => {
  let text = '';
  const out = [];
  for (const [x, str] of cells) {
    if (text) text += '   ';
    out.push({ start: text.length, end: text.length + str.length, x, xCenter: x + str.length * 2.5 });
    text += str;
  }
  return { text, cells: out, page, y };
};

test('card layout: description around the date line, +/- signs, transaction date', () => {
  const lines = [
    at(1, 780, [380, 'SAMPLE CREDIT CARD STATEMENT']),
    at(1, 760, [50, 'STATEMENT PERIOD: 11 MAR 2027 to 10 APR 2027']),
    at(1, 740, [300, 'ACCOUNT SUMMARY']),
    at(1, 720, [50, 'CARD'], [190, '11 APR 2027'], [330, '500.00'], [460, '99.00']),
    at(2, 700, [50, 'POSTED DATE'], [174, 'TRANSACTION DATE'], [302, 'DESCRIPTION'], [491, 'AMOUNT (SGD)']),
    at(2, 680, [249, 'Repayment/Conversion']),
    at(2, 660, [302, 'JANE DOE']),
    at(2, 654, [49, '05 APR'], [174, '05 APR'], [517, '+61.70']),
    at(2, 649, [302, 'Repayment']),
    at(2, 620, [278, 'Purchase']),
    at(2, 600, [302, 'Sample Socks Official']),
    at(2, 594, [49, '03 APR'], [174, '02 APR'], [302, 'Store'], [525, '-72.15']),
    at(2, 589, [302, 'Instant Checkout']),
    at(2, 560, [302, 'NOODLE PLACE - KL']),
    at(2, 554, [49, '27 MAR'], [174, '26 MAR'], [520, '-46.85']),
    at(2, 549, [302, 'Card Payment']),
    at(2, 543, [302, 'MYR 155.40']),
    at(2, 500, [500, 'page 2 of 3']),
  ];
  const t = parseStatementLines(lines);
  assert.deepEqual(t.map((x) => [x.date, x.description, x.amount, x.type]), [
    ['2027-04-05', 'JANE DOE Repayment', 61.7, 'credit'],
    ['2027-04-02', 'Sample Socks Official Store Instant Checkout', 72.15, 'debit'],
    ['2027-03-26', 'NOODLE PLACE - KL Card Payment MYR 155.40', 46.85, 'debit'],
  ]);
  assert.equal(statementMonth(t, lines), '2027-04');
});

test('savings layout: outgoing/incoming columns, month-only date, own transfers, interest table skipped', () => {
  const lines = [
    at(1, 780, [336, 'DEPOSIT STATEMENT']),
    at(1, 770, [490, '01 JUL 2027']),
    at(1, 700, [49, 'DATE'], [174, 'TRANSACTION'], [360, 'OUTGOING'], [401, '(SGD)'], [486, 'INCOMING'], [526, '(SGD)']),
    at(1, 680, [174, 'Interest']),
    at(1, 674, [49, 'JUN'], [527, '7.77']),
    at(1, 669, [174, 'Interest']),
    at(1, 640, [174, 'COFFEE &AMP; TEA']),
    at(1, 634, [49, '08 JUN'], [174, 'PayNow Transfer'], [397, '6.65']),
    at(1, 629, [174, 'ref-abc-00000000000001']),
    at(1, 600, [174, 'JANX DOX']),
    at(1, 594, [49, '11 JUN'], [174, 'PayNow Transfer'], [392, '415.00']),
    at(1, 589, [174, 'From Jane Doe']),
    at(1, 560, [174, 'BOB DOE']),
    at(1, 554, [49, '17 JUN'], [174, 'PayNow Transfer'], [397, '18.35']),
    at(1, 549, [174, 'From Jane Doe']),
    at(1, 520, [174, 'JANE DOE']),
    at(1, 514, [49, '23 JUN'], [174, 'FAST Transfer'], [517, '1,650.00']),
    at(1, 509, [174, 'Transfer']),
    at(1, 470, [167, 'SAVINGS (SGD) - INTEREST DETAILS*']),
    at(1, 450, [49, 'DATE'], [260, 'PREVIOUS DAY BALANCE (SGD)'], [500, 'INTEREST (SGD)']),
    at(1, 430, [49, '01 JUN'], [380, '1,111.11'], [470, '9.99% p.a.'], [530, '0.30']),
  ];
  const t = parseStatementLines(lines);
  assert.deepEqual(t.map((x) => [x.date, x.description, x.amount, x.type, !!x.ignored]), [
    ['2027-06-30', 'Interest Interest', 7.77, 'credit', false],
    ['2027-06-08', "COFFEE & TEA PayNow Transfer", 6.65, 'debit', false],
    ['2027-06-11', 'JANX DOX PayNow Transfer', 415, 'debit', true],
    ['2027-06-17', 'BOB DOE PayNow Transfer', 18.35, 'debit', false],
    ['2027-06-23', 'JANE DOE FAST Transfer Transfer', 1650, 'credit', true],
  ]);
});

test('bank layout: description continues below the date line, own transfers, foreign section skipped', () => {
  const lines = [
    at(1, 800, [72, 'S/N: EN0000000000']),
    at(1, 790, [72, 'JANE DOE']),
    at(1, 780, [72, 'BLK 1 SAMPLE STREET']),
    at(1, 700, [45, 'My Account (Savings)'], [271, '111-222333-4'], [398, 'SGD'], [457, '545.30']),
    at(1, 650, [16, 'SAMPLE BANK Co. Reg. No. 000 / POSB Biz Reg No. 000']),
    at(2, 760, [45, 'My Account (Savings)'], [441, 'Account No. 111-222333-4']),
    at(2, 740, [45, 'Date'], [113, 'Description'], [338, 'Withdrawal (-)'], [430, 'Deposit (+)'], [515, 'Balance']),
    at(2, 730, [53, 'CURRENCY: SINGAPORE DOLLAR']),
    at(2, 720, [113, 'Balance Brought Forward'], [503, 'SGD 501.00']),
    at(2, 710, [45, '09/02/2027'], [113, 'Advice FAST Payment / Receipt'], [372, '33.50'], [525, '467.50']),
    at(2, 700, [113, 'PAYNOW TRANSFER 123'], ),
    at(2, 690, [113, 'TO: NOODLE HOUSE']),
    at(2, 680, [113, 'OTHER']),
    at(2, 670, [45, '12/02/2027'], [113, 'Advice FAST Payment / Receipt'], [446, '222.25'], [520, '689.75']),
    at(2, 660, [113, 'INCOMING PAYNOW REF 000']),
    at(2, 650, [113, 'FROM: JANE DOE']),
    at(2, 640, [45, '16/02/2027'], [113, 'Advice Funds Transfer'], [367, '144.45'], [525, '545.30']),
    at(2, 630, [113, '555-66677-8 : I-BANK']),
    at(2, 620, [113, 'Balance Carried Forward'], [498, 'SGD 545.30']),
    at(2, 600, [253, 'FORM_REF_X_00000000_00001']),
    at(3, 740, [45, 'Date'], [113, 'Description'], [338, 'Withdrawal (-)'], [430, 'Deposit (+)'], [515, 'Balance']),
    at(3, 730, [44, 'CURRENCY: UNITED STATES DOLLAR']),
    at(3, 720, [113, 'Balance Brought Forward'], [504, 'USD 27.60']),
    at(3, 710, [45, '18/02/2027'], [113, 'Advice FAST Payment'], [372, '27.60'], [525, '0.00']),
  ];
  const t = parseStatementLines(lines);
  assert.deepEqual(t.map((x) => [x.date, x.description, x.amount, x.type, !!x.ignored]), [
    ['2027-02-09', 'FAST Payment / Receipt PAYNOW TRANSFER 123 TO: NOODLE HOUSE', 33.5, 'debit', false],
    ['2027-02-12', 'FAST Payment / Receipt INCOMING PAYNOW REF 000 FROM: JANE DOE', 222.25, 'credit', true],
    ['2027-02-16', 'Funds Transfer 555-66677-8 : I-BANK', 144.45, 'debit', false],
  ]);
  assert.equal(detectAccount(lines), 'Savings'); // the account's alias, not POSB from the footer
  assert.deepEqual(detectOwnAccounts(lines), ['1112223334']);
  assert.ok(mentionsAccount('Funds Transfer 555-66677-8 : I-BANK', ['55566677 8'.replace(/\D/g, '')]));
  assert.ok(!mentionsAccount('Funds Transfer 555-66677-8 : I-BANK', ['1112223334']));
});
