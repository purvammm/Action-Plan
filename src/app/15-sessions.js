/* SD.sessions: shared helpers for session lists and the Session screen — content routes for session items,
   the steps of each session kind (ARCHITECTURE §5), status labels and a compact session row. */
(function (root) {
  'use strict';
  const SD = (root.SD = root.SD || {});
  const U = SD.util;
  const { html } = U;
  const C = () => SD.C || {};

  const STATUS = {
    done: { label: 'Done', icon: 'check-circle', tone: 'ok' },
    partial: { label: 'In progress', icon: 'half-circle', tone: 'warn' },
    skipped: { label: 'Skipped', icon: 'arrow-right', tone: 'neutral' },
    todo: { label: 'Planned', icon: 'circle', tone: 'neutral' },
  };
  const moduleById = (id) => (C().modules || []).find((m) => m.id === id) || null;
  const phaseByNum = (n) => (C().phases || []).find((p) => p.num === n) || null;
  /** Outline entry of a lesson id: { id, num, kind, title, minutes, module }. */
  function lessonInfo(id) {
    for (const m of C().modules || []) {
      const l = (m.outline || []).find((x) => x.id === id);
      if (l) return Object.assign({ module: m.id }, l);
    }
    const full = C().lessons && C().lessons[id];
    return full ? { id, num: full.num, kind: full.kind, title: full.title, module: full.module } : null;
  }
  /** Route and label for one content id of a session (lesson, lab, review or checkpoint). */
  function itemLink(id, anchor) {
    const a = anchor ? `#${anchor}` : '';
    if (/-lab$/.test(id)) { const lab = C().labs && C().labs[id]; return { id, kind: 'lab', href: `#/lab/${id}${a}`, label: lab ? lab.title : 'Open the lab' }; }
    if (/-review$/.test(id)) { const r = C().reviews && C().reviews[id]; return { id, kind: 'review', href: `#/review/${id}${a}`, label: r ? r.title : 'Open the review' }; }
    if (/-checkpoint$/.test(id)) { const r = C().checkpoints && C().checkpoints[id]; return { id, kind: 'checkpoint', href: `#/checkpoint/${id}${a}`, label: r ? r.title : 'Open the checkpoint' }; }
    const l = lessonInfo(id);
    if (l) return { id, kind: 'lesson', href: `#/learn/${l.module}/${id}${a}`, label: `${l.num} ${l.title}`, lesson: l };
    return { id, kind: 'other', href: `#/learn`, label: id };
  }
  const lessonItems = (s) => (s.items || []).filter((id) => !/-(lab|review|checkpoint)$/.test(id));
  const linkList = (links) => html`<ul class="step-links" role="list">${links.map((l) => html`<li><a href="${l.href}">${l.label}${SD.ui.icon('chevron', { size: 14 })}</a></li>`)}</ul>`;

  /** Steps for a session: [{ key, title, text, links: [{ href, label }], kind: "check" | "auto" | "lab-verify" | "lab-reflect" }]. */
  function steps(s) {
    const due = SD.srs ? SD.srs.due().length : 0;
    const reviewText = due ? `${U.plural(due, 'card')} due. Review for up to 10 minutes.` : 'No cards are due today, so you can tick this straight away.';
    const lessons = lessonItems(s).map((id) => itemLink(id));
    const anchorLinks = (anchor, label) => lessonItems(s).map((id) => { const l = itemLink(id, anchor); return { href: l.href, label: lessons.length > 1 ? `${label}: ${l.lesson ? l.lesson.num : id}` : label }; });
    const out = [];
    const reviewStep = { key: 'review', title: 'Review due cards', text: reviewText, links: due ? [{ href: '#/practice/cards', label: 'Review flashcards' }] : [] };
    if (s.kind === 'lesson' || s.kind === 'walkthrough') {
      out.push(reviewStep);
      const independent = lessonItems(s).some((id) => C().lessons[id] && C().lessons[id].assist === 'independent');
      if (s.kind === 'walkthrough' && independent) out.push({ key: 'first', title: 'Design it first', text: 'A timed design on the canvas before you read anything. The model answer opens after you commit.', links: anchorLinks('part-tryit', 'Start the timed design') });
      out.push({ key: 'read', title: 'Read', text: s.kind === 'walkthrough' ? 'Requirements, estimates, API, data model, the diagram, the deep dives, failures and trade-offs.' : 'In simple words, the analogy, how it works and the worked example.', links: lessons });
      out.push({ key: 'try', title: 'Try it', text: 'Commit an answer to each task before you look at the reveal.', links: anchorLinks('part-tryit', 'Go to Try it') });
      out.push({ key: 'quick', title: 'Quick questions', text: 'Three retrieval questions at the end of the lesson.', links: anchorLinks('part-quick', 'Go to the quick questions') });
      out.push({ key: 'complete', title: 'Mark complete', text: 'Marks the lesson complete and adds its flashcards to your deck.', kind: 'complete' });
    } else if (s.kind === 'mc') {
      out.push(reviewStep);
      out.push({ key: 'read', title: 'Read the prompt and the model', text: 'Requirements, entities, the class and sequence diagrams and the patterns used.', links: lessons });
      out.push({ key: 'build', title: 'Timed build from the starter (local)', text: 'Build it on your machine against the clock: use the focus timer at 50 minutes.', links: anchorLinks('part-tryit', 'Open the build task'), kind: 'starter' });
      out.push({ key: 'summary', title: 'Paste the test summary', text: 'Paste the “Tests run:” line from your local build into the task. It is recorded as Self-checked (local run).', links: anchorLinks('part-tryit', 'Paste the summary') });
      out.push({ key: 'compare', title: 'Compare with the model and the rubric', text: 'Read the full solution and score yourself with the machine-coding rubric.', links: anchorLinks('part-example', 'Open the model solution') });
    } else if (s.kind === 'lab') {
      const labId = (s.items || []).find((id) => /-lab$/.test(id)) || (s.items || [])[0];
      out.push({ key: 'setup', title: 'Setup', text: 'Prerequisites and only the services this lab needs.', links: [itemLink(labId, 'setup')].map((l) => ({ href: l.href, label: 'Open the setup' })) });
      out.push({ key: 'steps', title: 'Steps', text: 'Numbered steps with exact commands and the expected output.', links: [{ href: itemLink(labId, 'steps').href, label: 'Open the steps' }] });
      out.push({ key: 'verify', title: 'Verify', text: 'Run the verify script and paste its last line here. It is recorded as Self-checked (local run).', kind: 'lab-verify', labId });
      out.push({ key: 'cleanup', title: 'Clean-up', text: 'Stop and remove the containers and volumes the lab created.', links: [{ href: itemLink(labId, 'cleanup').href, label: 'Open the clean-up' }] });
      out.push({ key: 'reflect', title: 'Reflection', text: (C().labs[labId] && U.textOf(C().labs[labId].reflection)) || 'One question: what would break first if the load doubled, and how would you know?', kind: 'lab-reflect', labId });
    } else if (s.kind === 'review') {
      const id = (s.items || [])[0];
      const weak = SD.progress ? SD.progress.weakestTopic() : null;
      out.push({ key: 'quiz', title: 'Mixed quiz', text: 'Ten questions: about six from this module and four from earlier ones.', links: [{ href: itemLink(id).href, label: 'Start the mixed quiz' }] });
      out.push({ key: 'cards', title: 'Due flashcards', text: reviewText, links: [{ href: '#/practice/cards', label: 'Review flashcards' }] });
      out.push({ key: 'weakest', title: 'Weakest topic', text: weak ? `Your weakest area so far: ${weak.title}.` : 'No weak spot shows in your results yet: revisit the lesson you found hardest.', links: weak ? [{ href: weak.href, label: 'Revise it' }] : [] });
      out.push({ key: 'miniround', title: 'Timed mini-round', text: 'A short timed design with a checklist and a model answer.', links: [{ href: itemLink(id, 'miniround').href, label: 'Start the mini-round' }] });
    } else if (s.kind === 'checkpoint') {
      const id = (s.items || [])[0];
      const ph = phaseByNum(s.phase);
      out.push({ key: 'test', title: 'Mixed test', text: 'Fifteen questions across the phase.', links: [{ href: itemLink(id).href, label: 'Start the test' }] });
      out.push({ key: 'practical', title: 'Practical', text: 'A timed design scored with the interview rubric.', links: [{ href: itemLink(id, 'practical').href, label: 'Start the practical' }] });
      out.push({ key: 'phase', title: 'Phase complete', text: `Finishing this session completes ${ph ? `Phase ${ph.num}: ${ph.title}` : 'the phase'}.`, kind: 'auto' });
    } else {
      out.push({ key: 'work', title: 'Work through the session', text: '', links: (s.items || []).map((id) => itemLink(id)) });
    }
    return out;
  }

  /** A compact row: number, kind, title, module and (optional) date and status. */
  function row(s, o) {
    o = o || {};
    const st = SD.plan.status(s.id);
    const S = STATUS[st] || STATUS.todo;
    const m = moduleById(s.module);
    const date = o.date === false ? null : SD.plan.dateOf(s.id);
    return html`<li class="srow is-${st}${o.today ? ' is-today' : ''}" data-sid="${s.id}">
      <span class="srow-status" title="${S.label}">${SD.ui.icon(S.icon, { size: 18 })}<span class="visually-hidden">${S.label}</span></span>
      <a class="srow-main" href="#/session/${s.id}"><span class="srow-title"><span class="srow-num">${s.num}</span><span class="srow-text">${s.title}</span></span>
        <span class="srow-meta">${SD.ui.kindBadge(s.kind)}${m && o.module !== false ? html`<span>Module ${m.num}</span>` : ''}<span>${s.minutes || 60} min</span></span></a>
      ${date ? html`<span class="srow-date${st === 'done' ? ' is-past' : ''}">${o.relative ? relDate(date) : U.fmtShort(date)}</span>` : ''}</li>`;
  }
  function relDate(d) {
    const n = U.diffDays(d, U.todayISO());
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n > 1 && n < 7) return U.fmtShort(d).split(' ')[0];
    return U.fmtShort(d);
  }

  SD.sessions = { STATUS, steps, row, itemLink, lessonInfo, lessonItems, moduleById, phaseByNum, linkList, relDate };
})(typeof window !== 'undefined' ? window : globalThis);
