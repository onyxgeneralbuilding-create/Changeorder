// Subcontractors: a shared company phonebook. Everyone on the team sees all subs and can add them;
// the owner, or whoever added a sub, can edit or remove it.
const store = require('./store');
const V = require('./views-subs');

const FIELDS = ['companyName', 'contactName', 'trade', 'license', 'phone', 'email', 'address', 'cityStateZip', 'licenseExpires', 'glExpires', 'wcExpires', 'notes'];
const DATES = ['licenseExpires', 'glExpires', 'wcExpires'];

function readForm(body) {
  const s = {};
  FIELDS.forEach((k) => { s[k] = String(body[k] ?? '').replace(/\r\n/g, '\n').trim().slice(0, k === 'notes' ? 4000 : 200); });
  DATES.forEach((k) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s[k])) s[k] = ''; });
  return s;
}
function validate(s) {
  if (!s.companyName && !s.contactName) return 'Please enter a company name or a contact person.';
  if (s.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)) return 'The email address doesn’t look right. Please check it.';
  return null;
}

module.exports = function subRoutes(app, h) {
  const { company, html, setFlash, takeFlash, requireLogin, isOwner, creator, notFound } = h;
  const canEdit = (req, s) => isOwner(req) || s.createdBy === req.user.id;
  const load = (req, res, next) => {
    const s = store.getSub(req.params.id);
    if (!s) return notFound(res);
    req.sub = s;
    next();
  };
  const editable = (req, res, next) => (canEdit(req, req.sub) ? next() : notFound(res));

  app.get('/subcontractors', requireLogin, (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const trade = String(req.query.trade || '');
    const subs = store.listSubs()
      .filter((s) => !trade || s.trade === trade)
      .filter((s) => !q || [s.companyName, s.contactName, s.trade, s.phone, s.email, s.license, s.cityStateZip].join(' ').toLowerCase().includes(q));
    html(res, V.subsPage({ company, subs, q: req.query.q || '', trade, flash: takeFlash(req) }));
  });

  app.get('/subcontractors/new', requireLogin, (req, res) => html(res, V.subForm({ company, isNew: true })));

  app.post('/subcontractors', requireLogin, (req, res) => {
    const s = readForm(req.body);
    const err = validate(s);
    if (err) return html(res, V.subForm({ company, sub: s, isNew: true, error: err }), 400);
    const saved = store.createSub({ ...s, ...creator(req) });
    setFlash(req, `${V.subName(saved)} saved.`);
    res.redirect(`/subcontractors/${saved.id}`);
  });

  app.get('/subcontractors/:id', requireLogin, load, (req, res) => {
    html(res, V.subDetail({ company, sub: req.sub, canEdit: canEdit(req, req.sub), flash: takeFlash(req) }));
  });

  app.get('/subcontractors/:id/edit', requireLogin, load, editable, (req, res) => html(res, V.subForm({ company, sub: req.sub, isNew: false })));

  app.post('/subcontractors/:id', requireLogin, load, editable, (req, res) => {
    const s = readForm(req.body);
    const err = validate(s);
    if (err) return html(res, V.subForm({ company, sub: { ...req.sub, ...s }, isNew: false, error: err }), 400);
    store.updateSub(req.sub.id, s);
    setFlash(req, 'Subcontractor saved.');
    res.redirect(`/subcontractors/${req.sub.id}`);
  });

  app.post('/subcontractors/:id/delete', requireLogin, load, editable, (req, res) => {
    store.deleteSub(req.sub.id);
    setFlash(req, `${V.subName(req.sub)} removed from Subcontractors.`);
    res.redirect('/subcontractors');
  });
};
