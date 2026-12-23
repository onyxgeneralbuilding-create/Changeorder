// Estimates (bid proposals): create, email, customer approval, turn into a contract.
const store = require('./store');
const notify = require('./notify');
const f = require('./format');
const E = require('./estimates');
const V = require('./views-estimates');
const { buildEstimatePdf } = require('./pdf-estimate');

const FIELDS = ['number', 'date', 'projectName', 'customerId', 'ownerName', 'owner2Name', 'ownerAddress', 'ownerCityStateZip', 'ownerPhone', 'ownerEmail',
  'workAddress', 'workCityStateZip', 'description', 'price', 'paymentTerms', 'startDate', 'durationDays', 'validDays', 'notes'];

function readForm(body) {
  const e = {};
  FIELDS.forEach((k) => { e[k] = String(body[k] ?? '').replace(/\r\n/g, '\n').trim(); });
  e.items = []; // the owner didn't want line items: one scope and one total, like the paper Bid-Proposal
  { const p = f.parseMoney(e.price); e.price = p === null ? '' : String(E.cents(Math.abs(p))); }
  e.durationDays = e.durationDays ? String(Math.abs(parseInt(e.durationDays, 10) || 0) || '') : '';
  e.validDays = e.validDays ? String(Math.abs(parseInt(e.validDays, 10) || 0) || '') : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) e.date = f.todayISO();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.startDate)) e.startDate = '';
  if (!e.projectName) e.projectName = e.workAddress || e.ownerAddress || e.ownerName;
  return e;
}

function validate(e) {
  if (!e.ownerName) return 'Please enter the customer’s name.';
  if (e.ownerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.ownerEmail)) return 'The customer’s email address doesn’t look right. Please check it.';
  if (!e.description) return 'Please describe the scope of work.';
  if (!(Number(e.price) > 0)) return 'Please enter the Total price.';
  return null;
}

// Older estimates made with line items: fold them into the scope and the total.
function flattenItems(e) {
  if (!(e.items || []).length) return { items: [] };
  const lines = e.items.map((it) => `- ${it.description}`).join('\n');
  return { items: [], price: e.price || String(E.total(e)), description: [e.description, lines].filter(Boolean).join('\n') };
}

module.exports = function estimateRoutes(app, h) {
  const { company, html, setFlash, takeFlash, requireLogin, isOwner, creator, pastCustomers, attachCustomer, customerPrefill, notFound, appUrl } = h;
  const canSee = (req, e) => e && (isOwner(req) || e.createdBy === req.user.id);
  const link = (e) => `${appUrl}/e/${e.token}`;

  // "Seen" tracking (owner's request, Dec 2026): the first time the customer opens the email
  // (a tiny image in it loads) or the online estimate / its PDF. Logged-in team views don't count.
  function markSeen(e, how) {
    const now = new Date().toISOString();
    const patch = { lastSeenAt: now };
    if (!e.seenAt) { patch.seenAt = now; patch.seenHow = how; }
    if (how === 'email' && !e.emailOpenedAt) patch.emailOpenedAt = now;
    if (how !== 'email' && !e.linkOpenedAt) patch.linkOpenedAt = now;
    if (['draft', 'sent'].includes(e.status)) patch.status = 'viewed';
    store.updateEstimate(e.id, patch);
    if (patch.emailOpenedAt) store.addEstimateEvent(e.id, 'Customer opened the email');
    if (patch.linkOpenedAt) store.addEstimateEvent(e.id, how === 'pdf' ? 'Customer opened the PDF online' : 'Opened by customer');
  }

  const escH = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function emailHtml(e, { first, note }) {
    const p = (t) => `<p style="margin:0 0 14px">${t}</p>`;
    return `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:560px">
${p(`Hi ${escH(first)},`)}
${p(`Thank you for the opportunity. Attached is our estimate for ${escH(e.projectName)}.`)}
${p(`<b>Total: ${escH(f.money(E.total(e)))}</b>${E.validUntil(e) ? `<br>Valid until: ${escH(f.date(E.validUntil(e)))}` : ''}`)}
${note ? p(escH(note).replace(/\n/g, '<br>')) : ''}
<p style="margin:20px 0"><a href="${escH(link(e))}" style="background:#082A56;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;display:inline-block">Review &amp; approve online</a></p>
${p(`Thank you,<br>${[e.preparedBy, company.name, company.phone, company.email].filter(Boolean).map(escH).join('<br>')}`)}
<img src="${escH(link(e))}/seen.gif" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px">
</div>`;
  }
  const pdfName = (e) => `Estimate-${e.number}${e.projectName ? `-${e.projectName.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-')}` : ''}${e.acceptance ? '-APPROVED' : ''}.pdf`;
  const pdfOf = (e) => buildEstimatePdf({ estimate: e, company, settings: store.getSettings() });
  const sendPdf = (res, buf, name, download) => res.type('pdf').set('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename="${name}"`).send(buf);
  // Whose name goes on "Respectfully submitted · By": the team member, or the owner's signer name.
  const preparedBy = (req) => (isOwner(req) ? store.getSettings().contractorSignerName || '' : req.user.name);
  const notifyTo = (e) => [process.env.NOTIFY_EMAIL || company.email, e.createdBy && store.getUser(e.createdBy)?.email].filter(Boolean).join(', ');

  // The owner's saved signature (Settings) — never put on a team member's estimate automatically.
  function applySavedSignature(e) {
    const s = store.getSettings();
    if (!s.contractorSignature || e.contractorSig) return false;
    store.updateEstimate(e.id, { contractorSig: { name: s.contractorSignerName || '', image: s.contractorSignature, at: new Date().toISOString(), method: 'saved' } });
    store.addEstimateEvent(e.id, `Signed by ${s.contractorSignerName || 'contractor'}`);
    return true;
  }

  function load(req, res, next) {
    const e = store.getEstimate(req.params.id);
    if (!canSee(req, e)) return notFound(res);
    req.est = e;
    next();
  }

  app.get('/estimates', requireLogin, (req, res) => {
    const list = store.listEstimates().filter((e) => canSee(req, e));
    html(res, V.estimatesPage({ company, estimates: list, filter: req.query.status || '', flash: takeFlash(req) }));
  });

  app.get('/estimates/new', requireLogin, (req, res) => {
    const est = { number: store.peekEstimateNumber(), date: f.todayISO(), validDays: '30', items: [], ...customerPrefill(req) };
    html(res, V.estimateForm({ company, est, isNew: true, pastCustomers: pastCustomers(req) }));
  });

  app.post('/estimates', requireLogin, (req, res) => {
    const fields = readForm(req.body);
    const err = validate(fields);
    if (err) return html(res, V.estimateForm({ company, est: fields, isNew: true, pastCustomers: pastCustomers(req), error: err }), 400);
    const est = store.createEstimate({ ...attachCustomer(req, fields), preparedBy: preparedBy(req), ...creator(req) });
    setFlash(req, `Estimate ${est.number} saved. Review it, then email it to the customer.`);
    res.redirect(`/estimates/${est.id}`);
  });

  app.get('/estimates/:id', requireLogin, load, (req, res) => {
    const e = req.est;
    const c = e.contractId && store.getOrder(e.contractId);
    html(res, V.estimateDetail({ company, est: e, link: link(e), emailReady: notify.emailConfigured(), flash: takeFlash(req), contract: c || null, settings: store.getSettings(), owner: isOwner(req), myName: req.user.name }));
  });

  app.get('/estimates/:id/edit', requireLogin, load, (req, res) => {
    if (req.est.acceptance) return res.redirect(`/estimates/${req.est.id}`);
    html(res, V.estimateForm({ company, est: { ...req.est, ...flattenItems(req.est) }, isNew: false, pastCustomers: pastCustomers(req) }));
  });

  app.post('/estimates/:id', requireLogin, load, (req, res) => {
    if (req.est.acceptance) { setFlash(req, 'Approved estimates can’t be edited. Duplicate it to make a new version.', 'error'); return res.redirect(`/estimates/${req.est.id}`); }
    const fields = readForm(req.body);
    const err = validate(fields);
    if (err) return html(res, V.estimateForm({ company, est: { ...req.est, ...fields }, isNew: false, pastCustomers: pastCustomers(req), error: err }), 400);
    attachCustomer(req, fields);
    // Editing changes what was signed, so the contractor signs again.
    store.updateEstimate(req.est.id, { ...fields, contractorSig: null });
    store.addEstimateEvent(req.est.id, 'Estimate edited');
    setFlash(req, 'Changes saved.');
    res.redirect(`/estimates/${req.est.id}`);
  });

  // Contractor signature: the owner's saved one, or drawn with a finger (owner or team member).
  app.post('/estimates/:id/sign', requireLogin, load, (req, res) => {
    const e = req.est;
    if (e.acceptance) { setFlash(req, 'This estimate is already approved.', 'error'); return res.redirect(`/estimates/${e.id}`); }
    if (req.body.mode === 'saved') {
      if (!isOwner(req) || !applySavedSignature(e)) setFlash(req, 'Save your signature in Settings first.', 'error');
      else setFlash(req, 'Signed.');
      return res.redirect(`/estimates/${e.id}`);
    }
    const name = String(req.body.name || '').trim().slice(0, 120);
    const image = String(req.body.signature || '');
    if (!name) { setFlash(req, 'Type your name to sign.', 'error'); return res.redirect(`/estimates/${e.id}`); }
    if (!image.startsWith('data:image/png;base64,') || image.length < 500 || image.length > 400000) { setFlash(req, 'Please sign in the box.', 'error'); return res.redirect(`/estimates/${e.id}`); }
    store.updateEstimate(e.id, { contractorSig: { name, image, at: new Date().toISOString(), method: 'drawn' }, preparedBy: name });
    store.addEstimateEvent(e.id, `Signed by ${name}`);
    setFlash(req, 'Signed.');
    res.redirect(`/estimates/${e.id}`);
  });

  app.post('/estimates/:id/unsign', requireLogin, load, (req, res) => {
    if (!req.est.acceptance && req.est.contractorSig) {
      store.updateEstimate(req.est.id, { contractorSig: null });
      store.addEstimateEvent(req.est.id, 'Contractor signature removed');
    }
    res.redirect(`/estimates/${req.est.id}`);
  });

  app.get('/estimates/:id/pdf', requireLogin, load, async (req, res, next) => {
    try { sendPdf(res, await pdfOf(req.est), pdfName(req.est), req.query.download); } catch (e) { next(e); }
  });

  app.post('/estimates/:id/duplicate', requireLogin, load, (req, res) => {
    const src = req.est;
    const copy = Object.fromEntries(FIELDS.filter((k) => k !== 'number').map((k) => [k, src[k]]));
    const est = store.createEstimate({ ...copy, date: f.todayISO(), ...flattenItems(src), preparedBy: src.preparedBy, createdBy: src.createdBy, createdByName: src.createdByName });
    store.addEstimateEvent(est.id, `Copied from ${src.number}`);
    setFlash(req, `Estimate ${est.number} created as a copy of ${src.number}.`);
    res.redirect(`/estimates/${est.id}`);
  });

  app.post('/estimates/:id/send', requireLogin, load, async (req, res) => {
    let e = req.est;
    // Like contracts: the owner's own estimates go out signed when "auto-sign" is on.
    if (isOwner(req) && !e.createdBy && store.getSettings().autoSign !== false && applySavedSignature(e)) e = store.getEstimate(e.id);
    const email = String(req.body.email || '').trim();
    const note = String(req.body.note || '').trim();
    try {
      if (!email) throw new Error('Enter the customer’s email address.');
      const buf = await pdfOf(e);
      const first = (e.ownerName || '').split(' ')[0];
      await notify.sendEmail({
        to: email, replyTo: company.email,
        subject: `Estimate ${e.number} – ${e.projectName} – ${f.money(E.total(e))}`,
        text: [`Hi ${first},`, '', `Thank you for the opportunity. Attached is our estimate for ${e.projectName}.`, '',
          `Total: ${f.money(E.total(e))}`, E.validUntil(e) ? `Valid until: ${f.date(E.validUntil(e))}` : '', note && `\n${note}`, '',
          'You can review and approve it online here:', link(e), '',
          'Thank you,', e.preparedBy || '', company.name, company.phone, company.email].filter((x) => x !== false && x !== undefined).join('\n').replace(/\n{3,}/g, '\n\n'),
        html: emailHtml(e, { first, note }),
        attachments: [{ filename: pdfName(e), content: buf }],
      });
      store.updateEstimate(e.id, { status: ['draft', 'expired'].includes(e.status) ? 'sent' : e.status, sentAt: new Date().toISOString(), ownerEmail: e.ownerEmail || email });
      store.addEstimateEvent(e.id, `Emailed to ${email}`);
      setFlash(req, `Estimate ${e.number} emailed to ${email}.`);
    } catch (err) {
      setFlash(req, `Email: ${err.message}`, 'error');
    }
    res.redirect(`/estimates/${e.id}`);
  });

  app.post('/estimates/:id/mark-approved', requireLogin, load, (req, res) => {
    const e = req.est;
    if (!e.acceptance) {
      store.updateEstimate(e.id, { status: 'accepted', acceptance: { name: E.owners(e), at: new Date().toISOString(), method: 'manual', by: req.user.name } });
      store.addEstimateEvent(e.id, `Marked as approved by ${req.user.name}`);
      setFlash(req, 'Marked as approved. Turn it into a contract when you’re ready.');
    }
    res.redirect(`/estimates/${e.id}`);
  });

  app.post('/estimates/:id/delete', requireLogin, load, (req, res) => {
    store.deleteEstimate(req.est.id);
    setFlash(req, `Estimate ${req.est.number} deleted.`);
    res.redirect('/estimates');
  });

  // ---------- customer (public, via secret link) ----------
  function loadPublic(req, res, next) {
    const e = store.getEstimateByToken(req.params.token);
    if (!e) return notFound(res);
    req.est = e;
    next();
  }

  app.get('/e/:token', loadPublic, (req, res) => {
    const e = req.est;
    if (!req.user) markSeen(e, 'link');
    res.set('Cache-Control', 'no-store');
    html(res, V.estimatePublic({ company, est: store.getEstimate(e.id), token: req.params.token }));
  });

  // 1×1 transparent GIF in the estimate email. Loads in the first ~minute (mail scanners) are ignored.
  const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
  app.get('/e/:token/seen.gif', (req, res) => {
    const e = store.getEstimateByToken(req.params.token);
    if (e && !req.user && e.sentAt && Date.now() - Date.parse(e.sentAt) > 60 * 1000) {
      try { markSeen(e, 'email'); } catch (err) { console.error('seen.gif', err.message); }
    }
    res.set({ 'Content-Type': 'image/gif', 'Cache-Control': 'no-store, no-cache, must-revalidate, private', Pragma: 'no-cache' });
    res.end(GIF);
  });

  app.get('/e/:token/pdf', loadPublic, async (req, res, next) => {
    if (!req.user) markSeen(req.est, 'pdf');
    try { sendPdf(res, await pdfOf(req.est), pdfName(req.est), req.query.download); } catch (e) { next(e); }
  });

  app.post('/e/:token/approve', loadPublic, async (req, res, next) => {
    try {
      const e = req.est;
      const st = E.status(e);
      const name = String(req.body.name || '').trim().slice(0, 120);
      const image = String(req.body.signature || '');
      const back = (error) => html(res, V.estimatePublic({ company, est: e, token: req.params.token, error }), 400);
      if (e.acceptance) return res.redirect(`/e/${req.params.token}`);
      if (st === 'declined' || st === 'expired') return back('This estimate can no longer be approved. Please call us for an updated one.');
      if (!name) return back('Please type your full name.');
      if (!image.startsWith('data:image/png;base64,') || image.length < 500) return back('Please sign in the box.');
      if (req.body.consent !== '1') return back('Please check the box to approve.');
      const acceptance = { name, image, at: new Date().toISOString(), method: 'electronic', ip: req.ip, userAgent: String(req.get('user-agent') || '').slice(0, 300) };
      store.updateEstimate(e.id, { status: 'accepted', acceptance });
      store.addEstimateEvent(e.id, `Approved by ${name}`);
      const fresh = store.getEstimate(e.id);
      if (notify.emailConfigured()) {
        const buf = await pdfOf(fresh);
        const attachments = [{ filename: pdfName(fresh), content: buf }];
        notify.sendEmail({
          to: notifyTo(fresh),
          subject: `APPROVED: Estimate ${e.number} – ${e.projectName} – ${f.money(E.total(e))}`,
          text: `${name} approved estimate ${e.number} (${e.projectName}, ${f.money(E.total(e))}) on ${f.dateTime(acceptance.at)}.\n\nNext step: turn it into a contract.\n${appUrl}/estimates/${e.id}`,
          attachments,
        }).then(() => store.addEstimateEvent(e.id, `Approval emailed to ${notifyTo(fresh)}`))
          .catch((err) => store.addEstimateEvent(e.id, `Could not email approval: ${err.message}`));
        if (fresh.ownerEmail) {
          notify.sendEmail({
            to: fresh.ownerEmail, replyTo: company.email,
            subject: `Your approved estimate – ${e.number} – ${e.projectName}`,
            text: `Thank you, ${name}. Attached is your copy of the approved estimate. We’ll prepare your contract and be in touch soon.\n\n${company.name}\n${company.phone}\n${company.email}`,
            attachments,
          }).catch(() => {});
        }
      }
      res.redirect(`/e/${req.params.token}`);
    } catch (err) { next(err); }
  });

  app.post('/e/:token/decline', loadPublic, (req, res) => {
    const e = req.est;
    if (!e.acceptance && e.status !== 'declined') {
      const reason = String(req.body.reason || '').trim().slice(0, 2000);
      store.updateEstimate(e.id, { status: 'declined', declineReason: reason });
      store.addEstimateEvent(e.id, `Declined by customer${reason ? `: “${reason}”` : ''}`);
      if (notify.emailConfigured()) {
        notify.sendEmail({
          to: notifyTo(e),
          subject: `DECLINED: Estimate ${e.number} – ${e.projectName}`,
          text: `The customer declined estimate ${e.number}.${reason ? `\n\nReason: ${reason}` : ''}\n\n${appUrl}/estimates/${e.id}`,
        }).catch(() => {});
      }
    }
    res.redirect(`/e/${req.params.token}`);
  });
};

module.exports.FIELDS = FIELDS;
