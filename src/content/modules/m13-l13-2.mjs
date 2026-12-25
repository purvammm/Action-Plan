// Lesson 13.2 · Interview drill on Java, Spring and JPA internals
export default {
  id: 'l13-2',
  num: '13.2',
  title: 'Interview drill on Java, Spring and JPA internals',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l1-3', 'l1-7', 'l2-4', 'l3-2', 'l6-3', 'l6-5'],
  simple:
    'This session is practice, not new material: thirty questions that interviewers ask most about Java, Spring and JPA, answered aloud against a timer. For each one you draw one small diagram, explain the mechanism, back it with a number you have seen in a real run, and stop. Recording yourself and scoring the recording shows which answers only sound right.',
  analogy: {
    text:
      'A batter in the nets before a series does not learn new shots. He faces the same deliveries again and again, a coach films him, and together they watch the footage for the one habit that gets him out. This drill is your net session: the thirty questions are the deliveries, the phone recording is the footage, and the rubric is the coach.',
    limit:
      'In the nets the bowler repeats the same ball; an interviewer changes the question after your first answer, so practise the follow-ups as well as the opener.',
  },
  how: `#### The shape of a strong answer

Interviewers hear hundreds of answers that recite definitions. The ones that score well have five moves and take about 90 seconds.

{{diagram:l13-2-shape}}

The *headline* answers the question in one sentence, so the interviewer knows where you are going. The *mechanism* names the real classes and steps while you draw. The *evidence* is a number you have seen: "the 13th \`put\` doubles the table to 32", "eleven orders took twelve statements". The *trade-off* says when it bites in production and what you do about it. Then you *stop* and offer one way to go deeper. Stopping is a skill: it hands control back to the interviewer, who has a list of follow-ups to get through.

Score every recorded answer on the five dimensions of the interview rubric (see [mock interviews](#/interview/mock)), from 1 to 4 each:

| Dimension | A 2 sounds like | A 4 sounds like |
|---|---|---|
| Correctness | mostly right, one wrong default | right, with the real defaults and names |
| Depth | says what happens | says why it happens, from the mechanism |
| Trade-offs | one option presented as the answer | options compared, with the cost you accept |
| Production awareness | no failure mentioned | names the failure you would see and how you would notice it |
| Communication | long, unordered, many fillers | headline first, one diagram, stops on time |

A mean of 3 or more across a full drill suggests SDE-2 readiness on internals.

#### The thirty questions

Questions 1 to 13 are must-include questions from the interview bank; 14 to 30 are the next most frequent. Each lesson link is where the mechanism and its recorded proof live.

| # | Question | Draw | Learn |
|---|---|---|---|
| 1 | How does \`HashMap\` work, including collisions and resizing? | bins, a chain, a tree bin | [1.3](#/learn/m01/l1-3) |
| 2 | What is the \`equals\`/\`hashCode\` contract, and what breaks if you override only one? | two equal keys in two bins | [1.3](#/learn/m01/l1-3) |
| 3 | When would you combine records, a sealed interface and pattern matching? | \`OrderState\` and its records | [1.2](#/learn/m01/l1-2) |
| 4 | Explain \`volatile\`, \`synchronized\` and happens-before with a visibility bug. | two threads, happens-before arrows | [1.6](#/learn/m01/l1-6) |
| 5 | How do virtual threads work, when do they not help, and what is pinning? | carriers mounting and unmounting | [1.7](#/learn/m01/l1-7) |
| 6 | What happens, step by step, when a Boot application starts? | the \`run()\` timeline and its events | [3.1](#/learn/m03/l3-1) |
| 7 | How does auto-configuration decide to create a bean, and how do you debug it? | conditions in front of a \`@Bean\` | [3.2](#/learn/m03/l3-2) |
| 8 | How does \`@Transactional\` work, and why does it fail on self-invocation? | caller, proxy, interceptor, target | [2.4](#/learn/m02/l2-4) |
| 9 | \`REQUIRED\` or \`REQUIRES_NEW\`: which exceptions roll back by default? | two transactions, two connections | [6.5](#/learn/m06/l6-5) |
| 10 | What is N+1, how do you detect it, and what are three fixes? | 1 + N arrows to the database | [6.3](#/learn/m06/l6-3) |
| 11 | What causes \`LazyInitializationException\`, and why switch off open-in-view? | session lifetime against request lifetime | [6.2](#/learn/m06/l6-2) |
| 12 | Optimistic or pessimistic locking: how does \`@Version\` work? | two editors, one \`UPDATE ... WHERE version\` | [6.6](#/learn/m06/l6-6) |
| 13 | Name the isolation levels and anomalies. What is write skew? | two transactions on a timeline | [5.4](#/learn/m05/l5-4) |
| 14 | How does \`ConcurrentHashMap\` stay safe without one big lock? | CAS on empty bins, a lock per busy bin | [1.3](#/learn/m01/l1-3) |
| 15 | What are PECS and type erasure? | producer and consumer arrows | [1.3](#/learn/m01/l1-3) |
| 16 | When do streams evaluate, and when do parallel streams hurt? | a lazy pipeline and its terminal step | [1.4](#/learn/m01/l1-4) |
| 17 | Why \`BigDecimal\` for money, and why not \`equals\`? | \`2.0\` and \`2.00\`: value and scale | [1.5](#/learn/m01/l1-5) |
| 18 | Checked or unchecked exceptions, and where do you translate them? | layers and the mapping boundary | [1.5](#/learn/m01/l1-5) |
| 19 | How do you combine \`CompletableFuture\`s with timeouts, and on which pool? | a fan-out with \`thenCombine\` | [1.6](#/learn/m01/l1-6) |
| 20 | How do you size a thread pool, and why never pool virtual threads? | Little's law: rate × time | [12.5](#/learn/m12/l12-5) |
| 21 | How does a deadlock happen, and how do you find and prevent it? | two locks in opposite orders | [12.4](#/learn/m12/l12-4) |
| 22 | What goes wrong when a prototype bean is injected into a singleton? | one singleton holding one prototype | [2.2](#/learn/m02/l2-2) |
| 23 | Walk through a bean's lifecycle. Where is the proxy created? | lifecycle steps and post-processors | [2.2](#/learn/m02/l2-2) |
| 24 | JDK or CGLIB proxy: what can neither intercept? | interface proxy against subclass proxy | [2.4](#/learn/m02/l2-4) |
| 25 | Which property source wins, and why \`@ConfigurationProperties\`? | the precedence ladder | [3.3](#/learn/m03/l3-3) |
| 26 | Trace a request through \`DispatcherServlet\`. | filters, mapping, resolvers, converters | [4.2](#/learn/m04/l4-2) |
| 27 | Why constructor injection, and how do circular dependencies fail? | A needs B needs A | [2.1](#/learn/m02/l2-1) |
| 28 | \`IDENTITY\` or \`SEQUENCE\` keys, and what happens to batching? | one round trip per insert, or batches of 50 | [6.1](#/learn/m06/l6-1) |
| 29 | Explain the persistence context: states, dirty checking, flush, \`merge\`. | transient, managed, detached, removed | [6.2](#/learn/m06/l6-2) |
| 30 | What lives in JVM memory besides the heap, and which collector do you choose? | the container memory budget | [12.3](#/learn/m12/l12-3) |

#### Running a drill session

Take ten questions per session in a shuffled order, mixing Java, Spring and JPA; interleaving forces you to retrieve each mechanism cold, the way an interview does. For each question, start a two-minute timer, draw first (ten seconds is enough), then answer aloud into your phone's recorder. Play the recording back at 1.5× speed and score it. Any dimension at 2 or below means you re-read the linked lesson, rerun its recorded example in your head, and record the answer again within 48 hours. Mark your score on the question in the [interview bank](#/interview), which saves your ratings.

Six drawings cover most of the thirty: \`HashMap\` bins; two threads joined by happens-before arrows; virtual threads mounting on carriers; the Boot start-up timeline; caller, proxy and target with interceptors between them; and the entity states around a persistence context. Practise drawing those six from memory until each takes under fifteen seconds.

Every answer invites three follow-ups: "why?", "what breaks?" and "how would you prove it?". The worked example below is the third one: two programs that prove the claims the model answers rely on.

#### Evidence beats adjectives

The fastest way to lose a correctness point is a claim that is nearly true. Swap each of these for the precise version, and quote the proof.

| Nearly true | Precise | Proof in the runs |
|---|---|---|
| "\`HashMap\` is O(1)." | O(1) on average; a crowded bin becomes a tree, O(log n), once the table has 64 bins. | Q1: 9 colliding keys resize, 11 treeify |
| "\`volatile\` makes it thread-safe." | It gives visibility and ordering, not atomicity. | Q4: lost updates = true |
| "Virtual threads make code faster." | They make waiting cheap; CPU-bound work gains nothing. | Q5, and lesson 1.7 |
| "\`REQUIRES_NEW\` always starts a transaction." | Only through the proxy; a call on \`this\` joins the caller's. | Q8 |
| "\`@Transactional\` rolls back on any exception." | On \`RuntimeException\` and \`Error\`; checked exceptions commit. | Q9: rows for 000201 = 1 |
| "\`save()\` writes the change." | Dirty checking writes managed changes at flush. | Q29: one update, no \`save()\` |`,
  diagrams: [
    {
      id: 'l13-2-shape',
      type: 'layers',
      title: 'The five moves of a two-minute internals answer',
      desc:
        'A vertical stack of five moves. Headline, about 10 seconds: the direct answer in one sentence. Mechanism, about 40 seconds: the real classes and steps, drawn while you talk. Evidence, about 20 seconds: a number you have seen in a run. Trade-off, about 20 seconds: when it bites in production and what you do. Stop: offer one way to go deeper and let the interviewer steer. The whole answer takes about 90 seconds.',
      layers: [
        { label: 'Headline', sub: 'about 10 s: the direct answer in one sentence', kind: 'accent' },
        { label: 'Mechanism', sub: 'about 40 s: real classes and steps, drawn as you talk', kind: 'box' },
        { label: 'Evidence', sub: 'about 20 s: a number you have seen in a run', kind: 'box' },
        { label: 'Trade-off', sub: 'about 20 s: when it bites in production, what you do', kind: 'box' },
        { label: 'Stop', sub: 'offer one way to go deeper, then let them steer', kind: 'muted' },
      ],
      caption: 'About 90 seconds; the interviewer decides where to dig.',
    },
  ],
  example: {
    intro:
      'Two recorded proof runs. Every line is a claim from one of the thirty model answers, tagged with its question number and printed with the evidence that backs it. The first is a single Java 25 source file. The second is a Boot 4.2.1 application on PostgreSQL 19 that counts statements with Hibernate\'s `Statistics` and reads transaction names from `TransactionSynchronizationManager`. Before you open the output, predict each line.',
    tabs: [
      { label: 'Java and JVM claims', example: 'm13/l13-2/java-claims' },
      { label: 'Spring and JPA claims', example: 'm13/l13-2/spring-jpa-claims' },
    ],
    after:
      'Each line is a sentence you can now say with a number in it. Q1: nine colliding keys doubled the table instead of treeifying it; only in a 64-bin table did the bin become `TreeNode`. Q4: eight threads lost increments on a `volatile int` while `AtomicInteger` reached exactly 8,000,000. Q5: 64 sleeps inside `synchronized` on 4 carriers finished in under a second on JDK 25, where JDK 21 needed 1.6 s (lesson 1.7). Q8: `innerRequiresNew()` ran inside `OrderService.selfCall`, so its `REQUIRES_NEW` was never seen; through another bean it got `AuditService.record`. Q9: the checked exception committed order 000201, the `RuntimeException` rolled back 000202 while its `REQUIRES_NEW` audit row stayed, and swallowing a `REQUIRED` participant\'s failure ended in `UnexpectedRollbackException`. Q29: two `find()` calls, one statement, one object; a field change with no `save()` became one update. Q10: 11 orders and their lines took 12 statements, 1 + N, and a left join fetch took 1. Q12: the second editor\'s stale version 1 was refused and the first editor\'s status survived. Q7: Boot built a HikariCP pool because no `DataSource` bean of yours existed.',
  },
  tryIt: [
    {
      id: 'l13-2-t1',
      type: 'predict',
      prompt:
        'In `Services.java`, `placeAndSwallowParticipantFailure` saves order 000203, then calls `audit.requiredThatFails()` (a `REQUIRED` method that throws) and catches the exception. What does the caller see?',
      options: [
        { text: 'A normal return, and order 000203 is committed', correct: false, why: 'The participant shares the caller\'s transaction, and its exception marked that transaction rollback-only before the catch block ran.' },
        { text: '`UnexpectedRollbackException` when the outer method returns, and no row for 000203', correct: true, why: 'Right, as recorded: the proxy tried to commit, found the rollback-only mark, rolled back and threw. Swallowing the exception does not undo the mark.' },
        { text: 'The `IllegalStateException` from the audit service', correct: false, why: 'The catch block consumed it; what escapes is the commit failure, a different exception.' },
        { text: 'A committed order and a warning in the log', correct: false, why: 'Spring does not commit half a transaction that a participant has marked for rollback, and it does not hide that with a warning.' },
      ],
    },
    {
      id: 'l13-2-t2',
      type: 'order',
      prompt: 'Put the five moves of a two-minute internals answer in order.',
      items: [
        'Headline: the direct answer in one sentence',
        'Mechanism: the real classes and steps, drawn as you talk',
        'Evidence: a number you have seen in a run',
        'Trade-off: when it bites in production and what you do',
        'Stop, and offer one way to go deeper',
      ],
      why: 'The headline lets the interviewer follow you, the mechanism earns depth, the evidence earns correctness, the trade-off earns production awareness, and stopping on time earns communication and leaves room for the follow-ups they want to ask.',
    },
    {
      id: 'l13-2-t3',
      type: 'self',
      prompt:
        'Set a two-minute timer and record an answer to question 8, "How does `@Transactional` work, and why does it fail on self-invocation?", with no notes. Play it back, tick what you covered, score yourself on the five dimensions, and then compare with the model answer.',
      checklist: [
        'Opens with a one-sentence headline: a proxy around the bean starts and ends the transaction.',
        'Names the pieces: the proxy (CGLIB in Boot), `TransactionInterceptor`, the `PlatformTransactionManager` and the connection bound to the thread.',
        'Explains self-invocation as a call on `this` that never passes through the proxy.',
        'Quotes evidence: `innerRequiresNew()` ran in `OrderService.selfCall`.',
        'Gives the fixes: another bean, `TransactionTemplate`, or AspectJ mode, with their costs.',
        'Mentions the default rollback rules or a production symptom, and stops within two minutes.',
      ],
      model:
        '"`@Transactional` works through a proxy. When Boot creates the bean, a post-processor wraps it in a CGLIB subclass, and every call from outside goes through `TransactionInterceptor`. The interceptor asks the `PlatformTransactionManager` to begin a transaction, which borrows a connection and binds it to the thread, then runs the method and commits, or rolls back on a `RuntimeException` or `Error`. Self-invocation is a call on `this` inside the bean: it never reaches the proxy, so the annotation on the inner method is ignored. In my proof run, a `REQUIRES_NEW` method called that way reported the caller\'s transaction name, `OrderService.selfCall`. The fix I prefer is moving the method to another bean; `TransactionTemplate` works when the boundary is local, and AspectJ weaving exists but adds build complexity. In production this shows up as audit rows that vanish with a rollback, because they were never in their own transaction. I can go into propagation if that helps."',
    },
  ],
  mistakes: [
    {
      mistake: 'Reciting a definition ("`HashMap` stores key-value pairs") instead of the mechanism.',
      fix: 'Open with a one-sentence headline, then give the real steps and names: spread the hash, mask the index, chain, treeify, resize at 0.75.',
    },
    {
      mistake: 'Talking for five minutes, or until the interviewer interrupts.',
      fix: 'Cap the answer at two minutes, stop, and offer one direction to go deeper. Interviewers have follow-ups to cover and score you on whether you let them.',
    },
    {
      mistake: 'Claims that are nearly true: "`volatile` makes it thread-safe", "`@Transactional` rolls back on every exception".',
      fix: 'Learn the precise versions in the table above and quote the recorded proof. One wrong default costs more than one missing detail.',
    },
    {
      mistake: 'Memorising model answers word for word.',
      fix: 'Learn the drawing and the mechanism, then say it your own way each time. Scripted answers sound flat and fall apart at the first follow-up.',
    },
    {
      mistake: 'Practising silently, or never listening to a recording.',
      fix: 'Record every drill answer. Only playback reveals fillers ("basically", "kind of"), missing steps, and answers that circle without a headline.',
    },
    {
      mistake: 'Bluffing when a follow-up goes past what you know.',
      fix: 'Say what you know, then reason aloud: "I have not tuned ZGC in production; from how it works I would expect ...". Honest reasoning scores better than a confident guess that turns out wrong.',
    },
  ],
  production:
    'These questions are how product-company loops filter for depth. The opening question checks that you know the mechanism; the follow-ups check whether you have operated it. Panels write notes against a rubric like the one above and compare them afterwards, so a crisp, structured answer is easier to score highly than a long one with the same facts. Production awareness is the dimension that separates SDE-1 from SDE-2 answers: tie each mechanism to the failure it causes and how you would notice it. `HashMap` and hash flooding, `volatile` and the lost update, virtual threads and the exhausted connection pool, self-invocation and the vanished audit row, N+1 and the order-history page that slows down at the 8 p.m. peak. Interviews in India often open with rapid-fire internals; European loops tend to add pair programming or a take-home and then ask you to explain your code, which uses the same answers. Either way, an interviewer who hears "in my test run, eleven orders took twelve statements" knows you have looked as well as read.',
  deeper:
    'Schedule the thirty questions like flashcards. Questions scored 2 or below come back the next day, those scored 3 after three days, and those scored 4 after a week; that is the Leitner idea the app uses for cards, applied to spoken answers. Once a week, ask a friend to run the 45-minute technical-screen format from the [mock interviews](#/interview/mock) with five questions drawn at random. The proof programs are worth reading as a pattern too. `Claims.java` reads `HashMap.table` by reflection, which needs `--add-opens java.base/java.util=ALL-UNNAMED` because the JDK\'s module system closes `java.util` to reflection. The Spring application uses `TransactionSynchronizationManager.getCurrentTransactionName()` to show which proxy started the transaction, and Hibernate\'s `Statistics` (`hibernate.generate_statistics=true`) to count prepared statements and entity updates, the same counter a query-count test asserts on (lesson 6.6).',
  interview: {
    answer:
      'Spring wraps the bean in a proxy, and the proxy\'s `TransactionInterceptor` begins the transaction, binds a connection to the thread, and commits or rolls back when the method returns. By default it rolls back only on `RuntimeException` and `Error`, so a checked exception commits; in my test run an order saved before `throw new Exception` was still there. `REQUIRED` joins the caller\'s transaction, so if an inner method fails and the caller swallows the exception, the commit fails with `UnexpectedRollbackException`. `REQUIRES_NEW` suspends the outer transaction and takes a second connection, which is how an audit row survives the outer rollback. None of it applies to a call on `this`, because that call never passes through the proxy.',
    followUps: [
      {
        q: 'How do you make a checked exception roll back?',
        a: 'Add `rollbackFor = Exception.class` to that `@Transactional`, or better, translate the checked exception into a domain `RuntimeException` at the boundary so the default rule does the right thing everywhere.',
      },
      {
        q: 'Why is `REQUIRES_NEW` risky under load?',
        a: 'Each request holds its outer connection while it borrows a second one. When every connection is held by an outer transaction, the inner borrows wait for the pool timeout: a self-inflicted pool deadlock. Size the pool for two per request or keep `REQUIRES_NEW` off hot paths.',
      },
    ],
  },
  recall: {
    line: 'Five moves in two minutes (headline, mechanism, evidence, trade-off, stop); back every claim with a number you have seen; record, score 1 to 4 on five dimensions, redo anything at 2 within 48 hours.',
    cards: [
      { front: 'What are the five moves of a two-minute internals answer?', back: 'Headline, mechanism (drawn as you talk), evidence (a number you have seen), trade-off or production consequence, then stop and offer one way to go deeper.' },
      { front: 'What happened to an order saved in a `@Transactional` method that then threw a checked `Exception`?', back: 'It was committed (rows for 000201 = 1). Spring rolls back by default only on `RuntimeException` and `Error`.' },
      { front: 'A caller catches the exception of a `REQUIRED` participant and returns normally. What happens?', back: 'The commit fails with `UnexpectedRollbackException`: the participant marked the shared transaction rollback-only, so nothing is saved (rows for 000203 = 0).' },
      { front: 'Which five dimensions does the interview rubric score, and what mean suggests SDE-2 readiness?', back: 'Correctness, depth, trade-offs, production awareness and communication, 1 to 4 each; a mean of 3 or more.' },
    ],
  },
  quick: [
    {
      id: 'l13-2-q1',
      type: 'single',
      prompt: 'In the recorded run, `this.innerRequiresNew()` is annotated `@Transactional(propagation = REQUIRES_NEW)`. Which transaction did it run in?',
      options: [
        { text: 'The caller\'s, `OrderService.selfCall`', correct: true, why: 'A call on `this` skips the proxy, so nothing read the `REQUIRES_NEW` attribute.' },
        { text: 'A new one named `OrderService.innerRequiresNew`', correct: false, why: 'That needs the call to pass through the proxy, as `auditService.record()` did.' },
        { text: 'None: it ran without a transaction', correct: false, why: 'It ran inside the transaction that the proxy had started for `selfCall`.' },
        { text: 'A nested savepoint inside the caller\'s transaction', correct: false, why: 'Savepoints belong to `NESTED`, and that too would need the proxy.' },
      ],
    },
    {
      id: 'l13-2-q2',
      type: 'multi',
      prompt: 'Which statements are precise enough to say in an interview? Select all that apply.',
      options: [
        { text: '`volatile` gives visibility and ordering but not atomicity, so `count++` still loses updates', correct: true, why: 'Q4 in the run: eight threads lost increments on a `volatile int`.' },
        { text: '`HashMap` lookups are always O(1)', correct: false, why: 'O(1) on average; a tree bin costs O(log n), and a bad hash pushes many keys into one bin.' },
        { text: 'If a caller swallows a `REQUIRED` participant\'s exception, the commit still fails', correct: true, why: 'Q9: `UnexpectedRollbackException` and no row for 000203.' },
        { text: 'Virtual threads make CPU-bound code faster', correct: false, why: 'They make blocking cheap; CPU-bound work still needs cores.' },
        { text: 'A checked exception from a `@Transactional` method commits by default', correct: true, why: 'Q9: the row for 000201 was committed.' },
      ],
    },
    {
      id: 'l13-2-q3',
      type: 'short',
      prompt: 'In the recorded run, loading 11 orders and then touching each order\'s lazy `lines` took how many statements?',
      accept: ['12', '/^12( statements)?$/i', '/^twelve$/i'],
      answer: '12: one query for the orders and one per order for its lines (1 + N with N = 11).',
      why: 'That is the N+1 pattern; a `left join fetch` loaded the same data in 1 statement.',
    },
  ],
  refs: [
    { title: 'Spring Framework Reference: Using @Transactional', url: 'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html' },
    { title: 'Java Language Specification (SE 25), Chapter 17: Threads and Locks', url: 'https://docs.oracle.com/javase/specs/jls/se25/html/jls-17.html' },
    { title: 'Spring Framework Reference: Transaction Propagation', url: 'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/tx-propagation.html' },
  ],
};
