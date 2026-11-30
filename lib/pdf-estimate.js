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

  // ---- tiles / frames ----
  const GAP = 12, PAD = 14, R6 = 6;
  const FILL = '#f4f5f7', LINE = '#d6d9de';
  const tile = (x, ty, w, h, o = {}) => {
    if (o.fill) doc.roundedRect(x, ty, w, h, R6).fill(o.fill);
    if (o.stroke !== false && !o.fill) doc.lineWidth(0.8).strokeColor(LINE).roundedRect(x, ty, w, h, R6).stroke();
  };
  const hOf = (str, font, size, w, gap = 2) => doc.font(font).fontSize(size).heightOfString(String(str || ' '), { width: w, lineGap: gap });
  // A block of labelled lines inside a tile; returns its content height (dry run when draw=false).
  const block = (x, ty, w, label, lines, draw) => {
    let yy = ty;
    if (draw) k.label(label, x, yy);
    yy += 13;
    lines.filter(Boolean).forEach((ln, i) => {
      const font = i === 0 ? MED : LIGHT, size = i === 0 ? 10.5 : 9.5;
      const h = hOf(ln, font, size, w, 1);
      if (draw) k.wrap(ln, x, yy, w, font, size, { lineGap: 1, color: i === 0 ? INK : '#333' });
      yy += h + (i === 0 ? 3 : 1);
    });
    return yy - ty;
  };
  // Text paragraphs inside a frame that may continue onto the next page.
  const framedText = (label, text, o = {}) => {
    const x = L + PAD, w = W - PAD * 2;
    need(60);
    let top = y; y += PAD; k.label(label, x, y); y += 15;
    const close = () => tile(L, top, W, y + PAD - 4 - top);
    const lines = [];
    if (o.intro) lines.push({ t: o.intro, font: LIGHT, size: 9.5, color: '#444', after: 6 });
    String(text || '').split('\n').forEach((t) => lines.push({ t, font: REG, size: 10, after: 0 }));
    lines.forEach((ln) => {
      const h = hOf(ln.t || ' ', ln.font, ln.size, w);
      if (y + h > BOTTOM - PAD) { y += 0; close(); newPage(); top = y; y += PAD; k.label(`${label} (continued)`, x, y); y += 15; }
      k.wrap(ln.t || ' ', x, y, w, ln.font, ln.size, { color: ln.color });
      y += h + ln.after;
    });
    if (o.after) o.after(x, w);
    close();
    y += PAD - 4 + GAP;
  };

  doc.addPage();
  header(doc, k, company, 'Estimate', `${e.number}${e.projectName ? `  ·  ${e.projectName}` : ''}`);
  if (e.status === 'accepted') {
    doc.font(SEMI).fontSize(8);
    const txt = 'APPROVED', pw = doc.widthOfString(txt, { characterSpacing: 1 }) + 22;
    doc.roundedRect(R - pw, 120, pw, 18, 9).fill('#e6f3eb');
    doc.circle(R - pw + 9, 129, 2.5).fill('#1f7a4a');
    k.text(txt, R - pw + 15, 125.2, SEMI, 8, { color: '#1f7a4a', cs: 1 });
  }

  // Row of three shaded tiles: estimate info · prepared for · work at
  y = 180;
  const tw = (W - GAP * 2) / 3, iw = tw - PAD * 2;
  const tiles = [
    ['Estimate', [e.number, `Date: ${f.date(e.date)}`, until ? `Valid until: ${f.date(until)}` : '']],
    ['Prepared for', [E.owners(e), e.ownerAddress, e.ownerCityStateZip, e.ownerPhone, e.ownerEmail]],
    ['Work to be performed at', [e.projectName, ...E.site(e)]],
  ];
  const th = Math.max(...tiles.map(([lab, ls]) => block(0, 0, iw, lab, ls, false))) + PAD * 2 - 2;
  tiles.forEach(([lab, ls], i) => {
    const x = L + i * (tw + GAP);
    tile(x, y, tw, th, { fill: FILL });
    block(x + PAD, y + PAD, iw, lab, ls, true);
  });
  y += th + GAP + 4;

  // Scope of work (framed; continues across pages if long)
  const items = e.items || [];
  framedText('Scope of work', e.description, {
    intro: 'We propose to furnish all materials and necessary equipment, and perform all labor and work necessary to complete the following work:',
    after: items.length ? (x, w) => {
      y += 8;
      items.forEach((it) => {
        const h = hOf(it.description, REG, 10, w - 120);
        if (y + h > BOTTOM - PAD) return;
        k.wrap(`- ${it.description}`, x, y, w - 120, REG, 10);
        if (e.showPrices !== false) k.text(f.money(it.amount), x, y, REG, 10, { width: w, align: 'right' });
        y += Math.max(h, 12) + 4;
      });
    } : null,
  });

  // Total: navy tile
  const words = `${E.dollarsInWords(tot)} dollars`;
  need(78);
  tile(L, y, W, 64, { fill: FILL });
  k.label('Total price', L + PAD + 2, y + 16);
  k.wrap(words, L + PAD + 2, y + 31, W * 0.52, LIGHT, 9, { color: '#444' });
  k.text(f.money(tot), L, y + 15, LIGHT, 30, { width: W - PAD - 4, align: 'right' });
  y += 64 + 8;
  const guar = `All material is guaranteed to be as specified, and the above work to be performed in accordance with the drawings and specifications submitted for the above work and completed in a substantial and good workmanlike manner for the sum of ${f.money(tot)} (${words}).`;
  need(hOf(guar, LIGHT, 8.5, W) + GAP);
  k.wrap(guar, L, y, W, LIGHT, 8.5, { color: '#555' });
  y = doc.y + GAP + 4;

  // Payments + schedule: two framed cards side by side (or one full width)
  const sched = [];
  if (e.startDate) sched.push(`If this estimate is accepted, work will begin on or about ${f.date(e.startDate)}`);
  if (Number(e.durationDays)) sched.push(`${sched.length ? 'and' : 'Work'} will be substantially completed approximately ${Number(e.durationDays)} day${Number(e.durationDays) === 1 ? '' : 's'} ${e.startDate ? 'thereafter' : 'after it begins'}`);
  const schedText = [sched.length ? `${sched.join(' ')}.` : '', Number(e.validDays) ? `This estimate may be withdrawn by us if not accepted within ${Number(e.validDays)} days${until ? ` (by ${f.date(until)})` : ''}.` : ''].filter(Boolean).join('\n\n');
  const cards = [['Payments to be made as follows', e.paymentTerms], ['Schedule', schedText]].filter(([, t]) => t);
  if (cards.length) {
    const cw = cards.length === 2 ? (W - GAP) / 2 : W, ciw = cw - PAD * 2;
    const ch = Math.max(...cards.map(([, t]) => hOf(t, REG, 10, ciw))) + PAD * 2 + 15;
    need(ch + GAP);
    cards.forEach(([lab, t], i) => {
      const x = L + i * (cw + GAP);
      tile(x, y, cw, ch);
      k.label(lab, x + PAD, y + PAD);
      k.wrap(t, x + PAD, y + PAD + 15, ciw, REG, 10);
    });
    y += ch + GAP;
  }

  if (e.notes) framedText('Notes', e.notes);

  // Required notices (shaded)
  const noticeH = NOTICES.reduce((a, t) => a + hOf(t, LIGHT, 8, W - 28) + 6, 0) + hOf(NOT_A_CONTRACT.toUpperCase(), SEMI, 8, W - 28) + 26;
  need(noticeH + GAP);
  tile(L, y, W, noticeH, { fill: FILL });
  let ny = y + 13;
  NOTICES.forEach((t) => { k.wrap(t, L + 14, ny, W - 28, LIGHT, 8, { color: '#333' }); ny = doc.y + 6; });
  k.wrap(NOT_A_CONTRACT.toUpperCase(), L + 14, ny, W - 28, SEMI, 8);
  y += noticeH + GAP + 4;

  // Signature cards
  const sh = 150;
  need(sh + 4);
  const colW = (W - GAP) / 2, rx = L + colW + GAP, sw = colW - PAD * 2;
  tile(L, y, colW, sh);
  tile(rx, y, colW, sh);
  const sy = y + PAD;
  k.label('Respectfully submitted', L + PAD, sy);
  k.label('Approval of estimate', rx + PAD, sy);
  k.text(company.name, L + PAD, sy + 15, MED, 10, { width: sw });
  let ly = sy + 30;
  [`CSLB License #${company.license}`, `${company.address}, ${company.cityStateZip}`, [company.phone, company.email].join('  ·  ')]
    .forEach((t) => { k.text(t, L + PAD, ly, LIGHT, 8.5, { width: sw, color: '#333' }); ly += 11.5; });
  const csig = e.contractorSig;
  const by = (csig && csig.name) || e.preparedBy || settings.contractorSignerName || '';
  const cimg = csig && dataUrlToBuffer(csig.image);
  if (cimg) doc.image(cimg, L + PAD, y + sh - 70, { fit: [sw * 0.6, 34] });
  k.rule(y + sh - 34, L + PAD, L + colW - PAD, '#999');
  k.text(`By${by ? `: ${by}` : ''}`, L + PAD, y + sh - 29, LIGHT, 8, { color: MUTED });
  if (csig) k.text(f.date(new Date(csig.at).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' })), L + PAD, y + sh - 29, LIGHT, 8, { color: MUTED, width: sw, align: 'right' });

  k.wrap('I approve this estimate and would like the contractor to prepare a formal agreement.', rx + PAD, sy + 15, sw, LIGHT, 8.5, { color: '#333' });
  const acc = e.acceptance;
  const img = acc && dataUrlToBuffer(acc.image);
  const sigLine = y + sh - 62;
  if (img) doc.image(img, rx + PAD, sigLine - 34, { fit: [sw * 0.6, 32] });
  k.rule(sigLine, rx + PAD, rx + colW - PAD, '#999');
  k.text('Owner’s signature', rx + PAD, sigLine + 4, LIGHT, 8, { color: MUTED });
  if (acc) {
    k.text(acc.name, rx + PAD, sigLine + 18, REG, 9.5, { width: sw * 0.62 });
    k.text(f.date(new Date(acc.at).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' })), rx + PAD + sw * 0.66, sigLine + 18, REG, 9.5, { width: sw * 0.34 });
  }
  k.rule(sigLine + 31, rx + PAD, rx + PAD + sw * 0.6, '#999');
  k.rule(sigLine + 31, rx + PAD + sw * 0.66, rx + colW - PAD, '#999');
  k.text('Owner’s name', rx + PAD, sigLine + 35, LIGHT, 8, { color: MUTED });
  k.text('Date', rx + PAD + sw * 0.66, sigLine + 35, LIGHT, 8, { color: MUTED });
  y += sh;
  if (acc) { k.text(`Approved electronically ${f.dateTime(acc.at)}${acc.ip ? ` · IP ${acc.ip}` : ''}`, rx, y + 5, LIGHT, 7, { color: MUTED, width: colW, align: 'right' }); }
  footer(doc, k, company, `${company.name}  ·  CSLB #${company.license}  ·  ${company.phone}  ·  Estimate ${e.number}`);

  // Mechanics lien warning (own page)
  doc.addPage();
  doc.rect(0, 0, 612, 6).fill(NAVY);
  y = 60;
  k.label('Notice to owner regarding mechanics lien law', L, y);
  k.text('Mechanics Lien Warning', L, y + 14, LIGHT, 26, { cs: -0.5 });
  y += 56;
  const lienTop = y;
  y += 16;
  TXT.lien.forEach(([head, body]) => {
    doc.font(SEMI).fontSize(10).fillColor(INK).text(head, L + 16, y, { width: W - 32, lineGap: 3, continued: Boolean(head) });
    if (head) doc.font(REG).text(body, { width: W - 32, lineGap: 3 });
    else doc.font(REG).fontSize(10).text(body, L + 16, y, { width: W - 32, lineGap: 3 });
    y = doc.y + 10;
  });
  doc.lineWidth(0.8).strokeColor('#d6d9de').roundedRect(L, lienTop, W, y - lienTop + 6, 6).stroke();
  y += 20;
  k.wrap(TXT.lienEnd, L, y, W, MED, 10);
  y = doc.y + 12;
  const remH = doc.font(SEMI).fontSize(10.5).heightOfString(TXT.lienRemember, { width: W - 32, lineGap: 2 }) + doc.font(REG).fontSize(10).heightOfString(TXT.lienRemember2, { width: W - 32, lineGap: 2 }) + 28;
  doc.roundedRect(L, y, W, remH, 6).fill(NAVY);
  k.wrap(TXT.lienRemember, L + 16, y + 13, W - 32, SEMI, 10.5, { color: '#ffffff' });
  k.wrap(TXT.lienRemember2, L + 16, doc.y + 3, W - 32, REG, 10, { color: '#e8edf5' });
  footer(doc, k, company, `${company.name}  ·  CSLB #${company.license}  ·  Estimate ${e.number}`, false);

  doc.end();
  return out;
}

module.exports = { buildEstimatePdf };
