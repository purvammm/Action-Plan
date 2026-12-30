# Changes proposed outside this lab

Lab 15b tells the learner to enter both rounds' scores in the app's mock mode, so that the Progress screen's weakest
areas update. Reading `src/app/33-cards.js` and `src/app/36-interview.js` on 30 December 2026 showed two gaps that
make this work less well than it should. The lab works around both (its scorecard says which round to enter last),
so neither blocks the lab. Change 3 is optional.

## 1. `src/app/33-cards.js`: a weak "Retrieval and agent depth" links to no lesson

The shared rubric's id for that dimension is `depth` (`src/content/interview/mocks.yaml`), and `RUBRIC_LINKS` has no
key that `depth` contains, so `weakest()` sends it to `#/interview/mock` instead of a module. The list also shows the
id ("Mock interview: depth") rather than the label.

Replace the `RUBRIC_LINKS` line with:

```js
  const RUBRIC_LINKS = { framing: 'm15', architecture: 'm15', depth: 'm06', retrieval: 'm06', agents: 'm09', evaluation: 'm10', evals: 'm10', safety: 'm11', cost: 'm12', latency: 'm12', operations: 'm13', communication: 'm15' };
  const rubricLabel = (id) => { const d = (((D.interview || {}).rubric || {}).dimensions || []).find((x) => x.id === id); return d ? String(d.label || d.label_html || id).replace(/<[^>]+>/g, '') : id; };
```

and, in the push inside `weakest()`, `label: \`Mock interview: ${dim}\`` with
`label: \`Mock interview: ${rubricLabel(dim)}\``.

## 2. `src/app/33-cards.js`: only the most recent mock counts

`weakest()` reads `(s.mocks || []).slice(-1)[0]`, so of the two rounds a learner enters after lab 15b, only the
second reaches the Progress screen. Reading the most recent mock of each format saved within a day of the latest one
keeps both rounds of a loop, and keeps the lower score when a dimension is weak in both. Replace the
`const lastMock = ...` line and the `if (lastMock && lastMock.scores) for ...` block with:

```js
    const mocks = (s.mocks || []).filter((m) => m && m.scores);
    const newest = mocks.length ? Date.parse(mocks[mocks.length - 1].at) || 0 : 0;
    const latestByFormat = {};
    for (const m of mocks) if (newest - (Date.parse(m.at) || 0) <= 864e5) latestByFormat[m.format] = m;
    const weakDims = {};
    for (const m of Object.values(latestByFormat)) for (const [dim, v] of Object.entries(m.scores)) {
      if (v <= 2 && (!weakDims[dim] || v < weakDims[dim].v)) weakDims[dim] = { v, title: m.title || m.format };
    }
    for (const [dim, w] of Object.entries(weakDims)) {
      const key = Object.keys(RUBRIC_LINKS).find((k) => dim.toLowerCase().includes(k));
      const m = key && GA.idx.module[RUBRIC_LINKS[key]];
      out.push({ label: `Mock interview: ${rubricLabel(dim)}`, route: m ? `#/learn/${m.id}` : '#/interview/mock', reason: `scored ${w.v}/4 in your ${w.title} mock`, score: 3 - w.v + 2 });
    }
```

With this change the lab's advice on the order of entry becomes unnecessary but stays harmless.

## 3. `src/content/interview/mocks.yaml` (optional): the lab's 25-minute formats

The lab enters its rounds under the existing "Project deep-dive" (30 minutes) and "Practical coding" (45 minutes)
formats, whose section timers do not match the lab's. If the app should time the lab's sections, append these two
formats to `formats:`. Their minutes add up to 25 each, and every pool id exists in the bank.

```yaml
  - id: lab15b-deep-dive
    title: Capstone deep dive (lab 15b)
    minutes: 25
    structure:
      - {label: Two-minute pitch, minutes: 2}
      - {label: One request on the board, minutes: 3}
      - {label: Retrieval ladder, minutes: 7}
      - {label: Agent ladder, minutes: 7}
      - {label: Two follow-ups, minutes: 3}
      - {label: Wrap-up, minutes: 3}
    instructions: |
      The 25-minute deep dive of [lab 15b](#/practice/lab/m15-lab2) on your capstone. The interviewer runs it from
      `deep-dive/INTERVIEWER.md` in the lab folder; practising alone, read the questions from `deep-dive/CARDS.md`
      and record yourself. Afterwards, score the eight dimensions with the pack's table; the lab's `score.py` turns
      both rounds into one scorecard.
    pool: [iq-rag-29, iq-agents-26, iq-evals-16, iq-safety-17, iq-serving-15, iq-behavioural-10]
  - id: lab15b-coding
    title: Citation-verifier coding round (lab 15b)
    minutes: 25
    structure:
      - {label: Contract and two examples, minutes: 3}
      - {label: Plan aloud, minutes: 2}
      - {label: Write the core, minutes: 12}
      - {label: Tests and edge cases, minutes: 4}
      - {label: Extension or fixes, minutes: 2}
      - {label: "Run the tests, then trade-offs", minutes: 2}
    instructions: |
      The 25-minute coding round of [lab 15b](#/practice/lab/m15-lab2): write the citation verifier in the lab's
      `starter/citecheck.py` from its contract, with your own tests, and run `./verify.sh --round` at minute 23.
      Score the eight dimensions with the table in the lab's `coding/INTERVIEWER.md`.
    pool: []
```

If these formats are added, the lab must follow in the same commit: in `labs/m15-mock-loop/score.py`, change
`ROUNDS` to the new ids and titles (`lab15b-deep-dive`, "Capstone deep dive (lab 15b)"; `lab15b-coding`,
"Citation-verifier coding round (lab 15b)"), regenerate `examples/illustrative-scorecard.md` and `.json` with
`uv run python score.py scores/sample.toml --out out/sample` and copy both files over, update `expected-output.txt`,
and change the format names in step 7 of `src/content/m15/lab2.yaml`. `tests/test_consistency.py` fails until the
ids in `score.py` and `mocks.yaml` agree.
