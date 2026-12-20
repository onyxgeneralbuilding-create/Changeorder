// One-time data updates the owner asked for from the Claude session, applied at startup.
// Each runs once (recorded in settings.migrationsDone) and only when its target matches exactly.
const store = require('./store');

// Dec 2026: fill the owner's "Andrew Roof" job cost sheet (JC-1001) from their closed-job note.
// Replaces the test lines that were on it and sets the job value to $21,000. Keeps the owner's title.
function andrewRoof() {
  const sheet = store.listCosts().find((s) => s.number === 'JC-1001');
  if (!sheet || !/andrew/i.test(sheet.title || '') || sheet.contractId) return 'skipped: JC-1001 is not the unlinked Andrew sheet';
  const L = (cat, date, description, vendor, qty, unit, unitCost) => ({ cat, date, description, vendor: cat === 'labor' ? '' : vendor, qty: String(qty), unit, unitCost: String(unitCost) });
  const lines = [
    L('material', '2026-03-20', '1x6 roof and fascia', '', 1, '', 570),
    L('material', '2026-03-21', '1x6 roof', '', 1, '', 500),
    L('material', '2026-03-23', 'Wood', '', 1, '', 335),
    L('material', '2026-03-23', 'Nails (1/2 box)', '', 1, '', 35),
    L('material', '2026-03-24', 'Flashing', '', 1, '', 810),
    L('material', '2026-03-24', 'Roof material', '', 1, '', 573),
    L('material', '2026-03-24', 'Roof material', '', 1, '', 3929),
    L('material', '2026-03-24', 'Return: vents', '', 1, '', -180),
    L('material', '2026-03-25', 'Paint supplies', '', 1, '', 1100),
    L('material', '2026-03-26', 'Henry roof coating', '', 1, '', 30),
    L('material', '2026-03-27', 'Return: shingles', '', 1, '', -164),
    L('material', '2026-03-28', 'Gutters', '', 1, '', 185),
    L('material', '2026-03-28', 'Tape, masking, silicone', '', 1, '', 58),
    L('material', '2026-03-30', 'Gutter parts', '', 1, '', 120),
    L('material', '2026-03-30', 'Return', 'Home Depot', 1, '', -22),
    L('material', '2026-03-30', 'Return', 'Contractor’s Warehouse', 1, '', -88),
    L('labor', '2026-03-19', 'First week crew (3/19–3/21)', '', 1, 'lot', 1800),
    L('labor', '2026-03-23', 'Honorio', '', 5.5, 'day', 300),
    L('labor', '2026-03-23', 'Ulises', '', 6, 'day', 250),
    L('labor', '2026-03-23', 'Ferney', '', 6, 'day', 200),
    L('labor', '2026-03-23', 'Daniel (roofer)', '', 1, 'lot', 560),
    L('labor', '2026-03-30', 'Last day crew', '', 1, 'day', 500),
    L('other', '2026-03-19', '40-yard dumpster', '', 1, '', 750),
    L('other', '2026-03-19', 'Permit', 'City', 1, '', 220),
    L('other', '2026-03-24', 'Delivery and brushes', '', 1, '', 170),
    L('other', '2026-03-21', 'Crew food', 'Jamba Juice', 1, '', 30),
    L('other', '2026-03-25', 'Crew food', 'El Pollo Loco', 1, '', 33),
    L('other', '2026-03-26', 'Crew food', 'El Pollo Loco', 1, '', 40),
    L('other', '2026-03-26', 'Crew food', 'Jamba Juice', 1, '', 30),
    L('other', '2026-03-27', 'Crew food (pizza)', '', 1, '', 40),
  ];
  store.updateCost(sheet.id, { lines, jobValue: '21000', taxPct: '' });
  return `filled ${lines.length} lines on JC-1001 (${sheet.title})`;
}

// Dec 2026: the owner's closed "Chabad" job (Aug–Sep 2026) from their weekly note. $59,500 job value
// (two payments of $29,750). Owner only: no createdBy and nobody under "Who can see this" (owner asked
// that Yair can't see it). If a Chabad sheet already exists (an earlier "Paste a note" try), it's refilled.
function chabad() {
  const CW = 'Contractor\u2019s Warehouse', HD = 'Home Depot';
  const L = (cat, date, description, vendor, amount) => ({ cat, date: `2026-${date.replace('/', '-')}`, description, vendor: cat === 'labor' ? '' : vendor, qty: '1', unit: '', unitCost: String(amount) });
  const lines = [
    // Week 1
    L('other', '08/03', 'Low boy', '', 575),
    L('other', '08/04', 'Credit card fee', '', 117),
    L('other', '08/04', 'Dumping', '', 110),
    L('other', '08/04', 'Crew lunch', '', 25),
    L('other', '08/05', 'Expense (no note)', '', 40),
    L('material', '08/05', 'Materials', CW, 779),
    L('other', '08/06', 'Low boy', '', 575),
    L('other', '08/06', 'Credit card fee', '', 149),
    L('material', '08/06', 'Materials', HD, 60),
    L('other', '08/06', 'Checks fee', '', 264),
    L('material', '08/07', 'Materials', CW, 3043),
    L('other', '08/07', 'Crew lunch', '', 36),
    L('labor', '08/03', 'Labor, first week', '', 4650),
    // Week 2
    L('other', '08/09', 'Credit card fee', '', 149),
    L('other', '08/11', 'Concrete pump', '', 1550),
    L('other', '08/11', 'Pump', '', 350),
    L('other', '08/12', 'Credit card fee', '', 149),
    L('material', '08/12', 'Materials', CW, 404),
    L('material', '08/13', 'Materials', CW, 234),
    L('other', '08/14', 'Checks fee', '', 264),
    L('material', '08/14', 'Materials', CW, 248),
    L('material', '08/14', 'Refund', CW, -375),
    L('labor', '08/10', 'Labor, second week', '', 4200),
    // Week 3
    L('other', '08/16', 'Credit card fee', '', 165),
    L('material', '08/16', 'Materials', HD, 366),
    L('material', '08/17', 'Materials', CW, 191),
    L('material', '08/17', 'Refund', CW, -411),
    L('material', '08/17', 'Refund', HD, -63),
    L('material', '08/17', 'Gate arm', HD, 76),
    L('material', '08/18', 'Mortar', CW, 261),
    L('other', '08/18', 'Credit card fee', '', 124),
    L('material', '08/19', 'Materials', CW, 77),
    L('material', '08/19', 'Refund', CW, -343),
    L('material', '08/20', 'Materials', 'Ace Hardware', 47),
    L('material', '08/20', 'Materials', CW, 329),
    L('material', '08/21', 'Materials', CW, 317),
    L('material', '08/21', 'Materials', CW, 487),
    L('other', '08/21', 'Crew lunch', '', 20),
    L('labor', '08/17', 'Labor, third week', '', 4500),
    // Week 4
    L('other', '08/24', 'Credit card fee', '', 100),
    L('material', '08/24', 'Materials', CW, 106),
    L('other', '08/24', 'Water and ice', '', 50),
    L('material', '08/25', 'Materials', CW, 165),
    L('material', '08/26', 'Materials', HD, 124),
    L('material', '08/26', 'Materials', CW, 305),
    L('material', '08/26', 'Materials', CW, 259),
    L('other', '08/26', 'Landfill', '', 110),
    L('labor', '08/24', 'Labor, fourth week (5 days)', '', 4500),
    // Week 5
    L('material', '08/31', 'Materials', CW, 397),
    L('material', '08/31', 'Materials', HD, 249),
    L('material', '08/31', 'Materials', HD, 166),
    L('material', '08/31', 'Materials', HD, 110),
    L('material', '09/01', 'Materials', HD, 67),
    L('material', '09/01', 'Materials', HD, 27),
    L('material', '09/01', 'Materials', CW, 207),
    L('material', '09/02', 'Materials', HD, 59),
    L('other', '09/03', 'Landfill', '', 110),
    L('material', '09/03', 'Materials', CW, 25),
    L('material', '09/03', 'Refund', CW, -379),
    L('material', '09/04', 'Gate', HD, 409),
    L('labor', '08/31', 'Labor, fifth week (3 guys)', '', 4200),
    // Week 6
    L('labor', '09/07', 'Labor, rabbi\u2019s house', '', 600),
    L('material', '09/07', 'Lamps', HD, 164),
    L('other', '09/08', 'Landfill', '', 122),
    L('other', '09/08', 'Landfill', '', 110),
    L('material', '09/11', 'Mailbox post and box', 'Mailboss', 219),
    L('other', '09/15', 'Landfill', '', 110),
  ];
  const fields = { title: 'Chabad', contractId: '', jobValue: '59500', taxPct: '', lines, sharedWith: [], createdBy: '', createdByName: '',
    notes: 'Closed job. Paid in full: $29,750 first payment + $29,750 second payment.' };
  const old = store.listCosts().filter((s) => !s.contractId && /chabad/i.test(s.title || ''));
  if (old.length) {
    store.updateCost(old[0].id, fields); // newest one
    return `refilled ${old[0].number} with ${lines.length} lines` + (old.length > 1 ? ` (${old.length - 1} older Chabad sheet(s) left as they were)` : '');
  }
  const sheet = store.createCost(fields);
  return `created ${sheet.number} with ${lines.length} lines`;
}

// Dec 2026: the owner's closed "Jordan" job (Apr–Jul 2026) from their weekly note. $58,125 job value
// (contract $33,500 + four change orders). Owner's sheet, shared with Yair (owner asked that he can see it).
// The extra 04/30 electrician job ($1,600 price, $1,080 cost) is left out, as the note says.
function jordan() {
  const CW = 'Contractor\u2019s Warehouse', HD = 'Home Depot', PL = 'El Pollo Loco';
  const L = (cat, date, description, vendor, amount, qty, unit) => ({ cat, date: `2026-${date.replace('/', '-')}`, description, vendor: cat === 'labor' ? '' : vendor, qty: String(qty || 1), unit: unit || '', unitCost: String(amount) });
  const lines = [
    // Week 1
    L('other', '05/01', 'Electrician deposit (May, no day in note)', '', 700),
    L('other', '04/30', 'Cabinet deposit', '', 1000),
    L('other', '05/28', 'Porta-potty', '', 207),
    L('other', '06/01', 'Landfill', '', 95),
    L('material', '06/01', 'Fence hardware (before refund)', HD, 483),
    L('other', '06/01', 'Crew lunch', PL, 40),
    L('material', '06/02', 'Fence wood', CW, 639),
    L('material', '06/02', 'Materials', HD, 579),
    L('material', '06/03', 'Refund', HD, -181),
    L('material', '06/03', 'Primer, brushes, sandpaper', HD, 70),
    L('material', '06/03', 'Screws, small odds and ends, water', '', 50),
    L('other', '06/03', 'Crew lunch', '', 30),
    L('material', '06/05', 'Materials', CW, 358),
    L('labor', '06/01', 'Labor, first week', '', 2750),
    // Week 2
    L('material', '06/08', 'Materials', CW, 428),
    L('material', '06/08', 'Long screws', HD, 15),
    L('material', '06/09', 'Attic ladder', HD, 440),
    L('other', '06/09', 'Crew lunch', PL, 30),
    L('other', '06/09', 'Ice and water', '', 10),
    L('other', '06/10', 'Landfill', '', 95),
    L('other', '06/10', 'Crew lunch', '', 30),
    L('material', '06/10', 'Fence paint', HD, 195),
    L('material', '06/12', 'Materials', CW, 330),
    L('material', '06/12', 'Concrete', '', 16),
    L('other', '06/12', 'Crew lunch', PL, 30),
    L('labor', '06/08', 'Labor, second week', '', 2750),
    // Week 3
    L('other', '06/13', 'Roofer (Saturday)', '', 350),
    L('material', '06/16', 'Sandpaper, caulking, water, ice', HD, 175),
    L('other', '06/16', 'AC / HVAC sub', '', 2800),
    L('material', '06/17', 'Insulation', CW, 966),
    L('other', '06/17', 'Crew lunch', PL, 43),
    L('other', '06/17', 'Landfill', '', 95),
    L('material', '06/17', 'Materials', HD, 20),
    L('other', '06/17', 'Water and ice', '', 10),
    L('material', '06/18', 'Drywall, stucco molding (cash)', HD, 400),
    L('material', '06/18', 'French door', '', 1314),
    L('material', '06/18', 'Refund', HD, -42),
    L('other', '06/18', 'Ariat T-shirts (gifts)', 'Ariat', 128),
    L('material', '06/19', 'Drywall', CW, 574),
    L('other', '06/19', 'Landfill', '', 95),
    L('material', '06/19', 'Flashing', HD, 38),
    L('other', '06/19', 'Crew lunch', '', 45),
    L('labor', '06/15', 'Labor, third week', '', 3500),
    // Week 4
    L('other', '06/23', 'Gas, ice, water', '', 20),
    L('material', '06/23', 'Return', HD, -11),
    L('material', '06/23', 'Black paper, wall paint', HD, 254),
    L('other', '06/23', 'Gas for pressure washer', '', 12),
    L('labor', '06/23', 'Augusto (cash)', '', 20),
    L('other', '06/24', 'Landfill', '', 95),
    L('material', '06/25', 'Materials', HD, 45),
    L('material', '06/25', 'Primer, paint, door molding, stucco net, concrete for door patch', HD, 488),
    L('material', '06/26', 'Refund', HD, -36),
    L('material', '06/26', 'Black paint and supplies', HD, 133),
    L('other', '06/26', 'Gutters sub ($1,000 Zelle + $1,800 check 5422)', '', 2800),
    L('other', '06/26', 'Electrician (balance)', '', 1700),
    L('other', '06/26', 'Crew lunch', PL, 43),
    L('other', '06/26', 'Crew drinks', 'Mango A Go Go', 27),
    L('labor', '06/22', 'Labor, fourth week', '', 4000),
    // Week 5
    L('other', '06/29', 'Porta-potty', '', 130),
    L('other', '06/30', 'Landfill', '', 95),
    L('other', '07/01', 'Epoxy sub (cash)', '', 1100),
    L('other', '07/01', 'Crew lunch', '', 30),
    L('material', '07/01', 'Materials', CW, 67),
    L('other', '07/02', 'Epoxy sub (cash)', '', 1100),
    L('labor', '06/29', 'Honorio (Mon, Tue, Wed, Thu)', '', 300, 4, 'day'),
    L('labor', '06/29', 'Augusto (Mon, Tue, Thu)', '', 250, 3, 'day'),
    // Week 6 (Moshe fixed the garage door scratch; labor shared with another job: no amounts in the note)
    L('material', '07/06', 'Electrical finish', HD, 236),
    L('labor', '07/07', 'Augusto\u2019s son', '', 200),
    L('material', '07/07', 'Materials', HD, 103),
    L('material', '07/07', 'Smoke detector', HD, 65),
    L('material', '07/07', 'Refund', HD, -54),
    L('other', '07/07', 'Crew lunch', '', 34),
    L('other', '07/07', 'Landfill', '', 85),
    L('material', '07/08', 'Refund', HD, -31),
    // Week 7
    L('labor', '07/13', 'Angel (Mon, Wed last week)', '', 500),
    L('material', '07/13', 'Electrical parts to fix issues', HD, 65),
    L('labor', '07/15', 'Baseboard completion', '', 500),
    L('material', '07/15', 'Materials (cash)', CW, 40),
    L('other', '07/17', 'Cabinets (balance)', '', 2000),
  ];
  const yair = store.listUsers().filter((u) => /yair/i.test(`${u.name} ${u.username}`)).map((u) => u.id);
  const fields = { title: 'Jordan', contractId: '', jobValue: '58125', taxPct: '', lines, sharedWith: yair, createdBy: '', createdByName: '',
    notes: 'Closed job, paid in full. Contract $33,500 + change orders: fence $8,800, gutters $9,675, electrical $4,400, stucco patch and paint $1,750 = $58,125.\n'
      + 'Not included (as in the note): extra electrician work 04/30, $1,600 price, $1,080 cost.\n'
      + 'Profit split from the note: $18,620 / 2 = $9,310.' };
  const old = store.listCosts().filter((s) => !s.contractId && /jordan/i.test(s.title || ''));
  if (old.length) {
    store.updateCost(old[0].id, fields);
    return `refilled ${old[0].number} with ${lines.length} lines, shared with ${yair.length} user(s)`;
  }
  const sheet = store.createCost(fields);
  return `created ${sheet.number} with ${lines.length} lines, shared with ${yair.length} user(s)`;
}

// Dec 2026: show the Jordan profit split (2 ways) under the profit, as the owner asked.
function jordanSplit() {
  const sheet = store.listCosts().find((x) => !x.contractId && /jordan/i.test(x.title || ''));
  if (!sheet) return 'skipped: no Jordan sheet';
  store.updateCost(sheet.id, { splitWays: '2' });
  return `set ${sheet.number} split to 2 ways`;
}

// Dec 2026: split the profit 2 ways on every job Yair is on (sheets he made, sheets on his contracts,
// and sheets shared with him), as the owner asked. Sheets that already have a split are left alone.
function yairSplits() {
  const yair = store.listUsers().filter((u) => /yair/i.test(`${u.name} ${u.username}`)).map((u) => u.id);
  if (!yair.length) return 'skipped: no Yair user';
  const hit = store.listCosts().filter((x) => !x.splitWays && (yair.includes(x.createdBy) || (x.sharedWith || []).some((id) => yair.includes(id))));
  hit.forEach((x) => store.updateCost(x.id, { splitWays: '2' }));
  return `split 2 ways: ${hit.map((x) => x.number).join(', ') || 'none'}`;
}

// Dec 2026: the owner's in-progress Jordan electrical and fence job (the owner's second note dropped the cabinets
// and paint jobs), shared with Yair and split 2 ways.
// Matched by exact title so the first "Jordan" sheet is never touched.
function upsertSheet(title, fields) {
  const yair = store.listUsers().filter((u) => /yair/i.test(`${u.name} ${u.username}`)).map((u) => u.id);
  const all = { title, contractId: '', taxPct: '', sharedWith: yair, splitWays: '2', createdBy: '', createdByName: '', ...fields };
  const old = store.listCosts().find((x) => !x.contractId && (x.title || '').trim().toLowerCase() === title.toLowerCase());
  if (old) { store.updateCost(old.id, all); return `refilled ${old.number} (${title}, ${fields.lines.length} lines)`; }
  return `created ${store.createCost(all).number} (${title}, ${fields.lines.length} lines)`;
}
const JL = (cat, date, description, vendor, amount) => ({ cat, date: `2026-${date.replace('/', '-')}`, description, vendor: cat === 'labor' ? '' : vendor, qty: '1', unit: '', unitCost: String(amount) });

function jordanMore() {
  const HD = 'Home Depot', L = JL;
  const fence = [
    // Stage 1
    L('other', '07/06', 'Permit fees, electrical', '', 232),
    L('other', '07/08', 'Dumping team', '', 400),
    L('other', '07/08', 'Checks fee', '', 527),
    L('material', '07/09', 'Rebar and materials', '', 138),
    L('material', '07/09', 'Electrical supplies', 'Electric store', 137),
    L('other', '07/09', 'Landfill, round 1', '', 85),
    L('other', '07/09', 'Landfill, round 2', '', 85),
    L('other', '07/10', 'Elder, down payment (check)', '', 2500),
    L('other', '07/10', 'Landfill, round 1', '', 85),
    L('other', '07/10', 'Landfill, round 2', '', 88),
    L('material', '07/10', 'Epoxy and bags', HD, 152),
    L('other', '07/13', 'Landfill', '', 85),
    L('other', '07/14', 'Elder (cash)', '', 2500),
    L('labor', '07/15', 'Stage 1 labor (cash)', '', 4000),
    L('other', '07/15', 'Landfill', '', 85),
    // Stage 2
    L('labor', '10/01', 'Stage 2 labor (no date in note)', '', 4000),
    L('material', '08/05', 'Electrical (Moshe paid)', 'Southland Electric', 4783),
    L('material', '09/28', '4 smoke detectors', 'Costco', 164),
    L('other', '09/30', 'Trash bags', '', 30),
    L('other', '10/02', 'Checks fee ($5k)', '', 263),
    L('other', '10/05', 'Landfill, asphalt', '', 30),
    L('other', '10/05', 'Landfill, clean dirt', '', 20),
    L('other', '10/06', 'Landfill, clean dirt', '', 20),
    L('other', '10/07', 'Elder (check)', '', 3000),
    L('other', '10/12', 'Food, water, ice', '', 50),
    L('material', '10/12', 'Bricks, concrete', HD, 311),
    L('material', '10/12', 'Stone', HD, 65),
    L('material', '10/12', 'Stone, concrete', HD, 371),
    L('material', '10/14', 'Materials', HD, 83),
    L('material', '10/14', 'Materials', HD, 579),
    L('other', '10/14', 'Trash disposal (Honorio)', '', 50),
    L('material', '10/14', 'Return', HD, -17),
    L('material', '10/15', 'Materials', HD, 625),
    L('other', '10/15', 'Machine rental', HD, 124),
    L('labor', '10/20', 'Extra labor: fence shotcrete and asphalt (no date in note)', '', 3000),
    L('labor', '10/27', 'Extra labor: continue fence, paint concrete, drywall patch', '', 1500),
    L('material', '10/26', 'Materials', HD, 157),
    L('material', '10/26', 'Paint', HD, 77),
    L('material', '10/27', 'Materials', HD, 94),
    L('labor', '10/27', 'Labor, clean dirt', '', 1000),
    L('other', '10/27', 'Checks fee', '', 131),
    L('other', '10/27', 'Welder (stainless)', '', 575),
    L('other', '10/28', 'Landfill', '', 80),
    L('other', '10/29', 'Elder, final inspection (no date in note)', '', 3000),
  ];
  return upsertSheet('Jordan electrical and fence', { jobValue: '63850', lines: fence,
    notes: 'IN PROGRESS. Total $63,850.\n'
      + 'Received: 07/07 $19,500 stage 1 check. 10/01 $19,500 stage 2 check. $14,850 fence and sink, extend fence, fix step stone, paint concrete.\n'
      + 'Still to come: $10,000.\n'
      + 'Elder\u2019s $3,000 for final inspection is counted as a cost.' });
}

// Dec 2026: the owner's closed Jordan cabinets change order ($10,500), its own sheet, shared with Yair, split 2 ways.
function jordanCabinets() {
  const HD = 'Home Depot', L = JL;
  const lines = [
    L('other', '07/26', 'Old cabinet guy (cash, lost)', '', 1000),
    L('other', '07/27', 'Elder: other electricians\u2019 corrections, new line for 3 plugs (no date in note)', '', 1500),
    L('labor', '08/01', 'Augusto, drywall patching', '', 300),
    L('material', '09/15', 'Cabinet parts', '', 1694),
    L('labor', '09/15', 'Helper (cash)', '', 100),
    L('material', '09/16', 'Materials', HD, 247),
    L('material', '09/16', 'Extra cabinet molding', '', 127),
    L('material', '09/16', 'Hangers', 'Amazon', 44),
    L('material', '09/16', 'Order (after return)', 'Amazon', 43),
    L('material', '09/17', 'Concrete', 'Ace Hardware', 68),
    L('material', '09/17', '5 brackets', HD, 73),
    L('material', '09/18', 'Return: 3 brackets', HD, -44),
    L('other', '09/18', 'Landfill', '', 110),
    L('labor', '09/15', '2 guys, 2 days', '', 1000),
    L('labor', '09/17', '2 guys, 2 days', '', 1000),
    L('material', '09/22', 'Metal brackets for attic repair, 2x4', HD, 42),
    L('labor', '09/26', 'Augusto, Saturday paint', '', 250),
    L('material', '09/28', 'Paint', 'Sherwin-Williams', 93),
  ];
  return upsertSheet('Jordan cabinets change order', { jobValue: '10500', lines,
    notes: 'Closed, paid in full ($10,500). 50% split ($1,426) paid.' });
}

// Dec 2026: the owner's closed Jordan extra paint job ($3,300), its own sheet, shared with Yair, split 2 ways.
function jordanPaint() {
  const lines = [
    JL('labor', '10/01', 'Labor (no date in note)', '', 800),
    JL('material', '10/01', 'Materials', 'Home Depot', 121),
  ];
  return upsertSheet('Jordan extra paint job', { jobValue: '3300', lines,
    notes: 'Closed, paid in full ($3,300). 50% split ($1,190) paid in cash.' });
}

// Dec 2026: Job Costs got an Open / Closed status. Mark the jobs the owner's notes called closed.
function closedJobs() {
  // Titles may have been renamed by the owner (e.g. "Chabad wall + storage", "Jordan - Round 1 (garage + fences)").
  // Every Andrew, Chabad and Jordan sheet is closed except the in-progress Jordan electrical and fence job.
  const isClosed = (t) => /andrew|chabad/i.test(t) || (/jordan/i.test(t) && !/electrical/i.test(t));
  const hit = store.listCosts().filter((x) => !x.contractId && !x.closed && isClosed(x.title || ''));
  hit.forEach((x) => store.updateCost(x.id, { closed: true, closedAt: x.updatedAt || new Date().toISOString() }));
  return `closed: ${hit.map((x) => `${x.number} ${x.title}`).join(', ') || 'none'}`;
}

// Dec 2026: the owner asked to take Elder's $3,000 final inspection off the Jordan electrical and fence sheet
// (not paid yet). Removes only that line; the note says it's still to pay.
function jordanNoFinal() {
  const sheet = store.listCosts().find((x) => !x.contractId && /jordan/i.test(x.title || '') && /electrical/i.test(x.title || ''));
  if (!sheet) return 'skipped: no Jordan electrical sheet';
  const isFinal = (l) => /elder/i.test(l.description || '') && /final inspection/i.test(l.description || '') && Number(l.unitCost) === 3000;
  const lines = (sheet.lines || []).filter((l) => !isFinal(l));
  if (lines.length === (sheet.lines || []).length) return `skipped: no final inspection line on ${sheet.number}`;
  const notes = String(sheet.notes || '').replace('Elder\u2019s $3,000 for final inspection is counted as a cost.', 'Elder\u2019s $3,000 for final inspection is not paid yet, so it isn\u2019t counted.');
  store.updateCost(sheet.id, { lines, notes });
  return `removed the Elder final inspection line from ${sheet.number}`;
}

const MIGRATIONS = { 'andrew-roof-2026-12': andrewRoof, 'chabad-2026-12': chabad, 'jordan-2026-12': jordan, 'jordan-split-2026-12': jordanSplit, 'yair-splits-2026-12': yairSplits, 'jordan-more-2026-12': jordanMore, 'jordan-cabinets-2026-12': jordanCabinets, 'jordan-paint-2026-12': jordanPaint, 'closed-jobs-2026-12': closedJobs, 'jordan-no-final-2026-12': jordanNoFinal };

function runMigrations() {
  const done = { ...(store.getSettings().migrationsDone || {}) };
  let changed = false;
  Object.entries(MIGRATIONS).forEach(([key, fn]) => {
    if (done[key]) return;
    try {
      const result = fn();
      console.log(`Migration ${key}: ${result}`);
      done[key] = { at: new Date().toISOString(), result };
      changed = true;
    } catch (e) {
      console.error(`Migration ${key} failed: ${e.message}`); // retried on the next start
    }
  });
  if (changed) store.updateSettings({ migrationsDone: done });
}

module.exports = { runMigrations };
