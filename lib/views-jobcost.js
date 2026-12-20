// Job Costs tab (internal only): list, picker, editor and detail page.
const f = require('./format');
const J = require('./jobcost');
const { esc, layout, viewerIsOwner } = require('./views');

const money = (n) => f.money(n || 0);
const signed = (n) => `${n < 0 ? '− ' : ''}${f.money(Math.abs(n || 0))}`;
const jobName = (s, t) => (t.contract ? `${t.contract.projectName || t.contract.ownerName} · ${t.contract.number}` : s.title || 'Job');
const statusBadge = (s) => (s.closed ? '<span class="badge green">Closed</span>' : '<span class="badge red">Open</span>');
const profitClass = (t) => (t.value ? (t.profit < 0 ? 'red' : t.margin < 0.15 ? 'amber' : 'green') : 'gray');

function costsPage({ company, rows: allRows, filter, flash }) {
  const nOpen = allRows.filter(({ s }) => !s.closed).length;
  const rows = filter === 'open' ? allRows.filter(({ s }) => !s.closed) : filter === 'closed' ? allRows.filter(({ s }) => s.closed) : allRows;
  const tabs = [['', 'All', allRows.length], ['open', 'Open', nOpen], ['closed', 'Closed', allRows.length - nOpen]]
    .map(([k, l, n]) => `<a class="tab ${filter === k || (!filter && !k) ? 'on' : ''}" href="/job-costs${k ? `?status=${k}` : ''}">${l} <span>${n}</span></a>`).join('');
  const sum = rows.reduce((a, { t }) => ({ material: a.material + t.materialWithTax, labor: a.labor + t.labor, other: a.other + t.other, cost: a.cost + t.cost, value: a.value + t.value }), { material: 0, labor: 0, other: 0, cost: 0, value: 0 });
  const body = rows.map(({ s, t }) => `<tr onclick="location='/job-costs/${s.id}'">
    <td><a href="/job-costs/${s.id}"><b>${esc(s.number)}</b></a><div class="muted">${esc(jobName(s, t))}${viewerIsOwner() && s.createdByName ? ` · ${esc(s.createdByName)}` : ''}</div></td>
    <td>${statusBadge(s)}${s.closed && s.closedAt ? `<div class="muted small">${esc(f.date(s.closedAt.slice(0, 10)))}</div>` : ''}</td>
    <td class="num">${money(t.materialWithTax)}</td>
    <td class="num">${money(t.labor)}</td>
    <td class="num">${money(t.other)}</td>
    <td class="num"><b>${money(t.cost)}</b></td>
    <td class="num">${t.value ? money(t.value) : '—'}</td>
    <td class="num">${t.value ? `<span class="badge ${profitClass(t)}">${signed(t.profit)} · ${J.pct(t.margin)}</span>` : '—'}</td>
  </tr>`).join('');
  return layout({
    title: 'Job Costs', admin: true, company, flash, active: 'jobcosts',
    body: `<div class="row between wrap"><h1>Job Costs</h1><div class="row gap wrap"><a class="btn ghost" href="/job-costs/new?contract=none">+ Without a contract</a><a class="btn" href="/job-costs/new">+ For a contract</a></div></div>
<p class="muted">Internal only. Customers never see these, and they never appear on any PDF or email.</p>
${allRows.length ? `<div class="tabs">${tabs}</div>` : ''}
${rows.length ? `<div class="card flush tablescroll"><table class="list">
  <thead><tr><th>Sheet</th><th>Status</th><th class="num">Materials</th><th class="num">Labor</th><th class="num">Other</th><th class="num">Total cost</th><th class="num">Job value</th><th class="num">Profit</th></tr></thead>
  <tbody>${body}</tbody>
  ${rows.length > 1 ? `<tfoot><tr><td><b>${filter === 'open' ? 'Open jobs' : filter === 'closed' ? 'Closed jobs' : 'All jobs'}</b></td><td></td><td class="num">${money(sum.material)}</td><td class="num">${money(sum.labor)}</td><td class="num">${money(sum.other)}</td><td class="num"><b>${money(sum.cost)}</b></td><td class="num">${money(sum.value)}</td><td class="num"><b>${signed(sum.value - sum.cost)}</b></td></tr></tfoot>` : ''}
  </table></div>`
    : allRows.length ? `<div class="card empty">No ${filter === 'closed' ? 'closed' : 'open'} jobs.</div>` : '<div class="card empty">No job cost sheets yet. <a href="/job-costs/new">Start one</a>, or open a contract and tap <b>+ Job cost</b>.</div>'}`,
  });
}

function pickJob({ company, contracts }) {
  const list = contracts.map((c) => `<a class="card pick" href="/job-costs/new?contract=${c.id}">
    <span class="muted small">${esc(c.number)} · ${esc(c.status === 'signed' ? 'Signed' : c.status)}</span>
    <h2>${esc(c.projectName || c.ownerName)}</h2><p class="muted">${esc(c.ownerName)} · ${f.money(c.contractPrice)}</p></a>`).join('');
  return layout({
    title: 'New job cost sheet', admin: true, company, active: 'jobcosts',
    body: `<h1>Which job is this for?</h1>
<p class="muted">Pick the contract, so its price and signed change orders show your profit. Or start a list that isn't tied to any contract.</p>
<div class="choose">
  <a class="card pick" href="/job-costs/new?contract=none"><span class="muted small">No contract needed</span><h2>Just a list</h2><p class="muted">A side job, a quote you're pricing out, or anything else. Give it a name and, if you want, what you're charging.</p></a>
  ${list}
</div>
${contracts.length ? '' : '<p class="muted small">Every contract already has a cost sheet, or there are no contracts yet.</p>'}`,
  });
}

function costForm({ company, sheet: s, t, isNew, error, vendors = [], team = [] }) {
  const lines = s.lines || [];
  const today = f.todayISO();
  const row = (cat, l = {}, blank = !l.description && !l.unitCost) => `<div class="costrow${cat === 'labor' ? '' : ' withvendor'}" data-cat="${cat}">
      <input type="hidden" name="cat" value="${cat}">
      <label>Description<input name="desc" value="${esc(l.description)}" placeholder="${cat === 'material' ? 'e.g. 2x6 studs' : cat === 'labor' ? 'e.g. Framing crew' : 'e.g. Building permit'}"></label>
      ${cat === 'labor' ? '<input type="hidden" name="vendor" value="">' : `<label>Bought from<input name="vendor" value="${esc(l.vendor)}" list="vendors" placeholder="${cat === 'material' ? 'e.g. Home Depot' : 'e.g. City of LA'}"></label>`}
      <label>Date<input type="date" name="date" value="${esc(l.date || (blank ? today : ''))}"></label>
      <label>Qty<input name="qty" inputmode="decimal" value="${esc(l.qty)}" placeholder="1"></label>
      <label>Unit<input name="unit" value="${esc(l.unit)}" placeholder="${cat === 'labor' ? 'hr / day' : 'ea'}" data-nocap list="units"></label>
      <label>Unit cost ($)<input name="cost" inputmode="decimal" value="${esc(l.unitCost)}" placeholder="0.00"></label>
      <span class="num linetotal">${l.qty || l.unitCost ? f.money(J.lineTotal(l)) : ''}</span>
      <button type="button" class="link danger rm" aria-label="Remove line">Remove</button>
    </div>`;
  const section = (cat, label) => {
    const mine = lines.filter((l) => l.cat === cat);
    const rows = mine.length ? mine : cat === 'other' ? [] : [{}, {}];
    return `<h2>${label} <span class="muted small" data-sub="${cat}"></span></h2>
  <div class="costrows" data-cat="${cat}">${rows.map((l) => row(cat, l)).join('')}</div>
  <button type="button" class="btn ghost small addline" data-cat="${cat}">+ Add ${cat === 'material' ? 'material' : cat === 'labor' ? 'labor' : 'cost'}</button>
`;
  };
  return layout({
    title: isNew ? 'New job cost sheet' : `Edit ${s.number}`, admin: true, company, active: 'jobcosts',
    body: `<h1>${isNew ? 'New job cost sheet' : `Edit ${esc(s.number)}`}</h1>
<p class="muted">${t.contract ? `For contract <b>${esc(t.contract.number)}</b> · ${esc(t.contract.projectName || t.contract.ownerName)} · job value ${f.money(t.value)} (price + signed change orders)` : 'Not linked to a contract.'} Internal only.</p>
${error ? `<div class="flash error">${esc(error)}</div>` : ''}
<form method="post" action="${isNew ? '/job-costs' : `/job-costs/${s.id}`}" class="card form" id="costForm" novalidate data-value="${t.contract ? t.value : ''}">
  <input type="hidden" name="contractId" value="${esc(s.contractId || '')}">
  <div class="pastenote">
    <h2>✨ Paste a note <span class="muted small">(optional)</span></h2>
    <p class="hint">Paste your job notes (dates, names, stores, amounts, returns) and Claude fills in the lines below for you to check.</p>
    <textarea id="noteText" rows="5" data-nocap placeholder="e.g.&#10;03/24 $810 flashing&#10;Honorio 5.5 days $1650&#10;03/30 Home Depot return -$22"></textarea>
    <label class="check"><input type="checkbox" id="noteReplace"> Replace the lines already on this sheet (start from scratch)</label>
    <div class="row gap wrap"><button type="button" class="btn" id="noteFill">✨ Fill in from note</button><span class="muted small" id="noteMsg" role="status"></span></div>
  </div>
  ${t.contract ? '' : `<div class="grid g2">
    <label>Job name<input name="title" value="${esc(s.title)}" placeholder="e.g. Cohen garage conversion"></label>
    <label>Job value ($) <span class="muted">(what you're charging, optional)</span><input name="jobValue" inputmode="decimal" value="${esc(s.jobValue)}" placeholder="0.00"></label>
  </div>`}
  <div class="grid g2">
    <label>Split the profit <span class="muted">(optional)</span><select name="splitWays">${['', '2', '3', '4', '5'].concat(s.splitWays && !['2', '3', '4', '5'].includes(s.splitWays) ? [s.splitWays] : []).map((w) => `<option value="${w}"${String(s.splitWays || '') === w ? ' selected' : ''}>${w ? `${w} ways` : 'No split'}</option>`).join('')}</select></label>
  </div>
  ${section('material', 'Materials')}
  ${section('labor', 'Labor')}
  ${section('other', 'Other costs <span class="muted">(permits, dump fees, rentals, subs…)</span>')}
  <p style="margin-top:1rem"><button type="button" class="link danger" id="clearAll">Clear all lines</button></p>
  <datalist id="vendors">${vendors.map((v) => `<option value="${esc(v)}">`).join('')}</datalist>
  <datalist id="units"><option value="ea"><option value="sq ft"><option value="lin ft"><option value="hr"><option value="day"><option value="sheet"><option value="bag"><option value="box"><option value="load"><option value="lot"></datalist>
  <label>Notes <span class="muted">(optional)</span><textarea name="notes" rows="3">${esc(s.notes)}</textarea></label>
  ${team.length ? `<h2>Who can see this</h2>
  <p class="hint">You always see every sheet. Tick the team members who should see this one${t.contract && t.contract.createdByName ? ` (${esc(t.contract.createdByName)} sees it anyway, because it's their contract)` : ''}.</p>
  <div class="row gap wrap">${team.map((u) => `<label class="check"><input type="checkbox" name="share" value="${esc(u.id)}" ${(s.sharedWith || []).includes(u.id) ? 'checked' : ''}> ${esc(u.name)}</label>`).join('')}</div>` : ''}
  <div class="costsum" id="costSum"></div>
  <div class="actions"><button class="btn">${isNew ? 'Save job cost sheet' : 'Save changes'}</button><a class="btn ghost" href="${isNew ? '/job-costs' : `/job-costs/${s.id}`}">Cancel</a></div>
</form>
<template id="rowTpl-material">${row('material')}</template>
<template id="rowTpl-labor">${row('labor')}</template>
<template id="rowTpl-other">${row('other')}</template>
<script>
  (function () {
    const form = document.getElementById('costForm');
    const num = (v) => { const n = Number(String(v || '').replace(/[$,\\s]/g, '')); return isFinite(n) ? n : 0; };
    const money = (n) => (n < 0 ? '− ' : '') + Math.abs(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
    function update() {
      const by = { material: 0, labor: 0, other: 0 };
      form.querySelectorAll('.costrow').forEach((r) => {
        const q = r.querySelector('[name=qty]').value, c = r.querySelector('[name=cost]').value;
        const tot = (q === '' && c !== '' ? 1 : num(q)) * num(c);
        r.querySelector('.linetotal').textContent = (q || c) ? money(tot) : '';
        by[r.dataset.cat] += tot;
      });
      Object.keys(by).forEach((k) => { const el = form.querySelector('[data-sub=' + k + ']'); if (el) el.textContent = by[k] ? money(by[k]) : ''; });
      const tax = 0; // no sales tax line (owner's choice)
      const cost = by.material + tax + by.labor + by.other;
      const value = form.dataset.value !== '' ? num(form.dataset.value) : (form.elements.jobValue ? num(form.elements.jobValue.value) : 0);
      const profit = value - cost;
      document.getElementById('costSum').innerHTML =
        '<div><span class="stat-label">Materials' + (tax ? ' + tax' : '') + '</span><b>' + money(by.material + tax) + '</b></div>' +
        '<div><span class="stat-label">Labor</span><b>' + money(by.labor) + '</b></div>' +
        '<div><span class="stat-label">Other</span><b>' + money(by.other) + '</b></div>' +
        '<div><span class="stat-label">Total cost</span><b>' + money(cost) + '</b></div>' +
        (value ? '<div><span class="stat-label">Profit</span><b class="' + (profit < 0 ? 'neg' : '') + '">' + money(profit) + ' · ' + (profit / value * 100).toFixed(1) + '%</b></div>' : '');
    }
    form.addEventListener('click', (e) => {
      if (e.target.classList.contains('addline')) {
        const cat = e.target.dataset.cat;
        form.querySelector('.costrows[data-cat=' + cat + ']').insertAdjacentHTML('beforeend', document.getElementById('rowTpl-' + cat).innerHTML);
        update();
      }
      if (e.target.classList.contains('rm')) { e.target.closest('.costrow').remove(); update(); }
    });
    form.addEventListener('input', update); update();

    // Remove every line (start from scratch); leaves one empty materials and labor line.
    function clearLines() {
      form.querySelectorAll('.costrow').forEach((r) => r.remove());
      ['material', 'labor'].forEach((cat) => form.querySelector('.costrows[data-cat=' + cat + ']').insertAdjacentHTML('beforeend', document.getElementById('rowTpl-' + cat).innerHTML));
      update();
    }
    document.getElementById('clearAll').addEventListener('click', () => { if (confirm('Remove all lines from this sheet? Nothing is saved until you tap Save.')) clearLines(); });

    // "Paste a note" → Claude → lines filled in for review.
    const msg = document.getElementById('noteMsg');
    document.getElementById('noteFill').addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const note = document.getElementById('noteText').value.trim();
      if (!note) { msg.textContent = 'Paste your note first.'; return; }
      btn.disabled = true; msg.textContent = 'Claude is reading your note… (up to a minute)';
      try {
        const r = await fetch('/api/job-costs/parse-note', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ note }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Something went wrong.');
        if (!j.lines.length) throw new Error('No costs were found in that note.');
        if (document.getElementById('noteReplace').checked) form.querySelectorAll('.costrow').forEach((row) => row.remove());
        // drop empty rows so new lines aren't mixed with blanks
        form.querySelectorAll('.costrow').forEach((row) => { if (!row.querySelector('[name=desc]').value.trim() && !row.querySelector('[name=cost]').value.trim()) row.remove(); });
        const sums = { material: 0, labor: 0, other: 0 };
        j.lines.forEach((l) => {
          const box = form.querySelector('.costrows[data-cat=' + l.cat + ']');
          box.insertAdjacentHTML('beforeend', document.getElementById('rowTpl-' + l.cat).innerHTML);
          const row = box.lastElementChild;
          row.querySelector('[name=desc]').value = l.description;
          row.querySelector('[name=date]').value = l.date || '';
          const v = row.querySelector('input[name=vendor]:not([type=hidden])'); if (v) v.value = l.vendor || '';
          row.querySelector('[name=qty]').value = l.qty;
          row.querySelector('[name=unit]').value = l.unit || '';
          row.querySelector('[name=cost]').value = l.unitCost;
          sums[l.cat] += l.qty * l.unitCost;
        });
        if (j.jobValue && form.elements.jobValue) form.elements.jobValue.value = j.jobValue;
        update();
        msg.textContent = 'Added ' + j.lines.length + ' lines: Materials ' + money(sums.material) + ' · Labor ' + money(sums.labor) + ' · Other ' + money(sums.other) + (j.jobValue && form.elements.jobValue ? ' · Job value ' + money(j.jobValue) : '') + '. Check them against your note, then tap Save.';
      } catch (e) { msg.textContent = e.message; }
      btn.disabled = false;
    });
  })();
</script>`,
  });
}

function costDetail({ company, sheet: s, t, flash, sharedNames = null, canOpenContract = () => true }) {
  const section = (cat, label) => {
    const mine = (s.lines || []).filter((l) => l.cat === cat);
    if (!mine.length) return '';
    const sub = cat === 'material' ? t.material : t[cat];
    const v = cat !== 'labor';
    const span = v ? 6 : 5;
    return `<h2 class="stats-title" style="margin-top:1.6rem">${label}</h2>
<div class="card flush tablescroll"><table class="list">
  <thead><tr><th>Date</th><th>Description</th>${v ? '<th>Bought from</th>' : ''}<th class="num">Qty</th><th>Unit</th><th class="num">Unit cost</th><th class="num">Total</th></tr></thead>
  <tbody>${mine.map((l) => `<tr><td class="nowrap">${l.date ? esc(f.date(l.date)) : '<span class="muted">—</span>'}</td><td>${esc(l.description)}</td>${v ? `<td>${esc(l.vendor) || '<span class="muted">—</span>'}</td>` : ''}<td class="num">${esc(l.qty)}</td><td>${esc(l.unit)}</td><td class="num">${money(l.unitCost)}</td><td class="num">${money(J.lineTotal(l))}</td></tr>`).join('')}</tbody>
  <tfoot><tr><td colspan="${span}"><b>${label} subtotal</b></td><td class="num"><b>${money(sub)}</b></td></tr>
  ${cat === 'material' && t.tax ? `<tr><td colspan="${span}">Sales tax (${esc(s.taxPct)}%)</td><td class="num">${money(t.tax)}</td></tr>` : ''}</tfoot>
</table></div>`;
  };
  return layout({
    title: s.number, admin: true, company, flash, active: 'jobcosts',
    body: `<div class="row between wrap">
  <div><h1>Job cost ${esc(s.number)} <span class="h1-status">${statusBadge(s)}</span></h1>${s.closed && s.closedAt ? `<p class="small muted">Closed ${esc(f.date(s.closedAt.slice(0, 10)))}</p>` : ''}<p class="muted">${t.contract ? `${canOpenContract(t.contract) ? `<a href="/orders/${t.contract.id}">${esc(t.contract.number)}</a>` : esc(t.contract.number)} · ${esc(t.contract.projectName || '')} · ${esc(t.contract.ownerName)}` : esc(s.title || 'Not linked to a contract')}${viewerIsOwner() && s.createdByName ? ` · ${esc(s.createdByName)}` : ''} · internal only</p>
  ${sharedNames ? `<p class="small muted">👁 Team can see: ${sharedNames.length ? esc(sharedNames.join(', ')) : 'only you'}${s.createdByName && !sharedNames.includes(s.createdByName) ? ` (and ${esc(s.createdByName)})` : ''}</p>` : ''}</div>
  <div class="row gap wrap">${viewerIsOwner() ? `<form method="post" action="/job-costs/${s.id}/status" style="margin:0"><input type="hidden" name="closed" value="${s.closed ? '0' : '1'}">${s.closed ? '<button class="btn ghost">Reopen job</button>' : `<button class="btn ghost" onclick="return confirm('Mark this job as closed / settled?')">✓ Mark job closed</button>`}</form>` : ''}<a class="btn ghost" href="/job-costs/${s.id}/edit">Edit</a><a class="btn" href="/job-costs">← Back to Job Costs</a></div>
</div>
<div class="costhead">
  <div class="profit-tile ${profitClass(t)}">
    <span class="stat-label">${t.value && t.profit < 0 ? 'Loss' : 'Profit'}</span>
    <b>${t.value ? signed(t.profit) : '—'}</b>
    <span class="pt-sub">${t.value ? `${J.pct(t.margin)} margin` : 'Add a job value to see profit'}</span>
    ${t.value && t.profit > 0 && Number(s.splitWays) >= 2 ? `<span class="pt-split"><span class="stat-label">Split ${esc(s.splitWays)} ways</span><b>${money(J.cents(t.profit / Number(s.splitWays)))}</b> each</span>` : ''}
  </div>
  <div class="ledger costledger">
    <div><span class="stat-label">Job value</span><b>${t.value ? money(t.value) : '—'}</b>${t.contract && t.coTotal ? `<span class="muted small">${money(t.original)} + ${signed(t.coTotal)} change orders</span>` : ''}</div>
    <div><span class="stat-label">Materials${t.tax ? ' + tax' : ''}</span><b>${money(t.materialWithTax)}</b></div>
    <div><span class="stat-label">Labor</span><b>${money(t.labor)}</b></div>
    <div><span class="stat-label">Other</span><b>${money(t.other)}</b></div>
    <div><span class="stat-label">Total cost</span><b>${money(t.cost)}</b></div>
  </div>
</div>
${section('material', 'Materials')}
${section('labor', 'Labor')}
${section('other', 'Other costs')}
${(() => { const bv = J.byVendor(s); return bv.length > 1 || (bv.length === 1 && bv[0][0] !== 'Not specified') ? `<h2 class="stats-title" style="margin-top:1.6rem">Spent by store <span class="muted">(materials and other costs, before tax)</span></h2>
<div class="card flush tablescroll"><table class="list"><tbody>${bv.map(([name, amt]) => `<tr><td>${esc(name)}</td><td class="num">${money(amt)}</td></tr>`).join('')}</tbody></table></div>` : ''; })()}
${!(s.lines || []).length ? '<div class="card empty">No costs entered yet. <a href="/job-costs/' + s.id + '/edit">Add materials and labor</a>.</div>' : ''}
${s.notes ? `<div class="card" style="margin-top:1.4rem"><h2>Notes</h2><p class="pre">${esc(s.notes)}</p></div>` : ''}
<form method="post" action="/job-costs/${s.id}/delete" onsubmit="return confirm('Delete job cost sheet ${esc(s.number)}?')" style="margin-top:2rem"><button class="link danger">Delete job cost sheet</button></form>`,
  });
}

// Small internal card on the contract page.
function contractCard(c, sheet, t) {
  if (!sheet) {
    return `<div class="card"><h2>Job cost <span class="muted small">(internal)</span></h2>
      <p class="muted small">Track material and labor costs and see your profit on this job.</p>
      <a class="btn ghost small" href="/job-costs/new?contract=${c.id}">+ Job cost</a></div>`;
  }
  return `<div class="card"><h2>Job cost <span class="muted small">(internal)</span></h2>
    <dl class="mini">
      <dt>Materials</dt><dd>${money(t.materialWithTax)}</dd>
      <dt>Labor</dt><dd>${money(t.labor)}</dd>
      ${t.other ? `<dt>Other</dt><dd>${money(t.other)}</dd>` : ''}
      <dt>Total cost</dt><dd><b>${money(t.cost)}</b></dd>
      <dt>Profit</dt><dd><span class="badge ${profitClass(t)}">${signed(t.profit)} · ${J.pct(t.margin)}</span></dd>
    </dl>
    <a class="btn ghost small" href="/job-costs/${sheet.id}">Open ${esc(sheet.number)}</a></div>`;
}

module.exports = { costsPage, pickJob, costForm, costDetail, contractCard };
