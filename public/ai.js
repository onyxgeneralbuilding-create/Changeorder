// Adds "Write with AI" and "Fix my writing" under every <textarea data-ai="…">.
(function () {
  document.querySelectorAll('textarea[data-ai]').forEach(function (box) {
    var form = box.form;
    var bar = document.createElement('div');
    bar.className = 'aibar';
    bar.innerHTML = '<button type="button" class="btn ghost small" data-mode="write">✨ Write with AI</button>'
      + '<button type="button" class="btn ghost small" data-mode="fix">✨ Fix my writing</button>'
      + '<button type="button" class="link small" data-undo hidden>Undo</button>'
      + '<span class="aimsg muted small" role="status"></span>';
    (box.closest('label') || box).insertAdjacentElement('afterend', bar);
    var msg = bar.querySelector('.aimsg');
    var undo = bar.querySelector('[data-undo]');
    var before = null;
    var val = function (n) { var el = form && form.elements.namedItem(n); return el && el.value ? el.value.trim() : ''; };

    undo.addEventListener('click', function () {
      if (before === null) return;
      box.value = before; before = null; undo.hidden = true; msg.textContent = '';
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });

    bar.querySelectorAll('[data-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-mode');
        var items = form ? Array.prototype.map.call(form.querySelectorAll('[name=itemDesc]'), function (i) { return i.value.trim(); }).filter(Boolean) : [];
        if (mode === 'fix' && !box.value.trim()) { msg.textContent = 'Type something first, then tap Fix.'; return; }
        if (mode === 'write' && !box.value.trim() && !items.length) { msg.textContent = 'Type a few words about the job first (e.g. “replace kitchen cabinets, quartz counters”).'; return; }
        var buttons = bar.querySelectorAll('[data-mode]');
        buttons.forEach(function (b) { b.disabled = true; });
        msg.textContent = mode === 'write' ? 'Claude is writing…' : 'Claude is fixing…';
        fetch('/api/ai/scope', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
          body: JSON.stringify({
            mode: mode, text: box.value, docType: box.getAttribute('data-ai'),
            context: { projectName: val('projectName'), workAt: [val('workAddress') || val('ownerAddress'), val('workCityStateZip') || val('ownerCityStateZip')].filter(Boolean).join(', '), items: items },
          }),
        }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Something went wrong.'); return j; }); })
          .then(function (j) {
            before = box.value; box.value = j.text; undo.hidden = false;
            msg.textContent = 'Done — read it over before saving.';
            box.dispatchEvent(new Event('input', { bubbles: true }));
          })
          .catch(function (e) { msg.textContent = e.message; })
          .finally(function () { buttons.forEach(function (b) { b.disabled = false; }); });
      });
    });
  });
})();
