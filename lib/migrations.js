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

const MIGRATIONS = { 'andrew-roof-2026-12': andrewRoof, 'chabad-2026-12': chabad };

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
