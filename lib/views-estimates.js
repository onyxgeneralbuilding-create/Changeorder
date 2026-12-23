// Estimates (bid proposals): list, form, detail and the customer's approval page.
const f = require('./format');
const E = require('./estimates');
const { esc, layout, viewerIsOwner, customerPicker, ASSET_V } = require('./views');

const estBadge = (st) => { const [l, c] = E.STATUS[st] || [st, 'gray']; return `<span class="badge ${c}">${esc(l)}</span>`; };
// When the customer first saw it, and how (email opened, or the online estimate / PDF).
const seenHow = (e) => [e.emailOpenedAt && 'opened the email', (e.linkOpenedAt || e.seenHow !== 'email') && 'opened the estimate'].filter(Boolean).join(' and ');
const seenLine = (e) => (e.seenAt ? `Seen ${f.dateTime(e.seenAt)} · ${seenHow(e)}` : '');

function estimatesPage({ company, estimates, filter, flash }) {
  const withSt = estimates.map((e) => ({ e, st: E.status(e) }));
  const counts = withSt.reduce((a, r) => ((a[r.st] = (a[r.st] || 0) + 1), a), {});
  const shown = filter ? withSt.filter((r) => r.st === filter) : withSt;
  const tabs = [['', 'All', withSt.length], ...Object.keys(E.STATUS).map((k) => [k, E.STATUS[k][0], counts[k] || 0])]
    .filter(([k, , n]) => !k || n || filter === k)
    .map(([k, l, n]) => `<a class="tab ${filter === k || (!filter && !k) ? 'on' : ''}" href="/estimates${k ? `?status=${k}` : ''}">${l} <span>${n}</span></a>`).join('');
  const rows = shown.map(({ e, st }) => `<tr onclick="location='/estimates/${e.id}'">
    <td><a href="/estimates/${e.id}"><b>${esc(e.number)}</b></a><div class="muted">${esc(f.date(e.date))}${viewerIsOwner() && e.createdByName ? ` · ${esc(e.createdByName)}` : ''}</div></td>
    <td>${esc(e.projectName)}<div class="muted">${esc(E.owners(e))}</div></td>
    <td class="num">${f.money(E.total(e))}</td>
    <td>${estBadge(st)}${e.seenAt ? `<div class="muted small">${esc(f.dateTime(e.seenAt))}</div>` : ''}</td>
    <td class="muted">${esc(f.dateTime(e.updatedAt))}</td>
  </tr>`).join('');
  return layout({
    title: 'Estimates', admin: true, company, flash, active: 'estimates',
    body: `<div class="row between wrap"><h1>Estimates</h1><a class="btn" href="/estimates/new">+ New estimate</a></div>
<div class="tabs">${tabs}</div>
${shown.length ? `<div class="card flush tablescroll"><table class="list">
  <thead><tr><th>Estimate</th><th>Project / Customer</th><th class="num">Total</th><th>Status</th><th>Last activity</th></tr></thead>
  <tbody>${rows}</tbody></table></div>`
    : `<div class="card empty">No estimates here yet. <a href="/estimates/new">Create an estimate</a>.</div>`}`,
  });
}

function estimateForm({ company, est: e, isNew, pastCustomers, error }) {
  const v = (k) => esc(e[k]);
  return layout({
    title: isNew ? 'New estimate' : `Edit ${e.number}`, admin: true, company, active: 'estimates',
    body: `<h1>${isNew ? 'New estimate' : `Edit estimate ${esc(e.number)}`}</h1>
${error ? `<div class="flash error">${esc(error)}</div>` : ''}
<form method="post" action="${isNew ? '/estimates' : `/estimates/${e.id}`}" class="card form" id="estForm" novalidate>
  ${customerPicker(pastCustomers, e, isNew)}

  <h2>Estimate</h2>
  <div class="grid g3">
    <label>Estimate #<input name="number" value="${v('number')}"></label>
    <label>Date<input type="date" name="date" value="${v('date')}"></label>
    <label>Project name <span class="muted">(for your list)</span><input name="projectName" value="${v('projectName')}" placeholder="e.g. Cohen Kitchen Remodel"></label>
  </div>

  <h2>Prepared for</h2>
  <div class="grid g2">
    <label>Name<input name="ownerName" value="${v('ownerName')}"></label>
    <label>Second owner <span class="muted">(optional)</span><input name="owner2Name" value="${v('owner2Name')}"></label>
  </div>
  <div class="grid g2">
    <label>Address<input name="ownerAddress" value="${v('ownerAddress')}"></label>
    <label>City, State &amp; Zip<input name="ownerCityStateZip" value="${v('ownerCityStateZip')}"></label>
  </div>
  <div class="grid g2">
    <label>Phone<input type="tel" name="ownerPhone" value="${v('ownerPhone')}"></label>
    <label>Email<input type="email" name="ownerEmail" value="${v('ownerEmail')}"></label>
  </div>

  <h2>Work to be performed at</h2>
  <label class="check"><input type="checkbox" id="sameAddr" ${!e.workAddress ? 'checked' : ''}> Same as the address above</label>
  <div class="grid g2" id="workFields" ${!e.workAddress ? 'hidden' : ''}>
    <label>Address<input name="workAddress" value="${v('workAddress')}"></label>
    <label>City, State &amp; Zip<input name="workCityStateZip" value="${v('workCityStateZip')}"></label>
  </div>

  <h2>Work</h2>
  <label>Scope of work
    <textarea name="description" rows="6" data-ai="estimate" placeholder="Describe the labor, work, materials and equipment to be furnished">${v('description')}</textarea>
  </label>
  <label class="short">Total price ($)<input name="price" inputmode="decimal" value="${v('price')}" placeholder="0.00"></label>

  <h2>Payments &amp; schedule</h2>
  <label>Payments to be made as follows
    <textarea name="paymentTerms" rows="4" placeholder="e.g. $1,000 at signing, 40% at rough-in, balance on completion">${v('paymentTerms')}</textarea>
  </label>
  <div class="grid g3">
    <label>Work begins on or about<input type="date" name="startDate" value="${v('startDate')}"></label>
    <label>Completed about … days after <input name="durationDays" inputmode="numeric" value="${v('durationDays')}" placeholder="e.g. 21"></label>
    <label>Valid for … days<input name="validDays" inputmode="numeric" value="${v('validDays')}" placeholder="30"></label>
  </div>
  <label>Notes <span class="muted">(optional — exclusions, allowances, permits…)</span>
    <textarea name="notes" rows="3">${v('notes')}</textarea>
  </label>

  <div class="actions">
    <button class="btn">${isNew ? 'Save &amp; preview' : 'Save changes'}</button>
    <a class="btn ghost" href="${isNew ? '/estimates' : `/estimates/${e.id}`}">Cancel</a>
  </div>
</form>
<script>
  const past = ${JSON.stringify(pastCustomers).replace(/</g, '\\u003c')};
  const form = document.getElementById('estForm');
  const $ = (n) => form.elements.namedItem(n);
  const sel = document.getElementById('pastCustomer');
  if (sel) sel.addEventListener('change', () => {
    const c = past.find((x) => x.id === sel.value);
    $('customerId').value = c ? c.id : '';
    const w = document.getElementById('saveCustWrap'); if (w) w.hidden = Boolean(c);
    if (!c) return;
    ['ownerName','owner2Name','ownerAddress','ownerCityStateZip','ownerPhone','ownerEmail','workAddress','workCityStateZip'].forEach((k) => { if ($(k) && c[k] !== undefined) $(k).value = c[k] || ''; });
    const same = !c.workAddress || c.workAddress === c.ownerAddress;
    document.getElementById('sameAddr').checked = same; document.getElementById('workFields').hidden = same;
    if (!$('projectName').value) $('projectName').value = c.ownerName || '';
  });
  document.getElementById('sameAddr').addEventListener('change', (ev) => {
    document.getElementById('workFields').hidden = ev.target.checked;
    if (ev.target.checked) { $('workAddress').value = ''; $('workCityStateZip').value = ''; }
  });
</script>`,
  });
}

function signCard(e, settings, owner, myName) {
  const sig = e.contractorSig;
  if (sig) {
    return `<div class="card ok">
      <h2>Your signature</h2>
      <img class="sigimg" src="${esc(sig.image)}" alt="Signature">
      <p class="small">Signed by <b>${esc(sig.name)}</b> on ${esc(f.dateTime(sig.at))}.</p>
      ${e.acceptance ? '' : `<form method="post" action="/estimates/${e.id}/unsign"><button class="link">Remove signature</button></form>`}
    </div>`;
  }
  if (e.acceptance) return '';
  return `<div class="card">
    <h2>Your signature</h2>
    <p class="muted small">Signs the “Respectfully submitted · By” line on the estimate.</p>
    ${owner && settings.contractorSignature ? `<form method="post" action="/estimates/${e.id}/sign"><input type="hidden" name="mode" value="saved"><button class="btn">Sign with my saved signature</button></form>
      <details class="signdraw"><summary>Or sign with your finger</summary>` : ''}
    <form method="post" action="/estimates/${e.id}/sign" class="form" id="estSignForm" novalidate>
      <label>Your name<input name="name" value="${esc(owner ? settings.contractorSignerName || '' : myName)}" autocomplete="name"></label>
      <div class="sigpad main"><canvas></canvas><button type="button" class="link clear">Clear</button></div>
      <input type="hidden" name="signature">
      <button class="btn ghost">Sign estimate</button>
    </form>
    ${owner && settings.contractorSignature ? '</details>' : ''}
  </div>
  <script src="/signature.js?v=${ASSET_V}"></script>
  <script>
    (function () {
      const form = document.getElementById('estSignForm');
      let pad = null;
      const make = () => { if (!pad) pad = new SignaturePad(form.querySelector('.sigpad')); };
      const d = form.closest('details');
      if (d) d.addEventListener('toggle', () => { if (d.open) make(); }); else make();
      form.addEventListener('submit', (ev) => {
        make();
        if (!form.elements.name.value.trim()) { ev.preventDefault(); alert('Type your name.'); return; }
        if (pad.isEmpty()) { ev.preventDefault(); alert('Please sign in the box first.'); return; }
        form.elements.signature.value = pad.toDataURL();
      });
    })();
  </script>`;
}

function estimateDetail({ company, est: e, link, emailReady, flash, contract, settings = {}, owner = false, myName = '' }) {
  const st = E.status(e);
  const acc = e.acceptance;
  const events = [...(e.events || [])].reverse().map((x) => `<li><span class="muted">${esc(f.dateTime(x.at))}</span> ${esc(x.text)}</li>`).join('');
  const locked = st === 'accepted';
  return layout({
    title: `Estimate ${e.number}`, admin: true, company, flash, active: 'estimates',
    body: `<div class="row between wrap">
  <div><h1>Estimate ${esc(e.number)} ${estBadge(st)}</h1>
  <p class="muted">${esc(e.projectName)} · ${esc(E.owners(e))} · ${f.money(E.total(e))}${viewerIsOwner() && e.createdByName ? ` · created by ${esc(e.createdByName)}` : ''}</p>
  ${e.seenAt ? `<p class="seenline">👁 ${esc(seenLine(e))}${e.lastSeenAt && e.lastSeenAt !== e.seenAt ? ` · last ${esc(f.dateTime(e.lastSeenAt))}` : ''}</p>` : (e.sentAt ? '<p class="muted">Not seen by the customer yet.</p>' : '')}</div>
  <div class="row gap wrap">
    <a class="btn ghost" href="/estimates/${e.id}/pdf?download=1">Download PDF</a>
    ${locked ? '' : `<a class="btn ghost" href="/estimates/${e.id}/edit">Edit</a>`}
    <form method="post" action="/estimates/${e.id}/duplicate"><button class="btn ghost">Duplicate</button></form>
  </div>
</div>
<div class="detail">
  <div class="card flush pdfwrap"><iframe src="/estimates/${e.id}/pdf#view=FitH" title="Estimate ${esc(e.number)} PDF"></iframe></div>
  <div class="side">
    ${acc ? `<div class="card ok">
      <h2>Approved</h2>
      <p>Approved by <b>${esc(acc.name)}</b> on ${esc(f.dateTime(acc.at))}${acc.method === 'manual' ? ' (marked by you)' : ''}.</p>
    </div>` : ''}
    ${st === 'declined' ? `<div class="card"><h2>Declined</h2>${e.declineReason ? `<p>“${esc(e.declineReason)}”</p>` : '<p class="muted">No reason given.</p>'}</div>` : ''}

    ${signCard(e, settings, owner, myName)}

    <div class="card">
      <h2>Next step: contract</h2>
      ${contract ? `<p>Turned into contract <a href="/orders/${contract.id}">${esc(contract.number)}</a>.</p>`
    : `<p class="muted">Start a Home Improvement Contract with the customer, address, work, price and dates already filled in.</p>
      <a class="btn${acc ? '' : ' ghost'}" href="/contracts/new?estimate=${e.id}">Turn into contract</a>`}
    </div>

    ${locked ? '' : `<div class="card">
      <h2>Send to customer</h2>
      <form method="post" action="/estimates/${e.id}/send" class="form">
        <label>Customer email<input type="email" name="email" value="${esc(e.ownerEmail)}" placeholder="customer@email.com"></label>
        ${emailReady ? '' : '<p class="hint warn">Email isn’t set up yet — see Settings.</p>'}
        <label>Note to include <span class="muted">(optional)</span><textarea name="note" rows="2"></textarea></label>
        <button class="btn">${e.status === 'draft' ? 'Email estimate' : 'Email again'}</button>
      </form>
      <div class="linkbox">
        <span class="lbl">Or share the approval link yourself</span>
        <div class="row gap"><input readonly value="${esc(link)}" id="estLink"><button type="button" class="btn ghost small" onclick="navigator.clipboard.writeText(document.getElementById('estLink').value);this.textContent='Copied'">Copy</button></div>
      </div>
      <form method="post" action="/estimates/${e.id}/mark-approved" onsubmit="return confirm('Mark this estimate as approved? Use this when the customer approved it in person or on paper.')"><button class="link">Customer approved it another way? Mark as approved</button></form>
    </div>`}

    <div class="card">
      <h2>History</h2>
      <ul class="events">${events}</ul>
    </div>
    <form method="post" action="/estimates/${e.id}/delete" onsubmit="return confirm('Delete estimate ${esc(e.number)}? This cannot be undone.')"><button class="link danger">Delete estimate</button></form>
  </div>
</div>`,
  });
}

// What the customer sees from the emailed link.
function estimatePublic({ company, est: e, token, error }) {
  const st = E.status(e);
  const acc = e.acceptance;
  const items = (e.items || []).map((it) => `<tr><td>${esc(it.description)}</td>${e.showPrices !== false ? `<td class="num">${f.money(it.amount)}</td>` : ''}</tr>`).join('');
  const until = E.validUntil(e);
  return layout({
    title: `Estimate ${e.number}`, company,
    body: `<div class="public-head">
  <h1>Estimate ${esc(e.number)}</h1>
  <p class="muted">${esc(e.projectName)} · ${esc(f.date(e.date))}</p>
</div>
${st === 'declined' ? `<div class="flash error">You declined this estimate. Please contact ${esc(company.name)} at ${esc(company.phone)} if this was a mistake.</div>` : ''}
${st === 'expired' ? `<div class="flash warn">This estimate expired on ${esc(f.date(until))}. Please call ${esc(company.phone)} for an updated estimate.</div>` : ''}
${acc ? `<div class="card ok"><h2>Thank you — approved</h2>
  <p>Approved by ${esc(acc.name)} on ${esc(f.dateTime(acc.at))}. We’ll prepare your contract and be in touch.</p>
  <a class="btn" href="/e/${esc(token)}/pdf?download=1">Download your copy (PDF)</a></div>` : ''}
<div class="card summary">
  <dl>
    <dt>Contractor</dt><dd>${esc(company.name)} · CSLB #${esc(company.license)}</dd>
    <dt>Work at</dt><dd>${esc(E.site(e).filter(Boolean).join(', '))}</dd>
    <dt>Total</dt><dd><b>${f.money(E.total(e))}</b></dd>
    ${e.startDate ? `<dt>Start</dt><dd>On or about ${esc(f.date(e.startDate))}${Number(e.durationDays) ? `, about ${Number(e.durationDays)} days to complete` : ''}</dd>` : ''}
    ${until ? `<dt>Valid until</dt><dd>${esc(f.date(until))}</dd>` : ''}
    ${e.description ? `<dt>Work</dt><dd class="pre">${esc(e.description)}</dd>` : ''}
    ${e.paymentTerms ? `<dt>Payments</dt><dd class="pre">${esc(e.paymentTerms)}</dd>` : ''}
  </dl>
  ${items ? `<div class="tablewrap"><table class="list small-table"><thead><tr><th>Item</th>${e.showPrices !== false ? '<th class="num">Amount</th>' : ''}</tr></thead><tbody>${items}</tbody></table></div>` : ''}
  <a class="btn ghost" href="/e/${esc(token)}/pdf" target="_blank" rel="noopener">View full estimate (PDF)</a>
</div>
${!acc && !['declined', 'expired'].includes(st) ? `<div class="card">
  <h2>Approve this estimate</h2>
  ${error ? `<p class="error">${esc(error)}</p>` : ''}
  <form method="post" action="/e/${esc(token)}/approve" class="form sign-form" novalidate>
    <label>Full name<input name="name" value="${esc(e.ownerName)}" autocomplete="name"></label>
    <span class="lbl">Sign below with your finger or mouse</span>
    <div class="sigpad main"><canvas></canvas><button type="button" class="link clear">Clear</button></div>
    <input type="hidden" name="signature">
    <label class="check"><input type="checkbox" name="consent" value="1"> I approve this estimate and would like ${esc(company.name)} to prepare a formal agreement. I understand this estimate is not a contract, and that no contract is formed until a separate written agreement is signed.</label>
    <button class="btn big">Approve estimate</button>
  </form>
</div>
<details class="decline"><summary>I don’t want to go ahead</summary>
  <form method="post" action="/e/${esc(token)}/decline" class="form">
    <label>Tell us why (optional)<textarea name="reason" rows="3"></textarea></label>
    <button class="btn ghost">Decline estimate</button>
  </form>
</details>` : ''}
<p class="muted center">Questions? Call ${esc(company.phone)} or email <a href="mailto:${esc(company.email)}">${esc(company.email)}</a>.</p>
<script src="/signature.js?v=${ASSET_V}"></script>
<script>
  document.querySelectorAll('.sign-form').forEach((form) => {
    const pad = new SignaturePad(form.querySelector('.sigpad.main'));
    const el = (n) => form.elements.namedItem(n);
    form.addEventListener('submit', (ev) => {
      const stop = (msg) => { ev.preventDefault(); alert(msg); };
      if (!el('name').value.trim()) return stop('Please type your full name.');
      if (pad.isEmpty()) return stop('Please sign in the box first.');
      if (!el('consent').checked) return stop('Please check the box to approve.');
      el('signature').value = pad.toDataURL();
    });
  });
</script>`,
  });
}

module.exports = { estimatesPage, estimateForm, estimateDetail, estimatePublic, estBadge };
