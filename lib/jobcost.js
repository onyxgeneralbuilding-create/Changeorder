// Job cost math: materials, labor and other costs vs. what the job brings in.
const f = require('./format');
const store = require('./store');

const CATS = [
  ['material', 'Materials'],
  ['labor', 'Labor'],
  ['other', 'Other costs'],
];
const cents = (n) => Math.round((Number(n) || 0) * 100) / 100;
const lineTotal = (l) => cents((Number(l.qty) || 0) * (Number(l.unitCost) || 0));

// What the job is worth: the contract price plus signed change orders (same math as invoices).
function jobValue(sheet) {
  const c = sheet.contractId && store.getOrder(sheet.contractId);
  if (!c) return { contract: null, value: cents(f.parseMoney(sheet.jobValue) || 0) };
  const ledger = require('./invoices').contractLedger(c);
  return { contract: c, value: ledger.adjusted, original: ledger.original, coTotal: ledger.coTotal, paid: ledger.paid };
}

function totals(sheet) {
  const by = Object.fromEntries(CATS.map(([k]) => [k, 0]));
  (sheet.lines || []).forEach((l) => { if (by[l.cat] !== undefined) by[l.cat] += lineTotal(l); });
  Object.keys(by).forEach((k) => { by[k] = cents(by[k]); });
  const tax = cents(by.material * ((Number(sheet.taxPct) || 0) / 100));
  const cost = cents(by.material + tax + by.labor + by.other);
  const jv = jobValue(sheet);
  const profit = cents(jv.value - cost);
  return { ...by, tax, materialWithTax: cents(by.material + tax), cost, ...jv, profit, margin: jv.value > 0 ? profit / jv.value : null };
}

const pct = (m) => (m === null || m === undefined ? '—' : `${(m * 100).toFixed(1)}%`);

module.exports = { CATS, cents, lineTotal, totals, jobValue, pct };
