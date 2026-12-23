/* Test fixture (not course content): a small module 1 so the browser tests have stable lessons,
   cards, quick questions, a quiz and a lab. Loaded only by tests/browser/build-fixture.mjs. */
const q = (id, stem, lesson, right, wrong) => ({ id, type: 'single', stem, difficulty: 1, lesson,
  options: [{ text: right, correct: true, why: 'Fixture: this is the right option.' }, { text: wrong, correct: false, why: 'Fixture: this option is wrong.' }, { text: 'Neither', correct: false, why: 'Fixture: wrong too.' }] });
const lesson = (n, title, minutes, simple) => ({
  id: 'm01-l' + n, num: '1.' + n, title, minutes, label: 'Core', prereqs: n > 1 ? ['m01-l' + (n - 1)] : [], exam: ['1.1'],
  simple, analogy: { text: 'Fixture analogy.', limit: 'Fixture limit.' }, how: 'Fixture explanation of ' + title + '.',
  examples: [], tryIt: [{ type: 'open', prompt: 'Fixture task.', checklist: ['One'], model: 'Fixture model.' }],
  mistakes: [{ mistake: 'Fixture mistake one.', fix: 'Fix one.' }, { mistake: 'Fixture mistake two.', fix: 'Fix two.' }],
  production: 'Fixture production notes.', deeper: 'Fixture deeper notes.',
  interview: { answer: 'Fixture interview answer.', followups: [{ q: 'Follow-up one?', a: 'Answer one.' }, { q: 'Follow-up two?', a: 'Answer two.' }] },
  recall: { line: 'Fixture recall for ' + title + '.', cards: [{ front: title + ': front one', back: 'Back one' }, { front: title + ': front two', back: 'Back two' }] },
  quick: [q('m01-l' + n + '-q1', 'Quick one about ' + title + '?', 'm01-l' + n, 'Yes', 'No'), q('m01-l' + n + '-q2', 'Quick two about ' + title + '?', 'm01-l' + n, 'Yes', 'No'),
    q('m01-l' + n + '-q3', 'Quick three about ' + title + '?', 'm01-l' + n, 'Yes', 'No')],
  refs: [{ title: 'AWS documentation', url: 'https://docs.aws.amazon.com/' }]
});
COURSE.addModule({
  id: 'm01', num: 1, phase: 1, title: 'Cloud foundations and a safe account', sessions: 4,
  intro: 'Fixture module introduction: why a safe account matters, with {{term:Region}} as a glossary link.',
  objectives: ['Explain the fixture topic', 'Create the fixture account', 'Set the fixture budget', 'Describe the fixture Regions'],
  lessons: [
    lesson(1, 'What the cloud changes for a Java developer', 60, 'Renting computers by the second instead of buying them.'),
    lesson(2, 'Regions, Availability Zones and edge locations', 60, 'Where AWS keeps its data centres and why that matters.'),
    lesson(3, 'A safe account: root user, MFA and budgets', 60, 'Lock the master key away and get an alert before spending.')
  ],
  lab: { id: 'm01-lab', title: 'Set up a safe account', minutes: 60, project: 'P1', milestone: 'M1 account', billing: { hourly: false },
    goal: 'Fixture goal.', done: 'Fixture done criteria.', ran: 'Fixture: not run.', setup: 'Fixture setup.',
    steps: [{ title: 'Step one', md: 'Do one.' }, { title: 'Step two', md: 'Do two.' }, { title: 'Step three', md: 'Do three.' }],
    verify: { md: 'Run verify.', code: { lang: 'bash', code: 'bash verify.sh', illustrative: 'fixture' } },
    failures: [{ symptom: 'A', cause: 'B', fix: 'C' }], cleanup: { code: { lang: 'bash', code: 'bash cleanup.sh', illustrative: 'fixture' } },
    cost: { items: [], sessionHours: 1 }, reflection: 'Fixture reflection?', folder: 'labs/m01-account' },
  quiz: [q('m01-q01', 'Fixture quiz question one?', 'm01-l1', 'Right', 'Wrong'), q('m01-q02', 'Fixture quiz question two?', 'm01-l2', 'Right', 'Wrong'),
    q('m01-q03', 'Fixture quiz question three?', 'm01-l3', 'Right', 'Wrong'), q('m01-q04', 'Fixture quiz question four?', 'm01-l3', 'Right', 'Wrong')],
  summary: 'Fixture summary.', cheatsheet: { title: 'Account setup checklist', blocks: 'Fixture cheat sheet.' },
  references: [{ title: 'AWS Well-Architected Framework', url: 'https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html' }]
});
