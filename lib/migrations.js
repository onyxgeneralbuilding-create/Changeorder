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

const MIGRATIONS = { 'andrew-roof-2026-12': andrewRoof };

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
