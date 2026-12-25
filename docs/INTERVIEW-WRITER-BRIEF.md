# Brief for interview-bank writers

You write part of the interview preparation (A10): questions with model answers, drills, designs,
coding tasks, mock formats or the certification page. Read `docs/AGENT-BRIEF.md` first.

## Read before writing

1. `research/COURSE-PROMPT.md` A4 (target roles and what postings and interviewers check), **A10**
   (categories and counts, the 36 must-include questions, drills, designs, coding tasks, mock
   formats, rubric, certification), A11 (scenario), B8 (content quality: original writing, real
   interview material, explain why each answer works).
2. `docs/AUTHORING.md` §4.6–§4.7 (file formats; ids `iq-<category>-NN`; `must: N` only on the
   36 must-include questions, numbered as in A10), §5 (tokens: no literal model IDs, prices or
   limits — use `{{model:…}}`, `{{fact:…}}`, `{{price:…}}`), §9–§10 (style, scenario).
3. `research/notes/interview-frequency.md` (assign `frequency` from it; put the reason in
   `evidence`), `research/notes/r3-jobs-and-interviews.md` (what loops look like in 2026).
4. The lessons of the modules your questions cover (`src/content/mNN/*.yaml`): answers must agree
   with the course, link the concepts it teaches (`modules: [...]`), and use the Pravah Mitra
   scenario where it makes an answer concrete. Do not copy lesson text; write interview-grade
   spoken answers.

## What good looks like

- A model answer is what a strong candidate would actually say: structured, specific (mechanism,
  numbers, trade-off, failure mode), 120–300 words (designs longer), first person where natural.
- `why` explains what the interviewer is testing and which part of the answer earns the credit.
- Exactly two follow-ups, each with a short answer, of the kind interviewers really ask next.
- `type` and `difficulty` are honest; mix concept, debugging, design, coding and behavioural.
- Every must-include question appears exactly once across the bank, with `must: N`.
- No placeholders, British/Indian spelling, no copied text from question sites (link instead).

## Validate before you finish

```bash
cd /projects/sandbox/Action-Plan
/root/.cache/venvs/course/bin/python tools/validate.py --quiet     # no errors from your files
```

Coding tasks (`designs.yaml` → `coding`) must pass when `solution` and `tests` run together:
write them to a scratch folder and run them with `/root/.cache/venvs/course/bin/python`.

## Final report (≤ 250 words)

Files, counts per category and type, which must-include numbers you covered, validator result,
anything you could not do.
