// M13 · Capstone and interview readiness
// Each lesson lives in its own file (m13-l13-1.mjs ... m13-l13-4.mjs); this file
// holds the module-level fields and imports the lessons in syllabus order.
// The lab "Capstone integration" (lab-m13-capstone, after l13-4) is in src/content/labs/m13.mjs.
import l13_1 from './m13-l13-1.mjs';
import l13_2 from './m13-l13-2.mjs';
import l13_3 from './m13-l13-3.mjs';
import l13_4 from './m13-l13-4.mjs';

const ALL_MODULES = ['m01', 'm02', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08', 'm09', 'm10', 'm11', 'm12', 'm13'];

const quiz = [
  {
    id: 'm13-q01',
    type: 'single',
    prompt: 'In Spring AI 2.1, which component runs the tool-calling loop when the model asks for a `@Tool` method?',
    options: [
      { text: '`ToolCallingAdvisor`, which `ChatClient` registers automatically at `HIGHEST_PRECEDENCE + 300`', correct: true, why: 'It sees the tool call, runs the method through `ToolCallingManager` and calls the model again; the lesson 13.1 run made two model calls for one `ChatClient` call.' },
      { text: 'The `ChatModel` implementation, such as `OllamaChatModel`', correct: false, why: 'That was Spring AI 1.x. In 2.x a `ChatModel` called directly returns the tool calls without running them.' },
      { text: 'The model provider, which calls your service back over HTTP', correct: false, why: 'The model never runs code or calls you; it can only ask, and your application decides.' },
      { text: 'A `ToolCallbackProvider`, each time the application starts', correct: false, why: 'A provider only supplies tool definitions; nothing runs until the model asks during a call.' },
    ],
  },
  {
    id: 'm13-q02',
    type: 'multi',
    prompt: 'The capstone\'s *recipe to basket* endpoint calls a hosted model. Which practices belong in it? Select all that apply.',
    options: [
      { text: 'Its own endpoint behind a feature flag, with a read timeout and an empty-suggestions fallback', correct: true, why: 'A slow or failing model then costs one optional feature, never checkout.' },
      { text: 'An advisor ordered before all others that masks mobile numbers and e-mail addresses', correct: true, why: 'Masking first means no later advisor, log or tool sees the raw text, as step 5 of the lesson 13.1 run showed.' },
      { text: 'Bean Validation and a stock check on the record returned by `entity()`', correct: true, why: 'Parsing proves only the JSON shape; a valid record can still name a SKU you do not sell.' },
      { text: '`log-prompt=true` and `log-completion=true` in production, to debug bad answers', correct: false, why: 'Prompts and completions carry customer text; both default to `false` for that reason, and stay off unless the logs are redacted.' },
      { text: 'A `refundOrder` tool, so the model can settle complaints on its own', correct: false, why: 'Customers can steer the model with text, and the tool runs with the service\'s credentials; money-moving actions need your own checks and a person\'s confirmation.' },
    ],
  },
  {
    id: 'm13-q03',
    type: 'short',
    prompt: 'By default, how many times does `entity(type, spec -> spec.validateSchema())` re-ask the model after a reply fails schema validation? Type the number.',
    accept: ['3', '/^3( times)?$/i', '/^three( times)?$/i'],
    answer: '3: `StructuredOutputValidationAdvisor` has `maxRepeatAttempts = 3`, so a call makes at most four attempts.',
    why: 'Each retry appends the validation error to the prompt and costs another model call; in the lesson 13.1 run one retry brought the request to 673 prompt tokens.',
  },
  {
    id: 'm13-q04',
    type: 'single',
    prompt: 'In a two-minute internals answer, where does "in my test run, eleven orders took twelve statements" belong?',
    options: [
      { text: 'The evidence move, after the mechanism and before the trade-off', correct: true, why: 'Evidence turns a claim into something the interviewer can trust; it follows the mechanism it proves (lesson 13.2).' },
      { text: 'The headline', correct: false, why: 'The headline answers the question in one sentence; a number without the mechanism first means little.' },
      { text: 'After you stop, if the interviewer asks', correct: false, why: 'A number you have seen is one of your strongest points; do not leave it unsaid.' },
      { text: 'Nowhere: numbers make answers sound rehearsed', correct: false, why: 'Specific, measured numbers are what separate experience from reading.' },
    ],
  },
  {
    id: 'm13-q05',
    type: 'multi',
    prompt: 'Which claims did the lesson 13.2 proof runs support? Select all that apply.',
    options: [
      { text: 'A checked exception thrown from a `@Transactional` method left its row committed', correct: true, why: 'Rows for order 000201 = 1: the default rule rolls back only on `RuntimeException` and `Error`.' },
      { text: 'Eight threads incrementing a `volatile int` lost updates', correct: true, why: '`volatile` gives visibility, not atomicity; `AtomicInteger` reached exactly 8,000,000.' },
      { text: '`this.innerRequiresNew()` started its own transaction', correct: false, why: 'It ran in `OrderService.selfCall`: a call on `this` never reaches the proxy.' },
      { text: 'Two `find()` calls for the same ID in one transaction sent two statements', correct: false, why: 'One statement and the same object: the second call was served by the persistence context.' },
      { text: 'Changing a managed entity\'s field without calling `save()` produced an update at commit', correct: true, why: 'Dirty checking found the change at flush: entity updates = 1.' },
    ],
  },
  {
    id: 'm13-q06',
    type: 'match',
    prompt: 'Match each drill question to the drawing you make before answering it.',
    pairs: [
      { left: 'How does `HashMap` work?', right: 'An array of bins, one chained bin and one tree bin' },
      { left: 'Explain `volatile` and happens-before', right: 'Two threads with happens-before arrows between them' },
      { left: 'Why does `@Transactional` fail on self-invocation?', right: 'Caller, proxy with its interceptor, and the target' },
      { left: 'What is N+1?', right: 'One query, then one arrow to the database per row' },
      { left: 'What causes `LazyInitializationException`?', right: 'The persistence context ending before the code that reads the collection' },
    ],
    why: 'Each drawing carries the mechanism, so the words can follow it. Six drawings cover most of the thirty drill questions; practise them until each takes under fifteen seconds.',
  },
  {
    id: 'm13-q07',
    type: 'order',
    prompt: 'Put the steps of the troubleshooting loop in order.',
    items: [
      'Mitigate: roll back, switch a flag off or shed load, and keep the evidence',
      'Scope: which endpoint, version, pod and time',
      'Hypothesise: what would you see if this were the cause?',
      'Test with evidence: metrics, logs, traces, dumps, the diff',
      'Fix, and verify with the same measurement',
      'Prevent: a test, an alert or a guardrail, and a blameless review',
    ],
    why: 'Customers come first, so mitigation leads; scoping narrows where to look; hypotheses make predictions you can test; and only a verified fix plus a guardrail stops the problem coming back (lesson 13.3).',
  },
  {
    id: 'm13-q08',
    type: 'single',
    prompt: 'Release 42 held a database connection for about 42 ms per checkout, at 230 checkouts a second, with a pool of 10. On average, how many connections were busy?',
    options: [
      { text: 'About 9.7', correct: true, why: 'Little\'s law: 230 per second × 0.042 s ≈ 9.7, so the pool was 97% busy and every burst queued; p99 went from 85 ms to 163 ms.' },
      { text: 'About 2.3', correct: false, why: 'That divides the rate by the pool size; the busy count is rate times hold time.' },
      { text: '42', correct: false, why: 'That is the hold time in milliseconds, not a number of connections.' },
      { text: '10, all the time, so requests failed', correct: false, why: 'The average stayed slightly below 10; requests waited instead of failing, which is why the error rate stayed at zero.' },
    ],
  },
  {
    id: 'm13-q09',
    type: 'multi',
    prompt: 'Release 42\'s thread dump showed 10 threads in `PaySetuClient.collect` with `TransactionInterceptor` below them, and 20 threads in `HikariPool.getConnection`. Which conclusions follow? Select all that apply.',
    options: [
      { text: 'Connections were held for the whole PaySetu call', correct: true, why: 'The transaction opened by the interceptor holds its connection until the method returns, network call included.' },
      { text: 'Requests were waiting for connections, not for CPU', correct: true, why: 'Twenty threads were parked inside the pool\'s `getConnection`.' },
      { text: 'PostgreSQL was executing slow queries', correct: false, why: 'No thread was inside a JDBC statement; the connections were idle while PaySetu answered.' },
      { text: 'Two threads were deadlocked on Java monitors', correct: false, why: 'A deadlock shows threads `BLOCKED` on each other\'s locks; here they waited for a pool, which drains as calls finish.' },
    ],
  },
  {
    id: 'm13-q10',
    type: 'single',
    prompt: 'An interviewer asks why your capstone uses the JDK AOT cache instead of a GraalVM native image. Which answer has the shape of a strong trade-off answer?',
    options: [
      { text: '"I measured both: 0.89 s with the AOT cache and Spring AOT against under 0.1 s native. For services that run all day I valued peak JIT throughput and no reachability metadata, and accepted the slower start; scale-to-zero would change my mind."', correct: true, why: 'Options, criteria, the choice, the cost accepted and the trigger, with measured numbers (lesson 13.3).' },
      { text: '"Native images are the future, but they were too hard to set up."', correct: false, why: 'No criteria and no measurement; it sounds like avoiding work rather than choosing.' },
      { text: '"The AOT cache is the default in Spring Boot 4.2."', correct: false, why: 'It is not a default, and "it is the default" is not a reason anyway.' },
      { text: '"Native images always start faster, so they are always better."', correct: false, why: 'It names one criterion and ignores build complexity, metadata and peak throughput.' },
    ],
  },
  {
    id: 'm13-q11',
    type: 'single',
    prompt: 'Which C4 diagram do you draw in a 10-minute architecture pitch?',
    options: [
      { text: 'The container diagram: applications, databases and brokers, with the people and external systems around them', correct: true, why: 'It shows what runs where and how one order flows, at the detail ten minutes allows (lesson 13.4).' },
      { text: 'The system context diagram only', correct: false, why: 'One box for the whole platform hides every decision you want to discuss.' },
      { text: 'A component diagram of every service', correct: false, why: 'Too detailed for ten minutes; keep components for the deep dive.' },
      { text: 'A class diagram of the order service', correct: false, why: 'Code-level detail belongs in a follow-up, if the interviewer asks.' },
    ],
  },
  {
    id: 'm13-q12',
    type: 'multi',
    prompt: 'Which resume bullets follow the rules that `StoryCheck` enforces? Select all that apply.',
    options: [
      { text: 'Cut the order-history page from 14 SQL statements to 1 with a fetch join, guarded by a query-count test. (evidence: labs/m06-order-persistence/report.md)', correct: true, why: 'A result verb, a number with a direction, the method, and evidence.' },
      { text: 'Responsible for the payment integration with PaySetu.', correct: false, why: 'A duty, with no number and no evidence.' },
      { text: 'Reduced cold-cache database loads from 100 to 1 per 100 concurrent requests with a per-key Valkey lock. (evidence: docs/benchmarks/cache.md)', correct: true, why: 'Measured, specific, and traceable to a benchmark.' },
      { text: 'Improved performance significantly by tuning the database. (evidence: docs/benchmarks/db.md)', correct: false, why: '"Significantly" is not a number; the evidence link cannot rescue a claim with nothing to check.' },
    ],
  },
  {
    id: 'm13-q13',
    type: 'short',
    prompt: 'A STAR story for "tell me about a production problem you diagnosed" needs one part beyond situation, task, action and result. What is it called in lesson 13.4?',
    accept: ['afterwards', 'Afterwards', '/^after ?wards?$/i', '/what (i|you) changed( afterwards)?/i', '/^follow[- ]?up( actions?)?$/i'],
    answer: '**Afterwards**: what you changed so it cannot recur (an alert, a test, a review rule) and what you learnt.',
    why: 'That is what a blameless post-incident review produces, and it is the part interviewers listen for most in this question.',
  },
  {
    id: 'm13-q14',
    type: 'match',
    prompt: 'Match each part of the 10-minute pitch to its time budget.',
    pairs: [
      { left: 'Context and goal', right: '1:00' },
      { left: 'Architecture', right: '2:00' },
      { left: 'Three decisions', right: '3:00' },
      { left: 'Results', right: '1:30' },
      { left: 'What next', right: '0:30' },
    ],
    why: 'Decisions get the most time because the follow-ups come from them; the failure story takes the remaining 2:00. Script about 8 minutes of speech so the interviewer has room to interrupt.',
  },
];

const cheatsheets = [
  {
    id: 'cs-interview-day',
    title: 'Interview day',
    intro: 'The answer shapes from lessons 13.2 to 13.4 on one page, the STAR template, questions to ask, and what to check the night before and on the day.',
    sections: [
      {
        title: 'Structure of answers',
        md: `| Question type | Shape | Time |
|---|---|---|
| Internals ("how does X work?") | headline, mechanism with a drawing, evidence (a number you have seen), trade-off, stop | 90 s to 2 min |
| Production scenario | mitigate, scope, hypothesise, test with evidence, fix, prevent; say each prediction aloud | 10 to 15 min |
| Trade-off ("why X?") | options, criteria, choice, cost accepted, what would change your mind | 2 to 3 min |
| Project ("walk me through it") | context, architecture (C4 containers), three decisions, a failure, results, what next | 10 min, about 8 of speech |
| Behavioural ("tell me about a time") | STAR, plus "afterwards" for problems | 1 to 2 min |

- Clarify before answering: "Do you mean inside one JVM or across instances?"
- Draw first, talk second. Stop and offer one direction to go deeper.
- Not sure? Say what you know, then reason aloud: "I have not run that in production; from the mechanism I would expect ...".`,
      },
      {
        title: 'STAR template',
        md: `| Part | Say | Length |
|---|---|---|
| Situation | where and when, one or two sentences; say "in my capstone" when it was | 10 to 15 s |
| Task | what *you* were responsible for | 5 to 10 s |
| Action | what you did, in order, in the first person; the evidence that guided you | 45 to 60 s |
| Result | what changed, with numbers and their conditions | 10 to 15 s |
| Afterwards | the alert, test or review rule you added, and what you learnt | 10 s |

Prepare seven stories: five from the capstone (oversell, leaked order list, stampede, double charge, p99 after a release) and two from work (a disagreement you resolved, a time you changed how others worked). Check drafts with \`java StoryCheck.java stories.md\`.`,
      },
      {
        title: 'Questions to ask',
        md: `| Interviewer | Questions |
|---|---|
| Engineer | What does on-call look like, and what changed after the last incident? How do you test a change to a service other teams call? What would you change in your architecture if you could? |
| Engineering manager | What would make someone successful here in the first 90 days? How does the team decide what to build next quarter? How do engineers get feedback and grow? |
| Recruiter | What are the stages and timelines? Salary range, notice period, relocation and visa support (for roles abroad). |

Ask about the work, not what the careers page already says, and keep money questions for the recruiter.`,
      },
      {
        title: 'The night before',
        md: `- Rehearse the pitch once with a timer; it should land near 8 minutes of speech.
- Read your evidence page: the five numbers you will quote, each with its rate, machine and how you measured it.
- Open the capstone repository link from your resume on another device: README, C4 diagram and ADRs load, the demo video plays.
- Run \`java StoryCheck.java pitch.md stories.md bullets.md\` one last time.
- Redo two drill questions from lessons 13.2 and 13.3 that scored lowest this week.
- Prepare two questions for each interviewer on the schedule.
- Laptop and phone charged, a pen and paper for drawings, water. For video calls, test the camera, microphone and screen sharing, and silence notifications.
- Sleep. A rested mind recalls mechanisms; a tired one recites them.`,
      },
      {
        title: 'On the day',
        md: `- Join or arrive 10 minutes early.
- Think aloud from the first minute; silence reads as being stuck.
- Repeat a scenario's key facts back before you start ("p99 doubled, errors flat, after a deploy").
- Write down numbers the interviewer gives you; use them in your answer.
- When you make a mistake, correct it out loud: "Let me correct that: checked exceptions commit by default".
- Note the follow-ups that surprised you, and add them to your drill list the same evening.`,
      },
    ],
  },
];

export default {
  id: 'm13',
  num: 13,
  phase: 5,
  title: 'Capstone and interview readiness',
  intro:
    'Rasoi Rush has survived launch week, an overselling Diwali sale, a leaked order list, a double charge and the IPL-final spike. This module turns that history into a portfolio and the knowledge into spoken answers. An optional first lesson calls a language model with Spring AI 2.1 for the capstone\'s *recipe to basket* feature, against a stub model so that every behaviour is recorded. Two drill lessons rehearse thirty internals questions and the production scenarios interviewers use, each backed by recorded proof runs, including a release that doubled checkout p99. The last lesson builds a 10-minute architecture pitch, five STAR stories and resume bullets with measured numbers. The lab *Capstone integration* then runs the whole platform end to end, and the final checkpoint is a mixed test over all thirteen modules, a 60-minute mock interview and the capstone acceptance checklist.',
  objectives: [
    'Call a model from Spring with `ChatClient`, map its output to records, expose tools safely, and control cost and privacy with advisors.',
    'Answer thirty high-frequency Java, Spring and JPA internals questions in about two minutes each, with a drawing and a recorded number behind every claim.',
    'Work through a production scenario aloud: mitigate, scope, hypothesise, test with metrics, dumps and diffs, fix and prevent.',
    'Defend capstone decisions as options, criteria, choice, cost and the trigger that would change them.',
    'Give a 10-minute architecture pitch around a C4 container diagram, tell five STAR stories, and write resume bullets that trace to evidence.',
    'Answer "tell me about a production problem you diagnosed" honestly, including what you changed afterwards.',
  ],
  lessons: [l13_1, l13_2, l13_3, l13_4],
  quiz,
  closing: {
    type: 'checkpoint',
    id: 'cp-m13',
    title: 'Final checkpoint',
    minutes: 90,
    steps: [
      {
        title: 'Final test',
        minutes: 20,
        kind: 'mixed-quiz',
        from: ALL_MODULES,
        count: 20,
        body: 'Twenty questions drawn from all thirteen modules, from `HashMap` bins to the advisor chain, weighted towards the ones you missed before. Commit to each answer before revealing it and aim for 16 or more. Turn every miss into a card with **Make a card**, and note which module it came from: a module with two or more misses is your first drill tomorrow.',
      },
      {
        title: 'A 60-minute mock interview: back-end deep dive',
        minutes: 60,
        kind: 'mock',
        body: `The first ten minutes are this checkpoint's spoken question: *pitch your capstone in ten minutes, covering what Rasoi Rush does and why it is hard, the architecture, three decisions you would defend, one failure and what you changed afterwards, and the numbers that show it works.* Compare your recording with the model pitch script (\`pitch.md\`) in the worked example of lesson [13.4](#/learn/m13/l13-4).

Ask a friend or colleague to play the interviewer, or run it alone and record yourself. The format:

| Minutes | Part |
|---|---|
| 0 to 10 | your capstone pitch, uninterrupted, with the container diagram |
| 10 to 40 | three of your decisions drilled: the interviewer picks them and asks "why", "what would break" and "how did you measure it" |
| 40 to 50 | one failure story: a production problem you diagnosed, told as STAR plus "afterwards" |
| 50 to 55 | your questions for the interviewer |
| 55 to 60 | scoring |

Score 1 to 4 on correctness, depth, trade-offs, production awareness and communication. A mean of 3 or more suggests SDE-2 readiness. For any dimension at 2, go back to the matching drill in lesson [13.2](#/learn/m13/l13-2) or [13.3](#/learn/m13/l13-3) and book a second mock within a week.`,
      },
      {
        title: 'Capstone acceptance checklist',
        minutes: 10,
        kind: 'checklist',
        body: 'Tick each acceptance item for the capstone (P4) only when it links to evidence in your repository: one command starts the stack; order-flow p95 is under 300 ms at your measured sustainable rate, with the rate and hardware recorded; killing any one service loses no orders and recovers within 60 seconds; a start-up comparison table exists; and the 10-minute pitch is rehearsed. An unticked item is your next piece of work, not a failure.',
      },
    ],
    spoken: {
      q: 'Pitch your capstone in ten minutes: what Rasoi Rush does and why it is hard, the architecture, three decisions you would defend, one failure and what you changed afterwards, and the numbers that show it works.',
      points: [
        'Opens with the problem and its hard parts (stock, UPI payments, evening peaks), not with the technology list.',
        'Draws the C4 container diagram and follows one order through the gateway, order, inventory, payment and Kafka.',
        'Presents three decisions with options, criteria, choice, cost and the trigger that would change them, such as saga orchestration, ownership checks and the AOT cache.',
        'Tells one failure as a short STAR story with evidence (metrics, a thread dump) and an "afterwards".',
        'Quotes four or five measured numbers, each with its rate, machine and method.',
        'Is honest that the capstone is a project and names its limits.',
        'Stays near eight minutes of speech and handles an interruption at a part boundary.',
      ],
      model: `**Context (1 minute).** "Rasoi Rush is a quick-commerce company I invented to build a back end the way product teams do: twenty-minute delivery from four dark stores, so stock must never be sold twice, UPI payments can arrive late or twice, and evenings bring several times the normal traffic. I built it to start with one command, load-test it and break it on purpose."

**Architecture (2 minutes).** Draw the gateway, the five services with a database each, Valkey, Kafka, Keycloak and PaySetu, then follow one order: the gateway checks the token, the order service reserves stock, collects the payment and confirms on PaySetu's callback, and the confirmation event reaches notification through the outbox and Kafka. One order is one trace.

**Decisions (3 minutes).** An orchestrated saga with compensations and a deadline sweeper, chosen over choreography for visibility, at the cost of one more component. Resource servers that validate every token, with the owner check inside each query. The JDK AOT cache plus Spring AOT (2.22 s down to 0.89 s) over a native image, because these pods run all day.

**Failure (2 minutes).** Release 42 put a PaySetu call inside \`@Transactional\`; p99 went from 85 to 163 ms at 230 checkouts a second. Rollback, pool metrics (hold time under 1 ms to 42 ms), a thread dump (10 holding, 20 waiting), the fix, and afterwards an alert on acquire time and a CI load test.

**Results and next (2 minutes).** Zero oversells in ten 200-thread runs, the history page from 14 statements to 1, cache stampedes from 100 database loads to 1, retries from 27 PaySetu calls to 3, start-up 2.22 s to 0.89 s, each reproducible from a script. Limits: single-node Kafka and PostgreSQL, a simulated PaySetu; next, a local Kubernetes cluster and contract tests in CI.`,
    },
  },
  summary: `The last module turns what you built into what you can say, show and defend.

- **13.1** \`ChatClient\` is an advisor chain over a \`ChatModel\`. \`entity()\` appends a JSON schema (26 to 317 prompt tokens in the run) and parses with Jackson 3; \`validateSchema()\` re-asks up to 3 times. Your code runs tools in the \`ToolCallingAdvisor\` loop: one call, two model calls. Mask personal data first, meter tokens, and keep the model off the checkout path.
- **13.2** Five moves in two minutes: headline, mechanism with a drawing, evidence, trade-off, stop. Thirty questions, each with a proof run or a lesson behind it.
- **13.3** Mitigate, scope, hypothesise, test with evidence, fix, prevent. Busy connections = rate × hold time: release 42 kept 9.7 of 10 busy and doubled p99.
- **13.4** A six-part pitch around a C4 container diagram, about 8 minutes of speech; STAR plus "afterwards"; bullets of verb, what, how, number and evidence; honesty about the capstone being a project.

| Situation | Do |
|---|---|
| "How does X work?" | headline, mechanism while drawing, a number you have seen, the trade-off, stop |
| A production scenario | mitigate first, then scope by endpoint and version, and say what each hypothesis predicts |
| "Why did you choose X?" | options, criteria, choice, cost accepted, what would change your mind |
| "Tell me about a production problem" | STAR plus "afterwards", and say where it happened |
| "Walk me through your project" | context, containers, three decisions, a failure, results, what next |
| Adding an LLM feature | own endpoint, flag, timeout, fallback; redact first; validate the record; meter tokens |

#### Top traps

1. Nearly-true claims: "\`volatile\` makes it thread-safe", "\`@Transactional\` rolls back on any exception".
2. Root-causing while customers wait, or restarting before collecting dumps.
3. Raising pool sizes instead of shortening how long connections are held.
4. "We" instead of "I", and results without numbers or conditions.
5. Presenting a capstone exercise as an employer's production outage.
6. Trusting model output because it parsed, or calling a model inside a transaction.`,
  cheatsheets,
  refs: [
    { title: 'Spring AI Reference', url: 'https://docs.spring.io/spring-ai/reference/' },
    { title: 'Spring Framework Reference: Transaction Management', url: 'https://docs.spring.io/spring-framework/reference/data-access/transaction.html' },
    { title: 'Spring Boot Reference: Metrics', url: 'https://docs.spring.io/spring-boot/reference/actuator/metrics.html' },
    { title: 'Site Reliability Engineering (Google), table of contents', url: 'https://sre.google/sre-book/table-of-contents/' },
    { title: 'The C4 model for visualising software architecture', url: 'https://c4model.com/' },
  ],
};
