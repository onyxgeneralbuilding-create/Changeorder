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

const MIGRATIONS = { 'andrew-roof-2026-12': andrewRoof, 'chabad-2026-12': chabad, 'jordan-2026-12': jordan, 'jordan-split-2026-12': jordanSplit, 'yair-splits-2026-12': yairSplits };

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
