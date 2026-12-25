// Lesson 13.4 · Telling the story
export default {
  id: 'l13-4',
  num: '13.4',
  title: 'Telling the story',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l13-2', 'l13-3'],
  simple:
    'Interviewers remember a candidate by a story, not by a list of technologies. This lesson turns your capstone into three things you can say and show: a 10-minute architecture pitch, five short stories in the STAR shape (situation, task, action, result), and resume bullets with numbers you measured. Each one is honest about what you built and backed by evidence.',
  analogy: {
    text:
      'A good guide at Shaniwar Wada in Pune does not recite every date. At the gate she shows you the layout of the fort, then tells you why its builders made three choices, then one dramatic story of what went wrong there, and finally the few facts people remember. She can answer any question because she knows far more than she says. Your pitch has the same parts: the architecture, three decisions, one failure, and the numbers.',
    limit:
      'A guide gives the same tour every day without interruptions; an interviewer cuts in at any minute, so every part of your pitch must stand on its own and lead naturally into questions.',
  },
  how: `#### The 10-minute architecture pitch

The pitch answers "walk me through something you built". It is the opening of the back-end deep-dive mock in the [final checkpoint](#/learn/m13/closing), and interviewers use it to choose what to drill.

| Part | Time | What you say | What you show |
|---|---|---|---|
| Context and goal | 1:00 | the business problem, the promise, the hard parts, what you measured | one sentence on Rasoi Rush |
| Architecture | 2:00 | the containers and the path of one order | the container diagram below |
| Three decisions | 3:00 | for each: options, criteria, choice, cost, trigger | three ADR titles |
| A failure and the fix | 2:00 | your best incident story, compressed | one graph or dump excerpt |
| Results | 1:30 | four or five numbers, each with its rate and machine | a results table |
| What next | 0:30 | honest limits and the next step | nothing |

Script about 8 minutes of speech and leave the rest for pointing at the diagram, pauses and the first question; the model script in the worked example is 1,123 words, 8:01 at 140 words a minute. Rehearse with a timer until you can stop cleanly at the end of any part, because the interviewer will interrupt.

Draw the architecture as a *C4 container diagram*: the C4 model's second level, which shows each separately running thing (an application, a database, a broker) and the people and external systems around it. It is the right level for ten minutes: components inside a service are too detailed, a single box for the whole platform too vague.

{{diagram:l13-4-c4}}

Pick decisions an interviewer will want to drill, and present each in the five-part shape from lesson 13.3: the options, the criteria, the choice, the cost you accept, and what would change your mind. Write each one down as an *architecture decision record* (ADR): a short file with a title, the context (the forces in tension), the decision, its status and its consequences, good and bad. The ADRs in your capstone repository are the written version of this part of the pitch.

#### Five STAR stories mapped to the projects

Behavioural and project questions ("tell me about a time ...") are scored on the same story shape. **Situation**: one or two sentences of context. **Task**: what *you* were responsible for. **Action**: what you did, in order, in the first person; the longest part. **Result**: what changed, with numbers. For a story about a problem, add **Afterwards**: what you changed so it cannot happen again.

| Story | Project | Questions it answers | Numbers to say |
|---|---|---|---|
| The Diwali oversell | P2 | ownership; testing a concurrency fix | 200 reservations, 10 runs, 0 oversells |
| The leaked order list | P2 | a mistake you made; what you learnt | 15 security tests, BOLA on every ID endpoint |
| The cache stampede | P1 | technical depth; measuring before fixing | 100 database loads to 1 |
| The double charge | P3 | ownership across services | 27 PaySetu calls to 3, ₹120 charged for ₹60 |
| p99 doubled after a release | P4 | a production problem you diagnosed | p99 85 ms to 163 ms, 42 ms hold time |

The capstone cannot supply every theme. Disagreement, influence and mentoring need other people, so add two stories from your work at TCS: one disagreement you resolved with evidence, and one time you changed how others worked. A training role is a strong source for the second. Keep each story between one and two minutes aloud, and practise it until you can start from any of its four parts when an interviewer asks a follow-up.

#### "A production problem you diagnosed"

This is the most important story: it shows method, evidence and ownership in one answer. Tell it in this order: the symptom and its impact; your first action, usually to mitigate; how you narrowed it down, as evidence rather than hunches; the cause in one sentence; the fix; and what you changed afterwards, such as an alert, a test or a review rule. Interviewers listen for "I", for numbers, and above all for the "afterwards", because that is what a blameless post-incident review produces.

Be honest about where it happened. If your best example comes from work, use it, with confidential details removed. If it comes from the capstone, say "in my capstone, under a load test I designed". A reproduced, measured problem told honestly is a strong answer. An invented production outage collapses at the second follow-up ("who was on call with you?", "how did customers notice?").

#### Resume bullets with real numbers

A bullet is a result, not a duty: a past-tense verb, what you changed, how, a number with its conditions, and evidence you can show.

| Weak | Strong |
|---|---|
| Worked on caching for the catalogue service. | Reduced cold-cache database loads for the hottest product from 100 to 1 per 100 concurrent requests with a per-key Valkey lock. |
| Responsible for the payment integration. | Eliminated duplicate UPI charges in chaos tests over 1,000 orders with end-to-end idempotency keys, one retry layer and an outbox. |
| Improved performance significantly. | Cut the order-history page from 14 SQL statements to 1 with a fetch join, guarded by a query-count test. |

Every number must trace to evidence in your repository: a k6 summary, a chaos-script report, a start-up table, a dashboard exported as JSON. The lab *[Capstone integration](#/learn/m13/lab/lab-m13-capstone)*, which follows this lesson, produces that evidence along with the README and ADRs. European employers often add a take-home task or pair programming and read your tests closely, so link the repository from the resume.

#### Questions to ask

Ask about the work, not what the careers page already says. To an engineer: "What does on-call look like here, and what changed after the last incident?", "How do you test a change to a service that other teams call?", "What would you change about your architecture if you could?". To a manager: "What would make someone successful here in the first 90 days?", "How do you decide what the team builds next quarter?", "How do engineers get feedback and grow?". Keep questions about salary, notice period and relocation for the recruiter.`,
  diagrams: [
    {
      id: 'l13-4-c4',
      type: 'flow',
      title: 'Rasoi Rush capstone: C4 container diagram',
      desc:
        'Containers of the capstone. The customer app logs in at Keycloak with authorisation code and PKCE, then calls the gateway with the token. The gateway, like every service, validates tokens against Keycloak\'s published keys. It routes product requests to the catalogue service, which caches in Valkey, and checkout to the order service. The order service calls the inventory service to reserve stock and the payment service to collect payment; the payment service calls PaySetu, the external UPI sandbox. The order service publishes OrderPlaced events to Kafka through its outbox, and the notification service consumes them. Each service has its own PostgreSQL database. The gateway, the five services, Valkey, PostgreSQL and Kafka form the Rasoi Rush platform; the app, Keycloak and PaySetu sit outside it.',
      cols: 5,
      rows: 3,
      cellH: 104,
      nodes: [
        { id: 'app', label: 'Customer app', sub: 'Android, web', kind: 'actor', at: [0, 0] },
        { id: 'gw', label: 'gateway', sub: 'Spring Cloud Gateway', kind: 'gateway', at: [1, 0] },
        { id: 'cat', label: 'catalogue', sub: 'products, prices', kind: 'service', at: [2, 0] },
        { id: 'vk', label: 'Valkey', sub: 'cache, rate limits', kind: 'store', at: [3, 0] },
        { id: 'kc', label: 'Keycloak', sub: 'tokens (OIDC)', kind: 'external', at: [0, 1] },
        { id: 'inv', label: 'inventory', sub: 'reserves stock', kind: 'service', at: [1, 1] },
        { id: 'ord', label: 'order', sub: 'saga, outbox', kind: 'service', at: [2, 1] },
        { id: 'pay', label: 'payment', sub: 'UPI collect', kind: 'service', at: [3, 1] },
        { id: 'psu', label: 'PaySetu', sub: 'UPI sandbox', kind: 'external', at: [4, 1] },
        { id: 'pg', label: 'PostgreSQL', sub: 'a database per service', kind: 'store', at: [1, 2] },
        { id: 'kafka', label: 'Kafka', sub: 'order-events', kind: 'topic', at: [2, 2] },
        { id: 'notif', label: 'notification', sub: 'SMS, push', kind: 'service', at: [3, 2] },
      ],
      edges: [
        { from: 'app', to: 'gw', style: 'call' },
        { from: 'app', to: 'kc', label: 'log in', style: 'call' },
        { from: 'gw', to: 'cat', style: 'call' },
        { from: 'cat', to: 'vk', style: 'call' },
        { from: 'gw', to: 'ord', style: 'call', fromSide: 'bottom', toSide: 'top' },
        { from: 'ord', to: 'inv', style: 'call' },
        { from: 'ord', to: 'pay', style: 'call' },
        { from: 'pay', to: 'psu', style: 'call' },
        { from: 'inv', to: 'pg', style: 'call' },
        { from: 'ord', to: 'kafka', label: 'OrderPlaced', style: 'event' },
        { from: 'kafka', to: 'notif', style: 'event' },
      ],
      groups: [{ label: 'Rasoi Rush platform', from: [1, 0], to: [3, 2] }],
    },
  ],
  example: {
    intro:
      'A small checker you can run on your own drafts, shown on the model material for this lesson: a 10-minute pitch script, five STAR stories and seven resume bullets, plus first drafts that fail. `StoryCheck` times each pitch section at 140 words a minute against its budget, checks that every story has all four STAR parts, a number in its result and more "I" than "we" in its action (and an "Afterwards" for the production-problem story), and checks that every bullet starts with a result verb, contains a number and links to evidence. It is plain Java 25, run from source. The numbers inside the model material come from this course\'s recorded runs; yours come from your capstone.',
    tabs: [{ label: 'Pitch, stories and bullets', example: 'm13/l13-4/story-check' }],
    after:
      'The model pitch fits every budget and totals 1,123 words, 8:01 of speech, which leaves 1:59 for the diagram, pauses and the first question. "Three decisions" is the longest part at 2:15, because that is where the interviewer\'s follow-ups come from. Each story takes between 1:03 and 1:22 to tell, and none says "we". The drafts show the three commonest failures: a story without a task, without a number and told as "we" (4 times, "I" none), and bullets that describe duties ("worked", "responsible") or promise "significant" improvement without a number. Run the checker on your own files the evening before a mock: `java StoryCheck.java pitch.md stories.md bullets.md`.',
  },
  tryIt: [
    {
      id: 'l13-4-t1',
      type: 'match',
      prompt: 'Match each part of the Diwali oversell story to the sentence that belongs there.',
      pairs: [
        { left: 'Situation', right: 'Two hundred customers try to buy the last fifty packs of toned milk at Baner at the same moment.' },
        { left: 'Task', right: 'I owned the reservation code and had to guarantee that stock never goes below zero.' },
        { left: 'Action', right: 'I wrote a 200-thread test first, then replaced the read-modify-write with one conditional update.' },
        { left: 'Result', right: 'Ten runs gave zero oversells and exactly fifty successes each time.' },
        { left: 'Afterwards', right: 'I keep a negative-control version of every concurrency fix in the test suite.' },
      ],
      why: 'The situation sets the scene, the task makes your responsibility clear, the action is what you did in order, the result carries the numbers, and "afterwards" shows the habit you changed. Mixing them up (a result inside the situation, a team action told as yours) is what makes stories hard to follow and score.',
    },
    {
      id: 'l13-4-t2',
      type: 'design',
      prompt: 'You have room for one more bullet under the capstone on your resume. Which one do you add?',
      options: [
        { text: 'Implemented Kafka, Redis, Keycloak, Docker, Prometheus and Grafana in a microservices project.', correct: false, why: 'A list of tools says what you touched, not what you achieved. Put tools in the skills section; bullets carry results.' },
        { text: 'Diagnosed a release that doubled checkout p99 from 85 ms to 163 ms using pool metrics and thread dumps, then added an alert and a CI load test.', correct: true, why: 'Right. A result verb, the problem, the method, numbers with a direction, and the prevention: it also invites the interviewer to ask for the full story you have prepared.' },
        { text: 'Responsible for performance and reliability of the order service.', correct: false, why: 'It describes a duty, has no number and no evidence; anyone can write it.' },
        { text: 'Improved system performance by 90% through various optimisations.', correct: false, why: 'A percentage without a baseline, a metric or conditions invites doubt, and "various optimisations" gives the interviewer nothing to ask about.' },
      ],
    },
    {
      id: 'l13-4-t3',
      type: 'self',
      prompt:
        'Write and record your answer to "Tell me about a production problem you diagnosed and what you changed afterwards" in under two minutes. Use a problem from work if you have one, or story 5 told in your own words. Tick the checklist, then compare with the model answer.',
      checklist: [
        'Says where it happened honestly: at work (without confidential details) or in your capstone under a test you designed.',
        'Gives the symptom and its impact with a number.',
        'Mitigates first and says so.',
        'Narrows the cause with evidence, naming the metric, dump or trace that showed it.',
        'States the cause in one sentence and the fix in one more.',
        'Ends with what you changed afterwards and what you learnt, in the first person.',
      ],
      model:
        '"In my capstone, under a load test I designed, a release of the order service doubled checkout p99, from 85 to 163 milliseconds at 230 checkouts a second, with no errors. I rolled back first, then ran both releases side by side under the same load. HikariCP\'s metrics showed that the time a request held a connection had gone from under a millisecond to 42, and the wait for one to 35. A thread dump taken while PaySetu was slow had ten threads holding connections inside the PaySetu client and twenty waiting for one. The cause was one annotation: I had wrapped the whole checkout in `@Transactional`, so a network call ran inside a database transaction. I moved the call out and kept the order safe with a pending status and an idempotency key. Afterwards I added an alert on connection wait time, a review rule against remote calls inside transactions, and a load test in CI that fails if p99 doubles. What I took away is to put the release-split dashboard in place before a release, not after."',
    },
  ],
  mistakes: [
    {
      mistake: 'Telling the project as a diary: "first I set up Maven, then I added Spring Data ...".',
      fix: 'Lead with the problem and the architecture, then spend the most time on decisions and a failure. The order of work is not interesting; the reasons are.',
    },
    {
      mistake: 'Saying "we" for everything, even in a solo project.',
      fix: 'Say "I" for what you did and name others for what they did. Interviewers score your actions; "we" leaves them guessing.',
    },
    {
      mistake: 'Results without numbers, or numbers without conditions.',
      fix: 'Give the number, the rate, the machine and how you measured it: "p99 85 ms at 230 checkouts a second on an eight-core machine, from a k6 run".',
    },
    {
      mistake: 'Presenting a capstone exercise as a production outage at an employer.',
      fix: 'Say "in my capstone, under a load test I designed". Honest, measured project work is respected; an invented incident fails the follow-ups and the reference check.',
    },
    {
      mistake: 'A resume that lists technologies instead of outcomes.',
      fix: 'Keep tools in a skills section and write bullets as results: verb, what, how, number, evidence. Link the repository so the numbers can be checked.',
    },
    {
      mistake: 'Running past ten minutes, or having no plan for being interrupted.',
      fix: 'Script about eight minutes, rehearse with a timer, and practise stopping at the end of any part and continuing from a question.',
    },
  ],
  production:
    'In a real hiring loop the pitch, the stories and the resume are read by different people at different speeds. A recruiter spends seconds on the resume and looks for a role match and numbers; an engineer spends minutes in your repository and looks at the README, the tests and the ADRs; the panel spends an hour on the pitch and the stories and compares notes against a rubric. So the same evidence has to work in all three forms. Keep an evidence folder in the capstone repository: k6 summaries with the rate and machine, chaos-script reports, the start-up table, Grafana dashboards exported as JSON, and an incident write-up in post-incident-review form. The README carries the written pitch: overview, C4 container diagram, run steps, ADRs, test strategy, performance and chaos results, and an honest limitations section. For stories from your current job, protect your employer: no client names, internal numbers or code, and nothing you would not say in front of them. Finally, keep the material alive. After each interview, note which follow-ups surprised you and add them to your drill list from lessons 13.2 and 13.3.',
  deeper:
    'Prepare the pitch at three lengths: a 90-second version for "tell me about yourself and your recent work", the 10-minute version, and the 60-minute back-end deep dive used in the final checkpoint, where the interviewer walks through the capstone, drills three decisions and asks for one failure story. The deep dive is the 10-minute pitch with every part opened up, so build it by preparing three follow-ups for each part rather than a longer script. For decisions, follow Michael Nygard\'s ADR format: title, status, context, decision and consequences, listing the negative consequences as well as the positive ones; an ADR that records only benefits reads like a sales pitch. For the production-problem story, Google\'s SRE book describes what a good post-incident review contains (impact, timeline, root causes, follow-up actions with owners), and those headings map directly onto Situation, Action, Result and Afterwards. For behavioural rounds, prepare one story for each common theme (ownership, conflict, failure, learning, influence) and reuse stories across questions rather than inventing new ones under pressure.',
  interview: {
    answer:
      'In my capstone, under a load test I designed, a release of the order service doubled checkout p99, from 85 to 163 milliseconds at 230 checkouts a second. I rolled back first, then compared both releases. HikariCP\'s metrics showed the time a request held a connection had jumped from under a millisecond to 42, and a thread dump showed ten threads holding connections inside the PaySetu client and twenty waiting. The diff explained it: I had wrapped the whole checkout in `@Transactional`, so a network call ran inside a database transaction. I moved the call out and used a pending status and an idempotency key instead. Afterwards I added an alert on connection wait time, a review rule against remote calls in transactions, and a CI load test.',
    followUps: [
      {
        q: 'Was that a real production incident?',
        a: 'No, and I say so up front: it happened in my capstone, under a load test I designed. The measurements, thread dumps and fix are real and reproducible from a script in the repository, and it is the same method I would use on a live service.',
      },
      {
        q: 'What would you do differently next time?',
        a: 'Put the latency-by-release panel and the acquire-time alert in place before the release, and add "no remote calls inside a transaction" to the pull-request template, so the mistake is caught in review instead of under load.',
      },
    ],
  },
  recall: {
    line: 'Pitch in six timed parts (about 8 minutes of speech); five STAR stories plus "afterwards", told with "I" and numbers; bullets are verb, what, how, number, evidence; say honestly that the capstone is a project.',
    cards: [
      { front: 'What are the six parts of the 10-minute pitch, with their times?', back: 'Context 1:00, architecture 2:00, three decisions 3:00, a failure and the fix 2:00, results 1:30, what next 0:30. Script about 8 minutes of speech and leave the rest for the diagram and questions.' },
      { front: 'What does "a production problem you diagnosed" need beyond a STAR story?', back: 'An "afterwards": what you changed so it cannot recur (an alert, a test, a review rule) and what you learnt, plus an honest statement of where it happened.' },
      { front: 'What makes a resume bullet strong?', back: 'A past-tense result verb, what you changed and how, a number with its conditions, and evidence you can show, in about 30 words or fewer.' },
      { front: 'Which C4 level do you draw in a 10-minute pitch, and why?', back: 'The container diagram: every separately running application, database and broker, plus people and external systems. Components are too detailed for ten minutes; a single system box is too vague.' },
    ],
  },
  quick: [
    {
      id: 'l13-4-q1',
      type: 'single',
      prompt: 'How should a 10-minute architecture pitch open?',
      options: [
        { text: 'With the business problem, the promise, the hard parts and what you measured', correct: true, why: 'It tells the interviewer why the architecture looks the way it does, so the next eight minutes make sense.' },
        { text: 'With the list of technologies in the stack', correct: false, why: 'Tools without a problem are a shopping list; they belong on the diagram, not in the opening.' },
        { text: 'With the order in which you built the services', correct: false, why: 'A diary of the work hides the decisions, which are what the interviewer wants to drill.' },
        { text: 'With the limitations, to show humility', correct: false, why: 'Limitations belong at the end, after the interviewer knows what you built and why.' },
      ],
    },
    {
      id: 'l13-4-q2',
      type: 'multi',
      prompt: 'Which make the result of a STAR story strong? Select all that apply.',
      options: [
        { text: 'A number with its conditions: the rate, the machine, the number of runs', correct: true, why: '"0 oversells in 10 runs of 200 concurrent reservations" can be checked and drilled.' },
        { text: 'What you changed afterwards so it cannot recur', correct: true, why: 'For a problem story, the "afterwards" is what interviewers listen for most.' },
        { text: '"It was much faster and the team was happy"', correct: false, why: 'No number, and someone else\'s feelings instead of an outcome you can show.' },
        { text: 'A list of the technologies you used', correct: false, why: 'Technologies belong in the action, briefly; the result is what changed.' },
      ],
    },
    {
      id: 'l13-4-q3',
      type: 'short',
      prompt: 'At 140 words a minute, how many minutes of speech is the model pitch\'s 1,123 words? Give the nearest whole minute.',
      accept: ['8', '8 minutes', '/^8( ?min(ute)?s?)?$/i', '/^8:0?1$/'],
      answer: 'About 8 minutes (8:01), which leaves about 2 minutes of a 10-minute slot for the diagram, pauses and questions.',
      why: '1,123 ÷ 140 = 8.02 minutes. Scripting the full ten minutes leaves no room for the interviewer, who will interrupt.',
    },
  ],
  refs: [
    { title: 'The C4 model for visualising software architecture', url: 'https://c4model.com/' },
    { title: 'Michael Nygard: Documenting Architecture Decisions', url: 'https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions' },
    { title: 'Site Reliability Engineering (Google): Postmortem Culture', url: 'https://sre.google/sre-book/postmortem-culture/' },
  ],
};
