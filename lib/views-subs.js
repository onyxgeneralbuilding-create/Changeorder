// Subcontractors tab (list, add/edit, detail) and the dashboard's Subcontractor Phonebook.
const f = require('./format');
const { esc, layout, viewerIsOwner } = require('./views');

const TRADES = ['Concrete', 'Framing', 'Roofing', 'Plumbing', 'Electrical', 'HVAC', 'Drywall', 'Stucco', 'Painting', 'Tile', 'Flooring', 'Cabinets', 'Countertops', 'Windows & Doors', 'Insulation', 'Landscaping', 'Demolition', 'Excavation', 'Masonry', 'Fencing', 'Solar', 'Other'];

const daysLeft = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return null;
  const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }));
  return Math.round((new Date(iso) - today) / 86400000);
};
// Worst of license / liability / workers' comp: 'expired', 'soon' (≤ 30 days), 'ok', or '' if no dates.
function paperStatus(s) {
  const d = [s.licenseExpires, s.glExpires, s.wcExpires].map(daysLeft).filter((x) => x !== null);
  if (!d.length) return '';
  const min = Math.min(...d);
  return min < 0 ? 'expired' : min <= 30 ? 'soon' : 'ok';
}
const statusDot = (s) => {
  const st = paperStatus(s);
  if (!st) return '';
  const [label, color] = { expired: ['Paperwork expired', 'red'], soon: ['Expires soon', 'amber'], ok: ['Up to date', 'green'] }[st];
  return `<span class="badge ${color}">${label}</span>`;
};
const tel = (p) => String(p || '').replace(/[^\d+]/g, '');
const phoneLink = (p) => (p ? `<a href="tel:${esc(tel(p))}">${esc(p)}</a>` : '');
// Plain text, not a mailto link: the owner found the "open Mail?" pop-up annoying.
// Navy "Call" button (doesn't open the sub's page when tapped in a list row).
const callBtn = (p) => (p ? `<a class="btn small callbtn" href="tel:${esc(tel(p))}" onclick="event.stopPropagation()">Call</a>` : '');
const mailLink = (m) => (m ? `<span class="email">${esc(m)}</span>` : '');
const subName = (s) => s.companyName || s.contactName || 'Subcontractor';

function subsPage({ company, subs, q, trade, flash }) {
  const trades = [...new Set(subs.map((s) => s.trade).filter(Boolean))].sort();
  const rows = subs.map((s) => `<tr onclick="location='/subcontractors/${s.id}'">
    <td class="callcol">${callBtn(s.phone)}</td>
    <td><a href="/subcontractors/${s.id}"><b>${esc(subName(s))}</b></a>${s.companyName && s.contactName ? `<div class="muted">${esc(s.contactName)}</div>` : ''}</td>
    <td>${esc(s.trade)}</td>
    <td>${esc(s.phone)}<div class="muted">${mailLink(s.email)}</div></td>
    <td>${s.license ? `CSLB #${esc(s.license)}` : '<span class="muted">—</span>'}</td>
    <td>${statusDot(s)}</td>
  </tr>`).join('');
  return layout({
    title: 'Subcontractor Phonebook', admin: true, company, flash, active: 'subcontractors',
    body: `<div class="row between wrap"><h1>Subcontractor Phonebook</h1><a class="btn" href="/subcontractors/new">+ Add subcontractor</a></div>
<form method="get" action="/subcontractors" class="search row gap wrap">
  <input type="search" name="q" value="${esc(q)}" placeholder="Search by name, trade, phone or email" aria-label="Search subcontractors">
  ${trades.length ? `<select name="trade" onchange="this.form.submit()" aria-label="Trade"><option value="">All trades</option>${trades.map((t) => `<option ${t === trade ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}
</form>
${subs.length ? `<div class="card flush tablescroll"><table class="list">
  <thead><tr><th class="callcol"></th><th>Subcontractor</th><th>Trade</th><th>Contact</th><th>License</th><th>Paperwork</th></tr></thead>
  <tbody>${rows}</tbody></table></div>`
    : `<div class="card empty">${q || trade ? 'No subcontractors match.' : 'No subcontractors yet. <a href="/subcontractors/new">Add your first one</a>.'}</div>`}`,
  });
}

function subForm({ company, sub: s = {}, isNew, error }) {
  const v = (k) => esc(s[k]);
  return layout({
    title: isNew ? 'Add subcontractor' : `Edit ${subName(s)}`, admin: true, company, active: 'subcontractors',
    body: `<h1>${isNew ? 'Add subcontractor' : `Edit ${esc(subName(s))}`}</h1>
${error ? `<div class="flash error">${esc(error)}</div>` : ''}
<form method="post" action="${isNew ? '/subcontractors' : `/subcontractors/${s.id}`}" class="card form" novalidate>
  <div class="grid g2">
    <label>Company name<input name="companyName" value="${v('companyName')}" placeholder="e.g. Valley Electric Inc."></label>
    <label>Contact person<input name="contactName" value="${v('contactName')}"></label>
  </div>
  <div class="grid g2">
    <label>Trade<input name="trade" value="${v('trade')}" list="trades" placeholder="e.g. Electrical"></label>
    <label>CSLB license #<input name="license" value="${v('license')}" inputmode="numeric"></label>
  </div>
  <datalist id="trades">${TRADES.map((t) => `<option value="${esc(t)}">`).join('')}</datalist>
  <div class="grid g2">
    <label>Phone<input type="tel" name="phone" value="${v('phone')}"></label>
    <label>Email<input type="email" name="email" value="${v('email')}"></label>
  </div>
  <div class="grid g2">
    <label>Address<input name="address" value="${v('address')}"></label>
    <label>City, State &amp; Zip<input name="cityStateZip" value="${v('cityStateZip')}"></label>
  </div>
  <h2>License &amp; insurance <span class="muted">(optional)</span></h2>
  <p class="hint">Add the expiration dates and the list shows a warning when anything is about to expire.</p>
  <div class="grid g3">
    <label>License expires<input type="date" name="licenseExpires" value="${v('licenseExpires')}"></label>
    <label>Liability insurance expires<input type="date" name="glExpires" value="${v('glExpires')}"></label>
    <label>Workers’ comp expires<input type="date" name="wcExpires" value="${v('wcExpires')}"></label>
  </div>
  <label>Notes <span class="muted">(only you and your team see these)</span><textarea name="notes" rows="3">${v('notes')}</textarea></label>
  <div class="actions"><button class="btn">${isNew ? 'Save subcontractor' : 'Save changes'}</button><a class="btn ghost" href="${isNew ? '/subcontractors' : `/subcontractors/${s.id}`}">Cancel</a></div>
</form>`,
  });
}

function subDetail({ company, sub: s, canEdit, flash }) {
  const date = (iso) => {
    if (!iso) return '—';
    const d = daysLeft(iso);
    const cls = d < 0 ? 'red' : d <= 30 ? 'amber' : 'green';
    return `${esc(f.date(iso))} <span class="badge ${cls}">${d < 0 ? 'expired' : d === 0 ? 'today' : `${d} days`}</span>`;
  };
  const line = (a, b) => [a, b].filter(Boolean).map(esc).join('<br>');
  return layout({
    title: subName(s), admin: true, company, flash, active: 'subcontractors',
    body: `<div class="row between wrap">
  <div><h1>${esc(subName(s))}</h1><p class="muted">${[s.trade, s.companyName && s.contactName].filter(Boolean).map(esc).join(' · ')}${viewerIsOwner() && s.createdByName ? ` · added by ${esc(s.createdByName)}` : ''}</p></div>
  <div class="row gap wrap">${canEdit ? `<a class="btn ghost" href="/subcontractors/${s.id}/edit">Edit</a>` : ''}<a class="btn" href="/subcontractors">← Back to Phonebook</a></div>
</div>
<div class="ledger">
  <div><span class="stat-label">Phone</span><span>${phoneLink(s.phone) || '—'}</span></div>
  <div><span class="stat-label">Email</span><span>${mailLink(s.email) || '—'}</span></div>
  <div><span class="stat-label">Address</span><span>${line(s.address, s.cityStateZip) || '—'}</span></div>
  <div><span class="stat-label">CSLB license</span><span>${s.license ? `#${esc(s.license)} · <a href="https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/CheckLicense.aspx" target="_blank" rel="noopener">verify ↗</a>` : '—'}</span></div>
</div>
<div class="card"><h2>License &amp; insurance</h2>
  <dl class="mini"><dt>License expires</dt><dd>${date(s.licenseExpires)}</dd><dt>Liability insurance</dt><dd>${date(s.glExpires)}</dd><dt>Workers’ comp</dt><dd>${date(s.wcExpires)}</dd></dl>
</div>
${s.notes ? `<div class="card"><h2>Notes</h2><p class="pre">${esc(s.notes)}</p></div>` : ''}
<div class="card"><h2>Subcontractor agreements</h2><p class="muted">Coming next: send them an agreement to sign online.</p></div>
${canEdit ? `<form method="post" action="/subcontractors/${s.id}/delete" onsubmit="return confirm('Remove ${esc(subName(s)).replace(/'/g, '&#39;')} from Subcontractors?')" style="margin-top:2rem"><button class="link danger">Remove subcontractor</button></form>` : ''}`,
  });
}

// Wide dashboard tile: everyone's go-to list of subs, with tap-to-call.
function phonebookTile(subs) {
  const rows = subs.map((s) => `<li class="pb-row" data-q="${esc([s.companyName, s.contactName, s.trade, s.phone, s.email].join(' ').toLowerCase())}">
    <a class="pb-name" href="/subcontractors/${s.id}"><b>${esc(subName(s))}</b>${s.companyName && s.contactName ? ` <span class="muted">· ${esc(s.contactName)}</span>` : ''}</a>
    <span class="pb-trade muted">${esc(s.trade)}</span>
    <span class="pb-phone">${esc(s.phone)} ${callBtn(s.phone)}</span>
    <span class="pb-mail">${mailLink(s.email)}</span>
    <span class="pb-st">${paperStatus(s) === 'expired' ? '<span class="badge red">Expired</span>' : paperStatus(s) === 'soon' ? '<span class="badge amber">Expiring</span>' : ''}</span>
  </li>`).join('');
  return `<section class="stats-wrap" aria-label="Subcontractor Phonebook">
  <div class="row between wrap"><h2 class="stats-title">Subcontractor Phonebook</h2><a class="small" href="/subcontractors/new">+ Add subcontractor</a></div>
  <div class="card phonebook">
    ${subs.length ? `<input type="search" class="pb-search" placeholder="Search name, trade or phone" aria-label="Search the phonebook">
    <ul class="pb-list">${rows}</ul>
    <script>(function(){const i=document.querySelector('.pb-search');i.addEventListener('input',()=>{const q=i.value.trim().toLowerCase();document.querySelectorAll('.pb-row').forEach((r)=>{r.hidden=q&&!r.dataset.q.includes(q);});});})();</script>`
    : '<p class="muted">No subcontractors yet. <a href="/subcontractors/new">Add your first one</a> and they’ll show up here with tap-to-call.</p>'}
  </div>
</section>`;
}

module.exports = { subsPage, subForm, subDetail, phonebookTile, paperStatus, subName };
