/* Lab pages: #/learn/mNN/lab (?part=setup|steps|verify|cleanup|reflection|cost|files scrolls to that part).
   Shows the goal, Done criteria and the "how this was tested" note (lab.ran), an hourly-billing banner with a
   timer button, setup, numbered steps with saved ticks (App.checks key "lab:<lab id>"), verify, the three
   likely failures, clean-up, a cost table computed from lab.cost and COURSE.facts.prices (one session,
   24 hours and 30 days of running time), the reflection question, and the lab's files from COURSE.labFiles
   (each one, or all as a .zip through Zip.build).
   Cost items: { price, qty } is hourly while running; per: 'month' is a monthly price prorated over 730 hours;
   per: 'lab' is usage once per lab run; usdOnce is a one-off amount; usdPerHour is an hourly amount. */
(function () {
  'use strict';
  var h = U.h;
  var HOURS_MONTH = 730;

  function priceOf(id) { var p = App.mdContext().price(id); return p && typeof p.usd === 'number' ? p : null; }
  function usd(v) {   // money in tables: two decimals from 0.10, more digits for small amounts
    var a = Math.abs(v);
    var txt = a === 0 ? '0.00' : a >= 0.1 ? v.toFixed(2) : a >= 0.001 ? v.toFixed(4) : v.toFixed(5);
    var parts = txt.split('.');
    parts[0] = parts[0].replace(/\B(?=(?:\d{3})+$)/g, ',');
    return 'USD ' + parts.join('.');
  }

  // Returns { rows, totals } where every row has hourly and once amounts in USD.
  function costModel(cost) {
    var rows = [];
    (cost.items || []).forEach(function (it) {
      var hourly = 0, once = 0, priceText = '';
      if (typeof it.usdPerHour === 'number') { hourly = it.usdPerHour; priceText = usd(it.usdPerHour) + ' per hour'; }
      else if (typeof it.usdOnce === 'number') { once = it.usdOnce; priceText = it.usdOnce === 0 ? 'No charge' : usd(it.usdOnce); }
      else if (it.price) {
        var p = priceOf(it.price);
        if (!p) { priceText = 'Price not found (' + it.price + ')'; }
        else {
          priceText = usd(p.usd) + ' ' + (p.unit || '');
          var qty = typeof it.qty === 'number' ? it.qty : 1;
          if (it.per === 'lab') once = p.usd * qty;
          else if (it.per === 'month') hourly = p.usd * qty / HOURS_MONTH;
          else hourly = p.usd * qty;
          if (qty !== 1) priceText += ' × ' + qty;
        }
      }
      rows.push({ label: it.label, note: it.note, priceText: priceText, hourly: hourly, once: once, perLab: it.per === 'lab' });
    });
    var hours = cost.sessionHours || 1;
    var totals = { session: 0, day: 0, month: 0 };
    rows.forEach(function (r) {
      totals.session += r.hourly * hours + r.once;
      totals.day += r.hourly * 24 + r.once;
      totals.month += r.hourly * HOURS_MONTH + r.once;
    });
    return { rows: rows, totals: totals, hours: hours };
  }

  function costTable(lab) {
    if (!lab.cost) return null;
    var m = costModel(lab.cost);
    var body = m.rows.map(function (r) {
      return h('tr', null,
        h('th', { scope: 'row' }, r.label, r.note ? h('div', { class: 'tiny muted' }, r.note) : null),
        h('td', null, r.priceText),
        h('td', { class: 'num' }, usd(r.hourly * m.hours + r.once)),
        h('td', { class: 'num' }, usd(r.hourly * 24 + r.once)),
        h('td', { class: 'num' }, usd(r.hourly * HOURS_MONTH + r.once)));
    });
    body.push(h('tr', { class: 'total-row' }, h('th', { scope: 'row' }, 'Total'), h('td', null, ''),
      h('td', { class: 'num' }, h('strong', null, usd(m.totals.session))),
      h('td', { class: 'num' }, h('strong', null, usd(m.totals.day))),
      h('td', { class: 'num' }, h('strong', null, usd(m.totals.month)))));
    var table = h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Lab cost' },
      h('table', { class: 'tbl' },
        h('caption', null, 'Cost of this lab in ap-south-1 (USD, before tax)'),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Item'), h('th', { scope: 'col' }, 'Price'),
          h('th', { scope: 'col', class: 'num' }, 'One session (' + U.plural(m.hours, 'hour') + ')'),
          h('th', { scope: 'col', class: 'num' }, 'Left running 24 h'),
          h('th', { scope: 'col', class: 'num' }, 'Left running 30 days'))),
        h('tbody', null, body)));
    var credits = h('p', { class: 'small', html: App.mdInline('On the Free plan these charges come out of your credits (up to USD {{fact:values.freePlan.creditsTotalMax}} in total, for at most {{fact:values.freePlan.months}} months); per-lab usage appears once per run. Prices are the verified ap-south-1 prices in Settings → Versions & sources.') });
    return h('div', { class: 'stack' }, table, lab.cost.notes ? h('div', { class: 'prose', html: App.md(lab.cost.notes) }) : null, credits);
  }

  function filesFor(lab) {
    var all = (typeof COURSE !== 'undefined' && COURSE.labFiles) || {};
    var prefix = (lab.folder || '').replace(/\/+$/, '') + '/';
    return Object.keys(all).filter(function (k) { return prefix !== '/' && k.indexOf(prefix) === 0; }).sort().map(function (k) {
      return { path: k, name: k.slice(prefix.length), data: all[k] };
    });
  }
  function download(name, data, type) {
    var blob = new Blob([data], { type: type || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = h('a', { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function filesSection(lab) {
    var files = filesFor(lab);
    if (!files.length) return h('p', { class: 'muted' }, 'This lab\'s files are not in this build.');
    var folderName = (lab.folder || 'lab').split('/').pop();
    var zipBtn = (typeof Zip !== 'undefined' && Zip.build) ? UI.button('Download all as ' + folderName + '.zip', { kind: 'primary', icon: 'download', onClick: function () {
      try {
        var bytes = Zip.build(files.map(function (f) { return { name: folderName + '/' + f.name, data: f.data }; }));
        download(folderName + '.zip', bytes, 'application/zip');
      } catch (e) { App.toast('Could not build the zip file: ' + e.message, { kind: 'bad' }); }
    } }) : null;
    return h('div', { class: 'stack' },
      h('p', { class: 'small muted' }, 'Keep the folder structure: the scripts call ../tools/sweep.sh, so put this folder next to labs/tools (download that folder from the Module 1 lab).'),
      zipBtn ? h('div', { class: 'row lab-zip' }, zipBtn) : null,
      h('ul', { class: 'list card file-list' }, files.map(function (f) {
        return h('li', { class: 'row row-between' }, h('code', null, f.name),
          UI.button('Download', { size: 'sm', icon: 'download', ariaLabel: 'Download ' + f.name, onClick: function () { download(f.name.split('/').pop(), f.data); } }));
      })));
  }

  function step(lab, s, i, key, onTick) {
    var id = 'lab-step-' + (i + 1);
    var cb = h('input', { type: 'checkbox', id: id + '-done', checked: App.checks.get(key, i), onchange: function () {
      App.checks.set(key, i, cb.checked);
      if (cb.checked) UI.announce('Step ' + (i + 1) + ' ticked.');
      if (onTick) onTick();
    } });
    return h('li', { class: 'lab-step card', id: id },
      h('div', { class: 'row row-top' }, cb,
        h('label', { for: id + '-done', class: 'grow' }, h('span', { class: 'lab-step-no' }, 'Step ' + (i + 1) + '. '), h('strong', null, s.title))),
      s.md ? h('div', { class: 'prose', html: App.md(s.md) }) : null,
      s.code ? h('div', { html: App.lv.code(s.code, { idPrefix: id + '-' }) }) : null,
      s.expect ? h('div', { class: 'lab-expect prose small' }, h('strong', null, 'Expected: '), h('span', { html: App.mdInline(s.expect) })) : null);
  }

  App.route('/learn/:module/lab', function (ctx) {
    var m = App.lv.moduleOrNull(ctx.params.module);
    var lab = m && m.lab;
    if (!lab) { App.lv.notFound(ctx, 'No lab here', 'Module "' + ctx.params.module + '" has no lab in this build yet.'); return; }
    var key = 'lab:' + lab.id;
    var steps = lab.steps || [];
    var session = App.sessions.byItem(lab.id);
    // The lede: minutes · Project Pn (a link when the project exists) · milestone · steps.
    var projId = lab.project && lab.project !== '—' ? String(lab.project).toLowerCase() : null;
    var hasProject = projId && (App.course.data().projects || []).some(function (p) { return p.id === projId; });
    var metaParts = [lab.minutes ? lab.minutes + ' minutes' : null,
      projId ? (hasProject ? h('a', { href: App.href.project(projId) }, 'Project ' + lab.project) : 'Project ' + lab.project) : null,
      lab.milestone || null, steps.length ? U.plural(steps.length, 'step') : null].filter(Boolean);
    var meta = h('p', { class: 'lede' });
    metaParts.forEach(function (x, i) { if (i) meta.appendChild(document.createTextNode(' · ')); meta.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
    // "Steps ticked" follows the ticks at once (it used to show the count from when the page opened).
    var progress = h('div', { class: 'lab-progress' });
    function drawProgress() {
      var n = App.checks.count(key);
      progress.innerHTML = '';
      progress.appendChild(UI.progressBar(steps.length ? n / steps.length : 0, { label: 'Steps ticked', text: n + ' of ' + steps.length, small: true, ok: steps.length > 0 && n === steps.length }));
    }
    drawProgress();
    var parts = [];
    function part(id, title, children) { parts.push({ id: id, text: title, level: 2 }); return App.lv.part(id, title, children); }

    var billing = null;
    if (lab.billing && lab.billing.hourly) {
      var minutes = lab.billing.timerMinutes || 50;
      billing = h('div', { class: 'blk-callout blk-callout-warn lab-billing', role: 'note' },
        h('div', { class: 'row row-top' }, UI.icon('clock'), h('div', { class: 'grow stack-sm stack' },
          h('strong', null, 'Billed by the hour'),
          h('div', { class: 'prose', html: App.md(lab.billing.warning || 'Some resources in this lab are billed for every hour they exist.') }),
          h('div', { class: 'row' }, UI.button('Start the ' + minutes + '-minute lab timer', { kind: 'primary', icon: 'timer', onClick: function () {
            App.timer.start({ minutes: minutes, session: session ? session.id : null, label: 'Lab: ' + lab.title });
            App.toast('Timer started. When it ends, run cleanup.sh even if you have not finished.', { kind: 'info' });
          } }), h('a', { href: '#' + (ctx.hash || '').replace(/^#/, '').split('?')[0] + '?part=cleanup' }, 'Jump to clean-up')))));
    } else if (lab.billing) {
      billing = h('div', { class: 'blk-callout blk-callout-prod', role: 'note' }, h('strong', null, 'Not billed by the hour. '), 'Nothing in this lab has an hourly charge. Usage, storage and any monthly items (alarms, keys, secrets) are in the cost table below; clean up when you finish so none of them keeps adding up.');
    }

    var view = h('div', { class: 'lab-page stack-lg stack' },
      UI.pageHead({ eyebrow: 'Module ' + App.course.moduleNum(m) + ' · Lab', title: lab.title || 'Lab', lede: meta,
        actions: [UI.button('Module ' + App.course.moduleNum(m), { href: App.href.module(m.id), icon: 'chevLeft', size: 'sm' })] }),
      progress, billing,
      part('goal', 'Goal', [h('div', { class: 'prose', html: App.md(lab.goal || '') }),
        lab.done ? h('div', { class: 'blk-callout blk-callout-prod lab-done' }, h('strong', null, 'Done when: '), h('span', { html: App.mdInline(lab.done) })) : null,
        lab.ran ? h('details', { class: 'lab-ran card' }, h('summary', null, 'How this lab was tested'), h('div', { class: 'prose small', html: App.md(lab.ran) })) : null]),
      lab.setup ? part('setup', 'Before you start', [h('div', { html: App.lv.blocks(lab.setup, { idPrefix: 'lab-setup-' }) })]) : null,
      part('steps', 'Steps', [h('ol', { class: 'lab-steps stack', role: 'list' }, steps.map(function (s, i) { return step(lab, s, i, key, drawProgress); }))]),
      lab.verify ? part('verify', 'Verify', [lab.verify.md ? h('div', { class: 'prose', html: App.md(lab.verify.md) }) : null,
        lab.verify.code ? h('div', { html: App.lv.code(lab.verify.code, { idPrefix: 'lab-verify-' }) }) : null]) : null,
      (lab.failures || []).length ? part('failures', 'If something goes wrong', [h('div', { class: 'stack' }, lab.failures.map(function (f) {
        return h('div', { class: 'card stack-sm stack lab-fail' }, h('p', null, h('strong', null, 'Symptom: '), h('span', { html: App.mdInline(f.symptom || '') })),
          h('p', null, h('strong', null, 'Likely cause: '), h('span', { html: App.mdInline(f.cause || '') })),
          h('p', null, h('strong', null, 'Fix: '), h('span', { html: App.mdInline(f.fix || '') })));
      }))]) : null,
      lab.cleanup ? part('cleanup', 'Clean up', [lab.cleanup.md ? h('div', { class: 'prose', html: App.md(lab.cleanup.md) }) : null,
        lab.cleanup.code ? h('div', { html: App.lv.code(lab.cleanup.code, { idPrefix: 'lab-cleanup-' }) }) : null]) : null,
      lab.cost ? part('cost', 'Cost', [costTable(lab)]) : null,
      lab.reflection ? part('reflection', 'Reflection', [h('div', { class: 'prose', html: App.md(lab.reflection) }),
        h('p', { class: 'small muted' }, 'Write your answer in today\'s note; you will use it in the interview drills.')]) : null,
      part('files', 'Lab files', [filesSection(lab)]),
      h('div', { class: 'row' }, UI.button('Finish this lab session', { kind: 'primary', icon: 'check', onClick: function () {
        App.sessions.finishItem(lab.id); App.toast('Lab session finished and logged. Did the sweep pass?', { kind: 'ok' });
      } })));
    ctx.el.appendChild(view);
    App.lv.hydrate(ctx.el);
    App.onThisPage(parts);
    if (ctx.query && ctx.query.part) App.lv.scrollToPart(ctx, ctx.query.part);
  }, { tab: 'learn' });
})();
