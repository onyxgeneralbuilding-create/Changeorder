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

// Store suggestions for "Bought from": common LA suppliers plus every store already used.
const COMMON_VENDORS = ['Home Depot', 'Lowe\u2019s', 'Contractor\u2019s Warehouse', 'Ganahl Lumber', 'Dunn-Edwards', 'Sherwin-Williams', 'Floor & Decor', 'Ferguson', 'ABC Supply', 'Beacon Roofing Supply', 'SRS Distribution', 'Amazon'];
function knownVendors() {
  const used = store.listCosts().flatMap((s) => (s.lines || []).map((l) => l.vendor)).filter(Boolean);
  const seen = new Set();
  return [...used, ...COMMON_VENDORS].filter((v) => { const k = v.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}
// Materials (and other costs) added up per store, biggest first.
function byVendor(sheet) {
  const m = new Map();
  (sheet.lines || []).filter((l) => l.cat !== 'labor').forEach((l) => {
    const k = l.vendor || 'Not specified';
    m.set(k, cents((m.get(k) || 0) + lineTotal(l)));
  });
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

const pct = (m) => (m === null || m === undefined ? '—' : `${(m * 100).toFixed(1)}%`);

module.exports = { CATS, cents, lineTotal, totals, jobValue, pct, knownVendors, byVendor };
