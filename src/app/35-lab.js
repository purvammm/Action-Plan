/* Lab page (B5 hands-on labs): goal, done-when, peak memory, setup, the lab files (each file and a .zip),
 * numbered steps with checkboxes (state.labs[labId].steps), expected output, verification (labs[labId].verified),
 * the three most likely failures, clean-up with cost warnings and one reflection question (labs[labId].notes).
 * Owned by shell-learn. */
'use strict';
(function () {
  const App = window.App;
  const h = App.h;
  const U = App.util;
  const L = App.learn;
  const st = () => App.store.state;

  const ENV = {
    kind: ['kind cluster on your laptop', 'Docker (or Podman) with kind; the setup script creates the three-node ss-local cluster.'],
    docker: ['Docker Engine on your laptop', 'Docker Engine or Docker Desktop with Compose and BuildKit.'],
    host: ['Linux shell with sudo', 'Ubuntu in WSL 2, a Linux VM or a Linux laptop: the lab uses kernel features directly.'],
    kubeadm: ['Linux VMs with kubeadm', 'Three Ubuntu VMs (or one, where the lab says so) for a real kubeadm cluster.'],
  };

  function labState(id) { return st().labs[id] || {}; }
  function updateLab(id, fn) {
    App.store.update((s) => { const x = (s.labs[id] = s.labs[id] || { steps: {}, verified: false, notes: '' }); x.steps = x.steps || {}; fn(x); }, { what: 'lab' });
  }

  L.renderLab = function renderLab(lab) {
    const m = L.mod(lab.module) || { id: lab.module, n: '', title: '' };
    const root = h('article.page.lab-page', { dataset: { lab: lab.id } });
    const toc = [];
    let n = 0;
    const sec = (key, title, kids) => { n += 1; const s = L.section({ id: `lab-${key}`, n, title, cls: `lab-part lab-${key}` }, ...kids.filter(Boolean)); toc.push({ id: s.id, text: `${n}. ${title}` }); root.appendChild(s); return s; };
    const env = ENV[lab.env] || [lab.env, ''];
    const proj = lab.project && (App.C.projects || []).find((p) => p.id === lab.project);

    // progress
    const progressBox = h('div.lab-progress');
    const paintProgress = () => {
      const info = L.labInfo(lab.id);
      progressBox.replaceChildren(
        L.ui.bar(L.pct(info.done, info.total), 'Lab steps done', { valueText: `${info.done} of ${info.total} steps done` }),
        h('p.tnum.lab-progress-text', `${info.done} of ${info.total} steps done`, info.verified ? ' · ' : '', info.verified ? L.statusBadge('done', 'Verified') : null));
    };
    root.appendChild(L.ui.pageHeader({
      kicker: `Module ${m.n} · Lab`, title: `Lab: ${lab.title}`, back: { href: `#/learn/${m.id}`, label: `Module ${m.n}` },
      meta: h('div.lab-head-meta',
        h('ul.lesson-meta', h('li', L.icon('timer', 16), h('span.tnum', `${lab.minutes} min`)), h('li', L.icon('lab', 16), env[0]),
          proj ? h('li', 'Builds ', h('a', { href: `#/projects/${proj.id}` }, `project ${proj.id}: ${proj.title}`)) : lab.project ? h('li', `Builds project ${lab.project}`) : null),
        progressBox),
    }));
    paintProgress();

    sec('goal', 'Goal', [L.prose(lab.goal)]);
    sec('done', 'Done when', [L.prose(lab.done)]);
    sec('before', 'Before you start', [
      h('dl.lab-facts',
        h('div', h('dt', 'Runs on'), h('dd', env[0], env[1] ? h('span.muted', ` · ${env[1]}`) : null)),
        h('div', h('dt', 'Peak memory'), h('dd', lab.peakMemory || 'Not measured yet')),
        h('div', h('dt', 'Time'), h('dd', `About ${lab.minutes} minutes`))),
      L.prose(lab.setup)]);
    sec('files', 'Lab files', [h('p', 'Download the whole folder, or single files when you only need one. Scripts keep their execute permission inside the .zip.'), L.downloads(lab.folder)]);

    // steps
    const x0 = labState(lab.id);
    const steps = h('ol.lab-steps', lab.steps.map((s, i) => {
      const cid = `${lab.id}-step-${i}`;
      const box = h('input.lab-check', { type: 'checkbox', id: cid, checked: !!(x0.steps && x0.steps[i]) });
      const li = h('li.lab-step', { id: `${lab.id}-s${i + 1}`, class: box.checked ? 'is-done' : null },
        h('div.lab-step-head', box, h('h3.lab-step-title', h('label', { for: cid }, h('span.step-n', `Step ${i + 1}`), ' ', L.inlineHtml(s.title)))),
        L.prose(s.body, 'lab-step-body', { top: 4 }),
        s.expect ? h('div.expect', h('p.expect-label', 'Expected output'), h('pre.expect-out', { tabindex: '0', 'aria-label': `Expected output for step ${i + 1}` }, h('code', s.expect))) : null);
      box.addEventListener('change', () => {
        updateLab(lab.id, (x) => { if (box.checked) x.steps[i] = true; else delete x.steps[i]; });
        li.classList.toggle('is-done', box.checked);
        paintProgress();
      });
      return li;
    }));
    sec('steps', 'Steps', [h('p.part-lead', 'Tick each step when its output matches. Your ticks are saved on this device.'), steps]);

    // verify
    const vid = `${lab.id}-verified`;
    const vbox = h('input', { type: 'checkbox', id: vid, checked: !!x0.verified });
    vbox.addEventListener('change', () => {
      updateLab(lab.id, (x) => { x.verified = vbox.checked; x.verifiedAt = vbox.checked ? new Date().toISOString() : null; });
      paintProgress();
      if (vbox.checked) L.ui.toast(`Lab ${lab.title} marked as verified.`, { kind: 'ok' });
    });
    sec('verify', 'Verify', [L.prose(lab.verify), h('ul.check-list.verify-box', h('li', h('label.verify-label', { for: vid }, vbox, h('span', 'verify.sh ended with PASS. Mark this lab as verified.'))))]);

    // failures
    sec('failures', 'If something goes wrong', [h('p.part-lead', 'The three failures learners hit most often, with the cause and the fix.'),
      h('ol.failures', (lab.failures || []).map((f) => h('li.failure.card',
        h('p.failure-row', h('span.fl-label', 'Symptom'), L.inlineHtml(f.symptom)),
        f.cause ? h('p.failure-row', h('span.fl-label', 'Cause'), L.inlineHtml(f.cause)) : null,
        h('p.failure-row', h('span.fl-label.fl-fix', 'Fix'), L.inlineHtml(f.fix)))))]);

    // clean-up
    sec('cleanup', 'Clean up', [
      h('div.callout.callout-watch', { role: 'note' }, h('p.callout-title', 'Watch out: costs and leftovers'),
        h('p', 'Run the clean-up even when a step failed. Local clusters and containers keep holding memory and disk until you delete them, and anything you created in a cloud account keeps costing money until it is deleted.')),
      L.prose(lab.cleanup)]);

    // reflection
    const rid = `${lab.id}-reflection`;
    const ta = h('textarea.notes-input', { id: rid, rows: '4', 'aria-describedby': rid + '-s' });
    ta.value = x0.notes || '';
    const status = h('p.notes-status.muted', { id: rid + '-s', 'aria-live': 'polite' }, x0.notes ? 'Saved on this device.' : 'Your answer is saved on this device as you type.');
    const saveNotes = () => {
      const text = ta.value.slice(0, 20000);
      if ((labState(lab.id).notes || '') === text) return;
      App.store.update((s) => { const x = (s.labs[lab.id] = s.labs[lab.id] || { steps: {}, verified: false, notes: '' }); x.notes = text; }, { what: 'lab', silent: true });
      status.textContent = `Saved ${L.fmtWhen(new Date().toISOString())}.`;
    };
    const later = U.debounce(saveNotes, 500);
    ta.addEventListener('input', () => { status.textContent = 'Saving…'; later(); });
    ta.addEventListener('blur', saveNotes);
    L.onLeave(root, saveNotes);
    sec('reflection', 'Reflection', [h('p.reflection-q', L.inlineHtml(lab.reflection)), h('label.notes-label', { for: rid }, 'Your answer'), ta, status]);

    root.appendChild(L.prevNext(lab.id));
    L.toc(root, toc);
    return root;
  };
})();
