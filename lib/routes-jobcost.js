// Job Costs (internal only): material, labor and other costs per job, with profit vs. the contract.
// Never shown to customers and never put on a PDF or email.
// The owner sees every sheet; a team member sees the sheets for their own contracts, ones they made,
// and any sheet the owner shares with them ("Who can see this" on the form: `sharedWith` user ids).
const store = require('./store');
const f = require('./format');
const J = require('./jobcost');
const V = require('./views-jobcost');

const asList = (v) => (Array.isArray(v) ? v : v === undefined ? [] : [v]);
const CATS = J.CATS.map(([k]) => k);

function readForm(body) {
  const cats = asList(body.cat), descs = asList(body.desc), qtys = asList(body.qty), units = asList(body.unit), costs = asList(body.cost), vendors = asList(body.vendor), dates = asList(body.date);
  const lines = cats.map((cat, i) => {
    const description = String(descs[i] || '').trim().slice(0, 200);
    const qtyRaw = String(qtys[i] ?? '').trim();
    const cost = f.parseMoney(costs[i]);
    let qty = qtyRaw === '' ? null : Number(qtyRaw.replace(/,/g, ''));
    if (qty !== null && !isFinite(qty)) qty = null;
    if (qty === null && cost !== null) qty = 1; // a cost with no quantity counts once
    const c = CATS.includes(cat) ? cat : 'other';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(dates[i] || '')) ? String(dates[i]) : '';
    return { cat: c, description, date, vendor: c === 'labor' ? '' : String(vendors[i] || '').trim().slice(0, 80), qty: qty === null ? '' : String(qty), unit: String(units[i] || '').trim().slice(0, 20), unitCost: cost === null ? '' : String(J.cents(cost)) };
  }).filter((l) => l.description || l.unitCost !== '');
  const tax = parseFloat(String(body.taxPct || '').replace(/[%\s]/g, ''));
  const jv = f.parseMoney(body.jobValue);
  const ways = parseInt(String(body.splitWays || ''), 10);
  return {
    splitWays: ways >= 2 && ways <= 10 ? String(ways) : '',
    lines,
    taxPct: isFinite(tax) && tax > 0 ? String(Math.min(tax, 25)) : '',
    notes: String(body.notes || '').replace(/\r\n/g, '\n').trim().slice(0, 4000),
    title: String(body.title || '').trim().slice(0, 120),
    jobValue: jv === null ? '' : String(J.cents(Math.abs(jv))),
  };
}

module.exports = function jobCostRoutes(app, h) {
  const { company, html, setFlash, takeFlash, requireLogin, isOwner, creator, notFound } = h;
  const canSee = (req, s) => s && (isOwner(req) || s.createdBy === req.user.id || (s.sharedWith || []).includes(req.user.id));
  // Only the owner picks who a sheet is shared with; team members keep what was set.
  const readShare = (req, fallback) => {
    if (!isOwner(req)) return fallback;
    const ids = new Set(store.listUsers().map((u) => u.id));
    return asList(req.body.share).filter((id) => ids.has(id));
  };
  const team = (req) => (isOwner(req) ? store.listUsers() : []);
  const canSeeContract = (req, c) => c && c.type === 'hic' && (isOwner(req) || c.createdBy === req.user.id);
  const load = (req, res, next) => {
    const s = store.getCost(req.params.id);
    if (!canSee(req, s)) return notFound(res);
    req.sheet = s;
    next();
  };

  app.get('/job-costs', requireLogin, (req, res) => {
    const rows = store.listCosts().filter((s) => canSee(req, s)).map((s) => ({ s, t: J.totals(s) }));
    const filter = ['open', 'closed'].includes(req.query.status) ? req.query.status : '';
    html(res, V.costsPage({ company, rows, filter, flash: takeFlash(req) }));
  });

  app.get('/job-costs/new', requireLogin, (req, res) => {
    const id = req.query.contract;
    if (!id) {
      const contracts = store.listOrders().filter((o) => canSeeContract(req, o) && !store.costForContract(o.id));
      return html(res, V.pickJob({ company, contracts }));
    }
    if (id !== 'none') {
      const c = store.getOrder(id);
      if (!canSeeContract(req, c)) return notFound(res);
      const existing = store.costForContract(c.id);
      if (existing) return res.redirect(`/job-costs/${existing.id}/edit`); // one sheet per contract
    }
    // New sheets are shared with the whole team by default; the owner can untick anyone.
    const sheet = { number: store.peekCostNumber(), contractId: id === 'none' ? '' : id, lines: [], sharedWith: store.listUsers().map((u) => u.id) };
    html(res, V.costForm({ company, sheet, t: J.totals(sheet), isNew: true, vendors: J.knownVendors(), team: team(req) }));
  });

  app.post('/job-costs', requireLogin, (req, res) => {
    const c = req.body.contractId && store.getOrder(req.body.contractId);
    if (req.body.contractId && !canSeeContract(req, c)) return notFound(res);
    if (c && store.costForContract(c.id)) return res.redirect(`/job-costs/${store.costForContract(c.id).id}`);
    const fields = readForm(req.body);
    if (!c && !fields.title) {
      const sheet = { number: store.peekCostNumber(), contractId: '', ...fields, sharedWith: readShare(req, []) };
      return html(res, V.costForm({ company, sheet, t: J.totals(sheet), isNew: true, error: 'Give the job a name.', vendors: J.knownVendors(), team: team(req) }), 400);
    }
    // Linked sheets belong to whoever owns the contract, so that team member can see them too.
    const owner = c ? { createdBy: c.createdBy, createdByName: c.createdByName } : creator(req);
    const sheet = store.createCost({ ...fields, contractId: c ? c.id : '', title: c ? '' : fields.title, jobValue: c ? '' : fields.jobValue, ...owner, sharedWith: readShare(req, []) });
    setFlash(req, `Job cost ${sheet.number} saved.`);
    res.redirect(`/job-costs/${sheet.id}`);
  });

  app.get('/job-costs/:id', requireLogin, load, (req, res) => {
    const names = Object.fromEntries(store.listUsers().map((u) => [u.id, u.name]));
    html(res, V.costDetail({ company, sheet: req.sheet, t: J.totals(req.sheet), flash: takeFlash(req), sharedNames: isOwner(req) ? (req.sheet.sharedWith || []).map((id) => names[id]).filter(Boolean) : null, canOpenContract: (c) => canSeeContract(req, c) }));
  });

  // "Paste a note": Claude turns a rough job note into lines; the page fills them in for review.
  const noteUse = new Map(); // user id -> recent request times (20 an hour each)
  app.post('/api/job-costs/parse-note', requireLogin, require('express').json({ limit: '60kb' }), async (req, res) => {
    const now = Date.now();
    const recent = (noteUse.get(req.user.id) || []).filter((x) => now - x < 60 * 60 * 1000);
    if (recent.length >= 20) return res.status(429).json({ error: 'That’s a lot of notes this hour. Please try again a bit later.' });
    noteUse.set(req.user.id, [...recent, now]);
    const note = String((req.body || {}).note || '').trim().slice(0, 20000);
    if (note.length < 3) return res.status(400).json({ error: 'Paste your note first.' });
    try {
      res.json(await require('./ai').parseCostNote(note, f.todayISO()));
    } catch (e) {
      console.error(`Job cost note failed (${e.status || '-'}): ${e.message}`);
      if (e.status === 401) return res.status(503).json({ error: 'The AI key has expired or isn’t valid. Make a new key at platform.claude.com and update ANTHROPIC_API_KEY in Render.' });
      res.status([503, 422, 502].includes(e.status) ? e.status : 502).json({ error: [503, 422].includes(e.status) || e.status === 502 && /answer/.test(e.message) ? e.message : 'Claude couldn’t be reached right now. Please try again in a minute.' });
    }
  });

  app.get('/job-costs/:id/edit', requireLogin, load, (req, res) => {
    html(res, V.costForm({ company, sheet: req.sheet, t: J.totals(req.sheet), isNew: false, vendors: J.knownVendors(), team: team(req) }));
  });

  app.post('/job-costs/:id', requireLogin, load, (req, res) => {
    const fields = readForm(req.body);
    const linked = Boolean(req.sheet.contractId && store.getOrder(req.sheet.contractId));
    if (!linked && !fields.title) {
      const sheet = { ...req.sheet, ...fields, sharedWith: readShare(req, req.sheet.sharedWith || []) };
      return html(res, V.costForm({ company, sheet, t: J.totals(sheet), isNew: false, error: 'Give the job a name.', vendors: J.knownVendors(), team: team(req) }), 400);
    }
    const sharedWith = readShare(req, req.sheet.sharedWith || []);
    store.updateCost(req.sheet.id, linked ? { lines: fields.lines, taxPct: fields.taxPct, notes: fields.notes, splitWays: fields.splitWays, sharedWith } : { ...fields, sharedWith });
    setFlash(req, 'Job cost saved.');
    res.redirect(`/job-costs/${req.sheet.id}`);
  });

  // Owner marks a job closed / settled, or reopens it.
  app.post('/job-costs/:id/status', requireLogin, load, (req, res) => {
    if (!isOwner(req)) return notFound(res);
    const closed = req.body.closed === '1';
    store.updateCost(req.sheet.id, { closed, closedAt: closed ? new Date().toISOString() : '' });
    setFlash(req, closed ? `${req.sheet.number} marked closed.` : `${req.sheet.number} reopened.`);
    res.redirect(`/job-costs/${req.sheet.id}`);
  });

  app.post('/job-costs/:id/delete', requireLogin, load, (req, res) => {
    store.deleteCost(req.sheet.id);
    setFlash(req, `Job cost ${req.sheet.number} deleted.`);
    res.redirect('/job-costs');
  });
};
