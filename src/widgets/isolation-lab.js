// Isolation anomaly lab (lesson 5.4). The learner picks a scenario, schedules the steps of two
// transactions, chooses an isolation level, predicts the anomaly and whether a statement waits,
// then replays what PostgreSQL did with exactly that schedule. Every schedule of every scenario was
// recorded at three levels by research/recorders/isolation-lab/record.sh.
{
  const ID = 'isolation-lab';

  const SC = {
    'lost-update': {
      title: 'Lost update: read, decide in Java, write',
      story: 'Diwali sale at Baner: one pack of toned milk (`RR-SKU-0042`) is left, and two buyers reserve it at the same moment. Each transaction reads the row, checks in Java that a pack is free, then writes the `reserved` value it computed. This is the read-modify-write of the lesson\'s `LostUpdate.java`.',
    },
    'conditional-update': {
      title: 'Fix 1: one conditional UPDATE',
      story: 'The same two buyers and the last pack, but the check and the change are one statement. Zero rows updated means sold out.',
    },
    'for-update': {
      title: 'Fix 2: SELECT ... FOR UPDATE, then decide',
      story: 'The same two buyers. Each locks the row while reading it, decides in Java, then writes.',
    },
    phantom: {
      title: 'Phantom: the same count twice',
      story: 'The Baner evening report (A) counts the `PLACED` orders twice in one transaction, while Ananya places order `RR-PNQ-2027-000126` (B). Three orders are `PLACED` before either starts.',
    },
    'write-skew': {
      title: 'Write skew: two riders ask for a break',
      story: 'Baner must keep at least one delivery rider on shift. At 21:00 Imran (A) and Kavya (B) both ask for a break: each transaction counts the riders on shift and, if more than one, takes only its own rider off.',
    },
  };
  const ORDER = ['lost-update', 'conditional-update', 'for-update', 'phantom', 'write-skew'];
  const OUTCOMES = [
    ['lost-update', 'A lost update: one write overwrites the other'],
    ['phantom', 'A phantom: the same query returns different rows'],
    ['write-skew', 'Write skew: a rule across rows breaks'],
    ['serialization-failure', 'A serialisation failure: SQLSTATE 40001, one transaction must retry'],
    ['none', 'No anomaly: the result matches running them one after the other'],
  ];
  const OUTCOME_LABEL = { 'lost-update': 'lost update', phantom: 'phantom', 'write-skew': 'write skew', 'serialization-failure': 'serialisation failure (40001)', none: 'no anomaly' };
  const LEVEL_NAME = { rc: 'READ COMMITTED', rr: 'REPEATABLE READ', ser: 'SERIALIZABLE' };

  // Plain-words explanation of every recorded event, in context.
  function explainEvents(scId, level, run, text, labels) {
    const who = (s) => labels[s] || s;
    const fresh = () => ({ began: false, ended: false, wrote: false, locked: false, snap: -1, lastRead: -1, waiting: 0 });
    const st = { A: fresh(), B: fresh() };
    const commitAt = { A: -1, B: -1 };
    const committedWrite = { A: false, B: false };
    return run.e.map((ev, i) => {
      const [s, n, k, sqlI, txtI] = ev;
      const o = s === 'A' ? 'B' : 'A';
      const me = st[s];
      const other = st[o];
      const sql = sqlI >= 0 ? text[sqlI] : '';
      const res = txtI != null && txtI >= 0 ? text[txtI] : '';
      const parts = [];
      const waited = (k === 'ok' || k === 'err') && me.waiting === n;
      if (waited) me.waiting = 0;
      const open = () => {
        if (me.began) return;
        me.began = true;
        me.snap = i;
        parts.push(level === 'rc' ? `${who(s)}'s transaction begins with this statement.` : `${who(s)}'s transaction begins here, and so does its snapshot: until it ends, it sees only what was committed before this statement started.`);
      };
      const seesOther = () => {
        if (other.wrote && !other.ended) return `${who(o)}'s change is not committed, so this read sees the last committed version. Readers never wait for writers in PostgreSQL (MVCC).`;
        if (!committedWrite[o]) return me.snap === i ? '' : level === 'rc' ? 'This statement takes a fresh snapshot, and nothing new has been committed since the last one, so it sees the same data.' : 'It reads from the snapshot taken at the transaction\'s first statement.';
        if (level === 'rc') return `${who(o)} has committed, and at READ COMMITTED each statement takes a new snapshot, so ${who(s)} sees that change.`;
        return commitAt[o] > me.snap ? `${who(o)} has committed, but ${who(s)}'s snapshot is older than that commit, so ${who(s)} still sees the old version.` : `${who(o)} committed before ${who(s)}'s snapshot was taken, so ${who(s)} sees that change.`;
      };
      if (k === 'ok') {
        open();
        if (/^select/.test(sql) && !/for update$/.test(sql)) {
          me.lastRead = i;
          parts.push(seesOther(), `Result: \`${res}\`.`);
        } else if (/for update$/.test(sql)) {
          me.lastRead = i;
          me.locked = true;
          if (waited) parts.push(level === 'rc' ? `${who(o)} has finished, so ${who(s)} gets the lock. At READ COMMITTED a locking read uses the newest committed version of the row: \`${res}\`.` : `${who(o)} has finished and ${who(s)} gets the lock: \`${res}\`.`);
          else parts.push(`${who(s)} reads the row and locks it: \`${res}\`. Any other writer or locker of this row must now wait for ${who(s)}.`);
        } else if (/^insert/.test(sql)) {
          me.wrote = true;
          parts.push(`${who(s)} inserts the new order. Nobody else can see it until ${who(s)} commits.`);
        } else {
          me.wrote = true;
          const staleRead = committedWrite[o] && commitAt[o] > me.lastRead && me.lastRead >= 0;
          if (scId === 'lost-update' && waited) parts.push(`${who(o)} has committed, so the row lock is free. At READ COMMITTED, PostgreSQL applies ${who(s)}'s UPDATE to the newest version of the row, and the statement sets the value ${who(s)} computed from its old read. ${who(o)}'s reservation is overwritten: a lost update.`);
          else if (scId === 'lost-update' && staleRead) parts.push(`${who(o)} committed after ${who(s)} read the row. ${who(s)}'s UPDATE writes the value it computed from that old read on top of ${who(o)}'s change, so ${who(o)}'s reservation is lost.`);
          else if (waited && res === '0 rows') parts.push(`${who(o)} has committed. At READ COMMITTED, PostgreSQL re-checks ${who(s)}'s \`WHERE\` clause on the newest version: \`on_hand - reserved >= 1\` is now false, so the UPDATE matches 0 rows and ${who(s)} tells its buyer the pack is sold out.`);
          else if (waited) parts.push(`${who(o)} has committed, so PostgreSQL applies the UPDATE to the newest version of the row (${res}).`);
          else if (scId === 'write-skew') parts.push(`Only this rider's own row changes (${res}). Nobody else writes that row, so there is no row conflict to wait for.`);
          else if (res === '0 rows') parts.push('`on_hand - reserved >= 1` is false on the version this statement sees, so 0 rows change: sold out.');
          else parts.push(`${who(s)} changes the row (${res}) and holds its row lock until it commits or rolls back.`);
        }
      } else if (k === 'wait') {
        open();
        me.waiting = n;
        parts.push(`This statement needs the row that ${who(o)} has changed or locked, so ${who(s)} waits (\`${res}\`) until ${who(o)} commits or rolls back. Two writers of one row never proceed together.`);
      } else if (k === 'queued') {
        parts.push(`${who(s)}'s next step is due now, but ${who(s)} is still waiting for its previous statement. A session runs one statement at a time, so this step runs as soon as ${who(s)} is free.`);
      } else if (k === 'java') {
        open();
        parts.push(`${who(s)}'s code decides in Java from what it read and sends nothing: ${res}.`);
      } else if (k === 'commit') {
        me.ended = true;
        commitAt[s] = i;
        if (me.wrote) committedWrite[s] = true;
        parts.push(me.wrote ? `${who(s)} commits. Its changes become visible to statements that start from now on, and its row locks are released.` : me.locked ? `${who(s)} commits. It changed nothing, but the commit releases the row lock it took with \`FOR UPDATE\`.` : `${who(s)} commits. It changed nothing, so there is nothing to make visible; its snapshot ends.`);
        if (other.waiting) parts.push(`${who(o)}'s waiting statement can continue.`);
      } else if (k === 'err') {
        open();
        if (/^40001/.test(res) && /concurrent update/.test(res)) parts.push(`${who(o)} changed this row and committed after ${who(s)}'s snapshot was taken. At ${LEVEL_NAME[level]}, PostgreSQL will not ${/for update$/.test(sql) ? 'lock' : 'change'} a row version ${who(s)} cannot see, so it fails the statement: \`${res}\`.`);
        else if (/^40001/.test(res)) parts.push(`Serializable snapshot isolation recorded what each transaction read. Each one read rows that the other changed, so no serial order gives both results, and PostgreSQL fails ${who(s)}: \`${res}\`.`);
        else parts.push(`The statement fails: \`${res}\`.`);
      } else if (k === 'rollback') {
        me.ended = true;
        me.wrote = false;
        parts.push(`${who(s)} rolls back. After an error a PostgreSQL transaction accepts no further statements (SQLSTATE 25P02) until it ends, so the code rolls back, which also releases its locks.`);
      } else if (k === 'skip') {
        parts.push(`Not run: ${who(s)}'s transaction has already failed and rolled back.`);
      } else if (k === 'retry') {
        st[s] = fresh();
        parts.push(`${who(s)} runs the whole transaction again, as \`@Retryable\` around \`@Transactional\` would: a new transaction and a new snapshot, after ${who(o)} has finished.`);
      }
      return parts.filter(Boolean).join(' ');
    });
  }

  function verdictWhy(scId, level, run, text) {
    const lv = LEVEL_NAME[level];
    const failed = run.e.find((x) => x[2] === 'err');
    const failText = failed && failed[4] >= 0 ? text[failed[4]] : '';
    switch (run.o) {
      case 'lost-update':
        return 'Both buyers read `reserved = 0` before the other had committed. B\'s UPDATE carried the value it computed in Java, so it overwrote the first reservation: two buyers were promised one pack. READ COMMITTED does not stop this; a conditional UPDATE, `FOR UPDATE` or a stricter level does.';
      case 'phantom':
        return 'At READ COMMITTED each statement takes a new snapshot. B committed between A\'s two counts, so the second count included Ananya\'s new order: 3, then 4.';
      case 'write-skew':
        return `Each transaction counted 2 riders on its own snapshot and took a different rider off shift. No row was written by both, so nothing conflicted at ${lv}, and the rule broke silently: 0 riders on shift.`;
      case 'serialization-failure':
        if (/dependencies/.test(failText)) return 'Under SERIALIZABLE, PostgreSQL tracked what each transaction read. Each read data the other changed, so no serial order could produce both results: one transaction failed with 40001, and its retry, starting after the other had committed, made the right decision.';
        return `At ${lv}, a transaction may not change or lock a row that another transaction changed after its snapshot. PostgreSQL failed that statement with 40001 instead of going ahead, and the retry, with a new snapshot, saw the pack was gone.`;
      default:
        if (scId === 'phantom') return level === 'rc' ? 'B\'s insert was not committed between A\'s two counts, so both counts agree.' : `At ${lv}, A keeps the snapshot of its first count, so both counts agree even if B commits in between.`;
        if (scId === 'write-skew') return 'One request finished before the other counted, so the second saw 1 rider on shift and refused the break.';
        if (run.w) return 'The second buyer waited for the first buyer\'s row lock and then worked on the committed version, so it saw the pack was gone: exactly one reservation.';
        return 'One buyer committed before the other read the row, so the second saw the pack was taken and wrote nothing: exactly one reservation.';
    }
  }

  Widgets.register(ID, {
    title: 'Isolation anomaly lab',
    source: 'Recorded from a real run: PostgreSQL 19.0, two JDBC sessions per schedule (PostgreSQL JDBC 42.7.15, Java 25)',
    model: { explainEvents, verdictWhy },
    mount(el, ctx) {
      const { h } = ctx;
      const data = ctx.data;
      if (!data || !Array.isArray(data.scenarios) || !data.scenarios.length) {
        el.append(h('p', { class: 'muted', text: 'The recorded PostgreSQL runs are missing from this build, so the lab cannot start.' }));
        return { destroy() {} };
      }
      const uid = U.uid('iso');
      const byId = new Map(data.scenarios.map((s) => [s.id, s]));
      const saved = ctx.load() || {};
      let scId = byId.has(saved.scenario) ? saved.scenario : 'lost-update';
      let level = ['rc', 'rr', 'ser'].includes(saved.level) ? saved.level : 'rc';
      let schedule = '';
      let stepper = null;

      const sc = () => byId.get(scId);
      const nA = () => sc().steps.A.length;
      const nB = () => sc().steps.B.length;
      const complete = () => schedule.length === nA() + nB();
      const count = (s) => [...schedule].filter((c) => c === s).length;
      const lane = (s) => h('span', { class: `w-iso-lane w-iso-${s.toLowerCase()}`, 'aria-hidden': 'true', text: s });

      const select = h('select', { id: `${uid}-sc` }, ORDER.filter((id) => byId.has(id)).map((id) => h('option', { value: id, text: SC[id].title, selected: id === scId })));
      const story = h('p', { class: 'w-iso-story' });
      const plan = h('div', { class: 'w-iso-plan' });
      const scheduleList = h('ol', { class: 'w-iso-schedule', 'aria-label': 'Your schedule, in order' });
      const scheduleStatus = h('p', { class: 'small muted w-iso-status', 'aria-live': 'polite' });
      const nextA = h('button', { type: 'button', class: 'btn btn-sm w-iso-next', 'data-s': 'A' });
      const nextB = h('button', { type: 'button', class: 'btn btn-sm w-iso-next', 'data-s': 'B' });
      const undo = h('button', { type: 'button', class: 'btn btn-sm btn-ghost', text: 'Undo' });
      const clear = h('button', { type: 'button', class: 'btn btn-sm btn-ghost', text: 'Clear' });
      const presets = h('div', { class: 'chip-row w-iso-presets', role: 'group', 'aria-label': 'Ready-made schedules' });
      const levelSeg = h('div', { class: 'seg w-iso-levels', role: 'group', 'aria-labelledby': `${uid}-lvl` }, ['rc', 'rr', 'ser'].map((k) => h('button', { type: 'button', 'data-v': k, 'aria-pressed': k === level ? 'true' : 'false', text: LEVEL_NAME[k] })));
      const predictBox = h('div', { class: 'w-iso-predict-rows' });
      const runBtn = h('button', { type: 'button', class: 'btn btn-primary' }, ctx.icon('play'), 'Run on PostgreSQL');
      const feedback = h('div', { class: 'w-iso-feedback', 'aria-live': 'polite' });
      const compare = h('div', { class: 'w-iso-compare' });
      const timeline = h('div', { class: 'w-iso-timeline', role: 'region', 'aria-label': 'Recorded events, up to the current step', tabindex: '0' });
      const finalBox = h('div', { class: 'w-iso-final', hidden: true });
      const reveal = h('section', { class: 'w-iso-reveal', hidden: true, 'aria-labelledby': `${uid}-rev` }, h('h4', { id: `${uid}-rev`, text: '4. Step through the recorded run' }));

      function save() {
        ctx.save({ scenario: scId, level });
      }
      function clearReveal() {
        feedback.replaceChildren();
        feedback.className = 'w-iso-feedback';
        compare.replaceChildren();
        reveal.hidden = true;
        if (stepper) {
          stepper.destroy();
          stepper.remove();
          stepper = null;
        }
      }
      function drawPlan() {
        const s = sc();
        story.innerHTML = ctx.inline(SC[scId].story);
        const legend = Object.entries(s.legend || {}).map(([k, v]) => h('p', { class: 'small muted w-iso-legend' }, h('code', { text: k }), ' stands for ', h('code', { text: v })));
        plan.replaceChildren(
          ...['A', 'B'].map((t) =>
            h('div', { class: `w-iso-tx w-iso-tx-${t.toLowerCase()}` }, h('h5', null, lane(t), ` ${s.labels[t]}`), h('ol', { class: 'w-iso-steps' }, s.steps[t].map((p, i) => h('li', null, h('span', { class: 'w-iso-stepno', text: `${t}${i + 1}` }), h('code', { text: p }))))),
          ),
          ...legend,
        );
        presets.replaceChildren(
          ...[
            ['A, then B', 'A'.repeat(nA()) + 'B'.repeat(nB())],
            ['B, then A', 'B'.repeat(nB()) + 'A'.repeat(nA())],
            ['Alternate, A first', alternate('A')],
            ['Alternate, B first', alternate('B')],
          ].map(([label, value]) => h('button', { type: 'button', class: 'chip', text: label, 'data-v': value, 'aria-pressed': schedule === value ? 'true' : 'false', on: { click: () => setSchedule(value) } })),
        );
      }
      function alternate(first) {
        let a = nA();
        let b = nB();
        let out = '';
        let turn = first;
        while (a + b > 0) {
          if (turn === 'A' && a > 0) {
            out += 'A';
            a--;
          } else if (turn === 'B' && b > 0) {
            out += 'B';
            b--;
          } else {
            out += turn === 'A' ? 'B' : 'A';
            turn === 'A' ? b-- : a--;
          }
          turn = turn === 'A' ? 'B' : 'A';
        }
        return out;
      }
      function setSchedule(v) {
        schedule = v;
        clearReveal();
        drawSchedule();
      }
      function drawSchedule() {
        const s = sc();
        let a = 0;
        let b = 0;
        scheduleList.replaceChildren(
          ...[...schedule].map((t) => {
            const n = t === 'A' ? ++a : ++b;
            return h('li', { class: `w-iso-slot w-iso-slot-${t.toLowerCase()}` }, lane(t), h('span', { class: 'w-iso-stepno', text: `${t}${n}` }), h('code', { text: s.steps[t][n - 1] }), h('span', { class: 'sr-only', text: ` (${s.labels[t]})` }));
          }),
        );
        if (!schedule.length) scheduleList.append(h('li', { class: 'w-iso-empty muted small', text: 'Nothing scheduled yet. Choose whose step runs first.' }));
        const ca = count('A');
        const cb = count('B');
        nextA.replaceChildren(lane('A'), ca < nA() ? `Run A${ca + 1} next` : 'A is fully scheduled');
        nextB.replaceChildren(lane('B'), cb < nB() ? `Run B${cb + 1} next` : 'B is fully scheduled');
        nextA.disabled = ca >= nA();
        nextB.disabled = cb >= nB();
        undo.disabled = !schedule.length;
        clear.disabled = !schedule.length;
        scheduleStatus.textContent = complete() ? `Schedule complete: ${schedule.length} steps. Choose a level and predict.` : `${schedule.length} of ${nA() + nB()} steps scheduled.`;
        for (const b2 of presets.querySelectorAll('button')) b2.setAttribute('aria-pressed', b2.dataset.v === schedule ? 'true' : 'false');
      }
      function drawPredict() {
        predictBox.replaceChildren(
          h('fieldset', { class: 'w-iso-fs', 'data-q': 'outcome' }, h('legend', { text: 'What happens with this schedule at this level?' }), h('div', { class: 'w-iso-choices' }, OUTCOMES.map(([v, label]) => h('label', { class: 'w-iso-choice' }, h('input', { type: 'radio', name: `${uid}-outcome`, value: v, on: { change: clearReveal } }), h('span', { text: label }))))),
          h('fieldset', { class: 'w-iso-fs', 'data-q': 'wait' }, h('legend', { text: 'Does any statement wait for the other transaction\'s lock?' }), h('div', { class: 'w-iso-choices' }, [['1', 'Yes, one waits'], ['0', 'No waiting']].map(([v, label]) => h('label', { class: 'w-iso-choice' }, h('input', { type: 'radio', name: `${uid}-wait`, value: v, on: { change: clearReveal } }), h('span', { text: label }))))),
        );
      }
      const answer = (q) => predictBox.querySelector(`input[name="${uid}-${q}"]:checked`)?.value ?? null;

      select.addEventListener('change', () => {
        scId = select.value;
        save();
        schedule = '';
        clearReveal();
        drawPlan();
        drawSchedule();
        drawPredict();
      });
      nextA.addEventListener('click', () => count('A') < nA() && setSchedule(schedule + 'A'));
      nextB.addEventListener('click', () => count('B') < nB() && setSchedule(schedule + 'B'));
      undo.addEventListener('click', () => setSchedule(schedule.slice(0, -1)));
      clear.addEventListener('click', () => setSchedule(''));
      for (const b of levelSeg.querySelectorAll('button')) {
        b.addEventListener('click', () => {
          level = b.dataset.v;
          for (const x of levelSeg.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
          save();
          clearReveal();
        });
      }

      function eventRow(s, ev, text) {
        const [who, n, k, sqlI, txtI] = ev;
        const sql = sqlI >= 0 ? text[sqlI] : '';
        const res = txtI != null && txtI >= 0 ? text[txtI] : '';
        const tag = n > 0 ? `${who}${n}` : who;
        let body;
        let kind = k;
        let status;
        if (k === 'ok') {
          body = h('code', { text: sql });
          status = res;
        } else if (k === 'wait') {
          body = h('code', { text: sql });
          status = `waits for ${who === 'A' ? 'B' : 'A'}'s lock (${res})`;
        } else if (k === 'err') {
          body = sql ? h('code', { text: sql }) : h('code', { text: 'commit' });
          status = `ERROR ${res}`;
        } else if (k === 'java') {
          body = h('span', { text: 'decided in Java' });
          status = res;
        } else if (k === 'commit') {
          body = h('code', { text: 'commit' });
          status = 'committed';
        } else if (k === 'rollback') {
          body = h('code', { text: 'rollback' });
          status = 'rolled back';
        } else if (k === 'queued') {
          body = h('span', { text: 'next step due' });
          status = 'postponed: the session is still waiting';
        } else if (k === 'skip') {
          body = h('span', { text: 'not run' });
          status = 'the transaction has already failed';
        } else {
          body = h('span', { text: 'retry the whole transaction' });
          status = 'new transaction, new snapshot';
          kind = 'retry';
        }
        const icon = { ok: 'check', wait: 'clock', err: 'close', java: 'arrow', commit: 'check', rollback: 'reset', queued: 'clock', skip: 'close', retry: 'reset' }[kind] || 'leaf';
        return h('li', { class: `w-iso-ev w-iso-ev-${who.toLowerCase()} k-${kind}`, hidden: true }, lane(who), h('div', { class: 'w-iso-ev-main' }, h('span', { class: 'w-iso-stepno', text: tag }), body, h('span', { class: 'w-iso-res' }, ctx.icon(icon), status)));
      }

      function buildReplay(run) {
        const s = sc();
        const text = s.text;
        const notes = explainEvents(scId, level, run, text, s.labels);
        const rows = run.e.map((ev) => eventRow(s, ev, text));
        const list = h('ol', { class: 'w-iso-evs' }, rows);
        timeline.replaceChildren(h('div', { class: 'w-iso-heads', 'aria-hidden': 'true' }, h('span', null, lane('A'), ` ${s.labels.A}`), h('span', null, lane('B'), ` ${s.labels.B}`)), h('p', { class: 'muted small w-iso-wait', text: 'The events appear as you step.' }), list);
        finalBox.replaceChildren(h('h5', { text: 'After both transactions (and any retry)' }), h('p', null, h('code', { text: run.f })), h('p', { class: 'small' }, h('strong', { text: 'Outcome: ' }), OUTCOME_LABEL[run.o] || run.o, run.w ? '; a statement waited for a lock' : '; no statement waited'), h('p', { class: 'small muted', html: ctx.inline(`Final query: \`${s.final}\``) }));
        const show = (i) => {
          rows.forEach((r, k) => {
            r.hidden = i < 0 || k > i;
            r.classList.toggle('on', k === i);
          });
          timeline.querySelector('.w-iso-wait').hidden = i >= 0;
          finalBox.hidden = i < run.e.length - 1;
          if (i >= 0 && rows[i]) {
            const r = rows[i];
            const top = r.offsetTop - timeline.offsetTop;
            if (top < timeline.scrollTop || top > timeline.scrollTop + timeline.clientHeight - 30) timeline.scrollTop = Math.max(0, top - timeline.clientHeight / 2);
          }
        };
        const steps = run.e.map((ev, i) => {
          const [who, n, k] = ev;
          const title = k === 'retry' ? `${s.labels[who]}: retry` : n > 0 ? `${who}${n} · ${s.labels[who]}` : s.labels[who];
          const last = i === run.e.length - 1 ? ` Final state: \`${run.f}\`.` : '';
          return { title, explain: notes[i] + last, run: () => show(i) };
        });
        stepper = ctx.stepper({ label: 'Replay of the recorded PostgreSQL run', intervalMs: 1600, onReset: () => show(-1), steps });
        reveal.replaceChildren(reveal.firstChild, h('p', { class: 'small muted', html: ctx.inline(`Schedule \`${[...schedule].map((t, i) => t + ([...schedule.slice(0, i + 1)].filter((c) => c === t).length)).join(' ')}\` at ${LEVEL_NAME[level]}, as PostgreSQL ${data.meta?.postgresql || ''} ran it. Play, Step or the right arrow key moves on; R resets.`) }), stepper, timeline, finalBox);
        show(-1);
      }

      function drawCompare() {
        const lv = sc().runs[schedule];
        const head = h('tr', null, ['Level', 'Outcome', 'Waited', 'Final state'].map((t) => h('th', { scope: 'col', text: t })));
        const body = ['rc', 'rr', 'ser'].map((k) =>
          h(
            'tr',
            { class: k === level ? 'is-current' : '' },
            h('th', { scope: 'row', text: LEVEL_NAME[k] + (k === level ? ' (yours)' : '') }),
            h('td', { 'data-label': 'Outcome', text: OUTCOME_LABEL[lv[k].o] }),
            h('td', { 'data-label': 'Waited', text: lv[k].w ? 'yes' : 'no' }),
            h('td', { 'data-label': 'Final state' }, h('code', { text: lv[k].f })),
          ),
        );
        const table = h('table', { class: 'w-iso-table' }, h('thead', null, head), h('tbody', null, body));
        compare.replaceChildren(h('h5', { text: 'The same schedule at each level' }), h('div', { class: 'w-iso-table-wrap', tabindex: '0', role: 'region', 'aria-label': 'The same schedule at each isolation level' }, table));
      }

      function run() {
        if (!complete()) {
          feedback.className = 'w-iso-feedback warn';
          feedback.replaceChildren(h('p', { text: `Schedule every step first: ${schedule.length} of ${nA() + nB()} are scheduled.` }));
          ctx.announce('Schedule every step first.');
          return;
        }
        const o = answer('outcome');
        const w = answer('wait');
        if (o === null || w === null) {
          feedback.className = 'w-iso-feedback warn';
          feedback.replaceChildren(h('p', { text: 'Answer both questions first: commit to a prediction before you see the run.' }));
          ctx.announce('Answer both questions first.');
          return;
        }
        const r = sc().runs[schedule][level];
        const okO = o === r.o;
        const okW = (w === '1') === !!r.w;
        const waitedAt = r.e.find((x) => x[2] === 'wait');
        const items = [
          { ok: okO, html: ctx.inline(`Outcome: ${okO ? 'right' : 'not quite'}. PostgreSQL gave **${OUTCOME_LABEL[r.o]}**.`) },
          { ok: okW, html: ctx.inline(`Waiting: ${okW ? 'right' : 'not quite'}. ${waitedAt ? `${sc().labels[waitedAt[0]]} waited at step ${waitedAt[0]}${waitedAt[1]} for the other transaction's lock.` : 'No statement waited: readers never wait for writers, and no two writers touched the same row at the same time.'}`) },
        ];
        const all = okO && okW;
        feedback.className = `w-iso-feedback ${all ? 'ok' : 'bad'}`;
        feedback.replaceChildren(...items.map((x) => h('p', { class: ['w-iso-verdict', x.ok ? 'ok' : 'bad'] }, ctx.icon(x.ok ? 'check' : 'close'), h('span', { html: x.html }))), h('p', { html: ctx.inline(verdictWhy(scId, level, r, sc().text)) }));
        ctx.announce(all ? 'Both predictions right.' : `${items.filter((x) => x.ok).length} of 2 predictions right.`);
        drawCompare();
        if (stepper) {
          stepper.destroy();
          stepper.remove();
        }
        buildReplay(r);
        reveal.hidden = false;
      }
      runBtn.addEventListener('click', run);

      el.append(
        h('p', { class: 'w-iso-intro', html: ctx.inline('Two transactions, A and B, on the Rasoi Rush database. Build a schedule by choosing whose step runs next, pick an isolation level, predict what happens, then replay what PostgreSQL did with exactly that schedule. Every schedule of every scenario was recorded at all three levels.') }),
        h('section', { class: 'w-iso-setup', 'aria-labelledby': `${uid}-s1` }, h('h4', { id: `${uid}-s1`, text: '1. Pick a scenario' }), h('div', { class: 'field' }, h('label', { for: `${uid}-sc`, text: 'Scenario' }), select), story, plan),
        h('section', { class: 'w-iso-build', 'aria-labelledby': `${uid}-s2` }, h('h4', { id: `${uid}-s2`, text: '2. Schedule the steps and choose a level' }), h('div', { class: 'btn-row w-iso-builder' }, nextA, nextB, undo, clear), presets, scheduleList, scheduleStatus, h('p', { class: 'w-iso-label', id: `${uid}-lvl`, text: 'Isolation level' }), levelSeg),
        h('section', { class: 'w-iso-predict', 'aria-labelledby': `${uid}-s3` }, h('h4', { id: `${uid}-s3`, text: '3. Predict' }), predictBox, h('div', { class: 'btn-row' }, runBtn), feedback, compare),
        reveal,
        h('p', { class: 'small muted w-iso-meta', text: `Recorded ${data.meta?.recordedAt || ''} · PostgreSQL ${data.meta?.postgresql || '?'} · ${data.meta?.jdbc || ''} · ${data.meta?.runs || '?'} runs · research/recorders/isolation-lab` }),
      );
      drawPlan();
      drawSchedule();
      drawPredict();
      return {
        destroy() {
          if (stepper) stepper.destroy();
        },
      };
    },
  });
}
