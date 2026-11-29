// Estimate / bid proposal PDF in the clean Onyx layout (same look as invoices).
// Follows the order of the paper Bid-Proposal: parties, work, price, payments,
// required notices, approval, then the Mechanics Lien Warning on its own page.
const { parts } = require('./pdf-invoice');
const f = require('./format');
const E = require('./estimates');
const TXT = require('./contract-text');

const { newDoc, collect, kit, header, footer, meta, partyBlock, dataUrlToBuffer } = parts;
const { LIGHT, REG, MED, SEMI } = parts.fonts;
const { INK, MUTED, NAVY } = parts.colors;
const { PH, L, R, W } = parts.page;
const BOTTOM = PH - 72;

const NOTICES = [
  'You, the homeowner (buyer) or tenant, have the right to require the contractor to furnish you with a performance bond.',
  'Contractors are required by law to be licensed and regulated by the Contractors State License Board which has jurisdiction to investigate complaints against contractors if a complaint regarding a patent act or omission is filed within four years of the date of the alleged violation. A complaint regarding a latent act or omission pertaining to structural defects must be filed within 10 years of the date of the alleged violation. Any questions concerning a contractor may be referred to the Registrar, Contractors State License Board, P.O. Box 26000, Sacramento, California 95826, or call CSLB at 1-800-321-CSLB (2752), or visit www.cslb.ca.gov.',
];
const NOT_A_CONTRACT = 'This estimate is not a contract. It may only be accepted by the execution of a written construction agreement signed by the contractor. No contract is formed until a separate written construction agreement is executed.';

function buildEstimatePdf({ estimate: e, company, settings = {} }) {
  const doc = newDoc(`Estimate ${e.number}`, company);
  const out = collect(doc);
  const k = kit(doc);
  const tot = E.total(e);
  const until = E.validUntil(e);
  let y;

  const newPage = () => { footer(doc, k, company, null, false); doc.addPage(); doc.rect(0, 0, 612, 6).fill(NAVY); y = 48; };
  const need = (h) => { if (y + h > BOTTOM) newPage(); };
  const section = (label) => { need(40); k.label(label, L, y); y += 14; };
  const para = (s, o = {}) => {
    const font = o.font || REG, size = o.size || 10;
    String(s || '').split('\n').forEach((line) => {
      const h = doc.font(font).fontSize(size).heightOfString(line || ' ', { width: o.width || W, lineGap: 2 });
      need(h);
      k.wrap(line || ' ', o.x || L, y, o.width || W, font, size, { color: o.color });
      y += h;
    });
    y += o.after ?? 10;
  };

  doc.addPage();
  header(doc, k, company, 'Estimate', `${e.number}${e.projectName ? `  ·  ${e.projectName}` : ''}`);
  if (e.status === 'accepted') {
    doc.font(SEMI).fontSize(8);
    const txt = 'APPROVED', w = doc.widthOfString(txt, { characterSpacing: 1 }) + 22;
    doc.roundedRect(R - w, 120, w, 18, 9).fill('#e6f3eb');
    doc.circle(R - w + 9, 129, 2.5).fill('#1f7a4a');
    k.text(txt, R - w + 15, 125.2, SEMI, 8, { color: '#1f7a4a', cs: 1 });
  }

  // meta + parties
  y = 186;
  k.rule(y - 12);
  meta(k, L, y, [['Estimate number', e.number], ['Date', f.date(e.date)], ['Valid until', until ? f.date(until) : '—']], 150);
  partyBlock(doc, k, L + 170, y, 160, 'Prepared for', [E.owners(e), e.ownerAddress, e.ownerCityStateZip, e.ownerPhone, e.ownerEmail]);
  partyBlock(doc, k, L + 345, y, W - 345, 'Work to be performed at', [e.projectName, ...E.site(e)]);

  // scope
  y = 290;
  section('Scope of work');
  para('We propose to furnish all materials and necessary equipment, and perform all labor and work necessary to complete the following work:', { font: LIGHT, size: 9.5, color: '#333', after: 6 });
  if (e.description) para(e.description, { after: 12 });

  // line items
  const items = e.items || [];
  if (items.length) {
    need(40);
    k.label('Item', L, y);
    if (e.showPrices !== false) k.label('Amount', L, y, { width: W, align: 'right' });
    k.rule(y + 13, L, R, INK, 0.8);
    y += 22;
    items.forEach((it) => {
      const h = doc.font(REG).fontSize(10).heightOfString(it.description || '', { width: W - 140, lineGap: 2 });
      need(h + 10);
      k.wrap(it.description, L, y, W - 140, REG, 10);
      if (e.showPrices !== false) k.text(f.money(it.amount), L, y, REG, 10, { width: W, align: 'right' });
      y += Math.max(h, 12) + 9;
      k.rule(y - 4);
    });
  }

  // total
  need(70);
  y += 8;
  const tx = R - 230;
  k.label('Total', tx, y + 6);
  k.text(f.money(tot), tx, y - 2, LIGHT, 26, { width: 230, align: 'right' });
  y += 40;
  para(`All material is guaranteed to be as specified, and the above work to be performed in accordance with the drawings and specifications submitted for the above work and completed in a substantial and good workmanlike manner for the sum of ${f.money(tot)} (${E.dollarsInWords(tot)} dollars).`, { font: LIGHT, size: 9.5, color: '#333', after: 14 });

  if (e.paymentTerms) { section('Payments to be made as follows'); para(e.paymentTerms, { after: 14 }); }

  // schedule
  const sched = [];
  if (e.startDate) sched.push(`If this estimate is accepted, work will begin on or about ${f.date(e.startDate)}`);
  if (Number(e.durationDays)) sched.push(`${sched.length ? 'and' : 'Work'} will be substantially completed approximately ${Number(e.durationDays)} day${Number(e.durationDays) === 1 ? '' : 's'} ${e.startDate ? 'thereafter' : 'after it begins'}`);
  if (sched.length || e.validDays) {
    section('Schedule');
    if (sched.length) para(`${sched.join(' ')}.`, { after: 4 });
    if (Number(e.validDays)) para(`This estimate may be withdrawn by us if not accepted within ${Number(e.validDays)} days${until ? ` (by ${f.date(until)})` : ''}.`, { after: 14 });
    else y += 10;
  }

  if (e.notes) { section('Notes'); para(e.notes, { after: 14 }); }

  // required notices
  const noticeH = NOTICES.reduce((a, s) => a + doc.font(LIGHT).fontSize(8).heightOfString(s, { width: W - 28, lineGap: 2 }) + 6, 0)
    + doc.font(SEMI).fontSize(8).heightOfString(NOT_A_CONTRACT, { width: W - 28, lineGap: 2 }) + 26;
  need(noticeH);
  doc.roundedRect(L, y, W, noticeH, 6).fill('#f5f6f8');
  let ny = y + 13;
  NOTICES.forEach((s) => { k.wrap(s, L + 14, ny, W - 28, LIGHT, 8, { color: '#333' }); ny = doc.y + 6; });
  k.wrap(NOT_A_CONTRACT.toUpperCase(), L + 14, ny, W - 28, SEMI, 8);
  y += noticeH + 18;

  // signatures: contractor (left) and owner approval (right)
  need(150);
  const colW = (W - 30) / 2;
  const rx = L + colW + 30;
  k.label('Respectfully submitted', L, y);
  k.label('Approval of estimate', rx, y);
  y += 14;
  k.text(company.name, L, y, MED, 10, { width: colW });
  k.wrap('I approve this estimate and would like the contractor to prepare a formal agreement.', rx, y, colW, LIGHT, 8.5, { color: '#333' });
  let ly = y + 14;
  [`CSLB License #${company.license}`, company.address, company.cityStateZip, [company.phone, company.email].join('  ·  ')]
    .forEach((s) => { k.text(s, L, ly, LIGHT, 8.5, { width: colW, color: '#333' }); ly += 11.5; });
  const by = e.preparedBy || settings.contractorSignerName || '';
  ly += 18;
  k.rule(ly, L, L + colW, '#999');
  k.text(`By${by ? `: ${by}` : ''}`, L, ly + 4, LIGHT, 8, { color: MUTED });

  const acc = e.acceptance;
  const sy = y + 48;
  const img = acc && dataUrlToBuffer(acc.image);
  if (img) doc.image(img, rx, sy - 4, { fit: [colW * 0.6, 36] });
  k.rule(sy + 34, rx, rx + colW, '#999');
  k.text('Owner’s signature', rx, sy + 38, LIGHT, 8, { color: MUTED });
  k.text(acc ? acc.name : '', rx, sy + 56, REG, 9.5, { width: colW * 0.62 });
  k.text(acc ? f.date(acc.at.slice(0, 10)) : '', rx + colW * 0.65, sy + 56, REG, 9.5, { width: colW * 0.35 });
  k.rule(sy + 70, rx, rx + colW * 0.6, '#999');
  k.rule(sy + 70, rx + colW * 0.65, rx + colW, '#999');
  k.text('Owner’s name', rx, sy + 74, LIGHT, 8, { color: MUTED });
  k.text('Date', rx + colW * 0.65, sy + 74, LIGHT, 8, { color: MUTED });
  if (acc) k.text(`Approved electronically ${f.dateTime(acc.at)}${acc.ip ? ` · IP ${acc.ip}` : ''}`, rx, sy + 88, LIGHT, 7, { color: MUTED, width: colW });
  footer(doc, k, company, `${company.name}  ·  CSLB #${company.license}  ·  ${company.phone}  ·  Estimate ${e.number}`);

  // Mechanics lien warning (own page)
  doc.addPage();
  doc.rect(0, 0, 612, 6).fill(NAVY);
  y = 60;
  k.label('Notice to owner regarding mechanics lien law', L, y);
  k.text('Mechanics Lien Warning', L, y + 14, LIGHT, 26, { cs: -0.5 });
  y += 56;
  TXT.lien.forEach(([head, body]) => {
    doc.font(SEMI).fontSize(10).fillColor(INK).text(head, L, y, { width: W, lineGap: 3, continued: Boolean(head) });
    if (head) doc.font(REG).text(body, { width: W, lineGap: 3 });
    else doc.font(REG).fontSize(10).text(body, L, y, { width: W, lineGap: 3 });
    y = doc.y + 10;
  });
  k.wrap(TXT.lienEnd, L, y + 6, W, MED, 10);
  y = doc.y + 18;
  k.wrap(TXT.lienRemember, L, y, W, SEMI, 10.5);
  k.wrap(TXT.lienRemember2, L, doc.y + 2, W, REG, 10);
  footer(doc, k, company, `${company.name}  ·  CSLB #${company.license}  ·  Estimate ${e.number}`, false);

  doc.end();
  return out;
}

module.exports = { buildEstimatePdf };
