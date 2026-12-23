// Estimate (bid proposal) math and helpers shared by the routes, pages and PDF.
const f = require('./format');

const cents = (n) => Math.round((Number(n) || 0) * 100) / 100;
// With line items the total is their sum; without, it's the single "Total price" (like the paper form's "for the sum of $").
const total = (e) => ((e.items || []).length
  ? cents(e.items.reduce((a, it) => a + (Number(it.amount) || 0), 0))
  : cents(Number(e.price) || 0));

const addDays = (iso, n) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '') || !Number(n)) return '';
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Number(n));
  return d.toISOString().slice(0, 10);
};
const validUntil = (e) => addDays(e.date, e.validDays);
const finishDate = (e) => addDays(e.startDate, e.durationDays);

// Shown status: an unanswered estimate past its "valid until" date is expired.
function status(e) {
  if (['draft', 'sent', 'viewed'].includes(e.status) && validUntil(e) && validUntil(e) < f.todayISO()) return 'expired';
  return e.status || 'draft';
}
const STATUS = {
  draft: ['Draft', 'gray'],
  sent: ['Not seen yet', 'gray'],
  viewed: ['Seen', 'blue'],
  accepted: ['Approved', 'green'],
  declined: ['Declined', 'red'],
  expired: ['Expired', 'gray'],
};

// 1234.5 -> "One Thousand Two Hundred Thirty-Four and 50/100"
function dollarsInWords(n) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const under1000 = (x) => {
    const h = Math.floor(x / 100), r = x % 100;
    const rest = r < 20 ? ones[r] : `${tens[Math.floor(r / 10)]}${r % 10 ? `-${ones[r % 10]}` : ''}`;
    return [h ? `${ones[h]} Hundred` : '', rest].filter(Boolean).join(' ');
  };
  const v = cents(Math.abs(n));
  let whole = Math.floor(v);
  const c = Math.round((v - whole) * 100);
  if (!whole) return `Zero and ${String(c).padStart(2, '0')}/100`;
  const parts = [];
  [['Billion', 1e9], ['Million', 1e6], ['Thousand', 1e3]].forEach(([w, d]) => {
    if (whole >= d) { parts.push(`${under1000(Math.floor(whole / d))} ${w}`); whole %= d; }
  });
  if (whole) parts.push(under1000(whole));
  return `${parts.join(' ')} and ${String(c).padStart(2, '0')}/100`;
}

const owners = (e) => [e.ownerName, e.owner2Name].filter(Boolean).join(' & ');
const site = (e) => (e.workAddress ? [e.workAddress, e.workCityStateZip] : [e.ownerAddress, e.ownerCityStateZip]);

module.exports = { cents, total, addDays, validUntil, finishDate, status, STATUS, dollarsInWords, owners, site };
