// Lesson 6.5 · Transactions in Spring
export default {
  id: 'l6-5',
  num: '6.5',
  title: 'Transactions in Spring',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l6-2', 'l2-4'],
  widget: 'tx-propagation',
  simple:
    'A transaction groups several database changes so that they all happen or none do. In Spring you mark a service method with `@Transactional`, and a proxy around the bean starts the transaction before the method runs and commits or rolls back after it returns. Propagation decides what happens when one transactional method calls another: join the caller\'s transaction or start an independent one.',
  analogy: {
    text:
      'At the Baner dark store, each customer order is written up as one bill. When the packer adds an item, it goes onto the same bill (`REQUIRED`), and if the manager rejects any line, the whole bill is torn up. The gate register is different: the guard writes "PaySetu callback received" in his own book at once (`REQUIRES_NEW`), and that line stays even if the bill is torn up later. A rejected line that a clerk quietly crosses out without telling the manager still spoils the bill at the end: that is `UnexpectedRollbackException`.',
    limit:
      'The analogy breaks at the guard\'s book: in Spring the independent transaction needs a second database connection while the first one stays open, and with a small pool those connections run out.',
  },
  how: `#### The proxy does the work

\`@Transactional\` is only metadata. At start-up Spring wraps each bean that uses it in a proxy (CGLIB by default in Boot) whose \`TransactionInterceptor\` asks the \`PlatformTransactionManager\` for a transaction, calls your method, and then commits or rolls back. With JPA on the classpath Boot auto-configures \`JpaTransactionManager\`, which opens an \`EntityManager\` and a JDBC connection per physical transaction. Its DEBUG log names every decision: \`Creating new transaction with name [in.rasoirush.order.CheckoutService.placeWithFailingAudit]: PROPAGATION_REQUIRED,ISOLATION_DEFAULT\`.

Only calls that pass through the proxy are intercepted. In the \`self-invocation\` run, \`placeWithSelfInvokedAudit\` called \`recordOwnAudit\` on \`this\`; that method's \`REQUIRES_NEW\` was never seen, no "Suspending current transaction" line appeared, and its audit row committed together with the order although it threw. Move such methods to another bean (here \`AuditService\`) or use a \`TransactionTemplate\`. Since Spring 6.0, \`protected\` and package-private methods are transactional with class-based proxies; \`private\` and \`final\` methods never are, because the proxy cannot override them (lesson 2.4).

#### Propagation

{{diagram:l6-5-requires-new}}

| Propagation | With an existing transaction | Without one | Recorded behaviour |
|---|---|---|---|
| \`REQUIRED\` (default) | joins it: one physical transaction, one connection | starts one | an inner failure marks the whole transaction rollback-only |
| \`REQUIRES_NEW\` | suspends it and starts an independent one with its own connection and persistence context | starts one | inner rollback leaves the outer intact; inner commit survives an outer rollback |
| \`NESTED\` | sets a savepoint in the same transaction | starts one | fails with \`JpaTransactionManager\`: "does not allow nested transactions by default", and after opting in, "JpaDialect does not support savepoints" |
| \`SUPPORTS\`, \`MANDATORY\`, \`NOT_SUPPORTED\`, \`NEVER\` | join, join, suspend, fail | none, fail, none, none | rarely needed in services |

With \`REQUIRED\`, each annotated method is a *logical* transaction mapped onto one *physical* transaction. When \`LoyaltyService.awardPoints\` threw, its interceptor logged "Participating transaction failed - marking existing transaction as rollback-only". The outer method caught the exception and returned normally, so its interceptor tried to commit, and Spring threw \`UnexpectedRollbackException: Transaction silently rolled back because it has been marked as rollback-only\`. The order row was gone. Catching an exception does not undo the mark.

\`REQUIRES_NEW\` really is independent. When the audit write failed, only the inner transaction rolled back and the order committed. When PaySetu timed out after the \`PAYMENT_ATTEMPTED\` audit row had committed, the order rolled back and the audit row stayed. That is right for an audit trail and wrong for anything that must not outlive the order. The cost is a second connection held while the first stays checked out: the Spring reference warns that the pool must exceed the number of concurrent threads by at least one, or threads deadlock waiting for their inner connections.

\`NESTED\` means a JDBC savepoint, and only JDBC transaction managers (\`DataSourceTransactionManager\`, \`JdbcTransactionManager\`) support it. JPA has no nested transactions, because the persistence context cannot be rolled back to a savepoint, so in a JPA service use \`REQUIRES_NEW\` or restructure the work.

#### Rollback rules

By default Spring rolls back for \`RuntimeException\` and \`Error\` and **commits** for checked exceptions, a rule inherited from EJB. The \`checked-default\` run threw \`PaymentDeclinedException\` and still left the order in the table. \`rollbackFor = PaymentDeclinedException.class\` adds a rule, which shows up in the transaction attribute as \`-in.rasoirush.order.PaymentDeclinedException\`, and the same failure rolled back. Since Spring 6.2 you can change the default for the whole application with \`@EnableTransactionManagement(rollbackOn = RollbackOn.ALL_EXCEPTIONS)\` on a configuration class, and the reference recommends it unless you rely on commit-on-checked-exception semantics.

#### \`readOnly\` and other attributes

\`readOnly = true\` is more than a hint with JPA. \`JpaTransactionManager\` switches the Hibernate session to \`FlushMode.MANUAL\` and read-only loading, and marks the JDBC connection read-only, so PostgreSQL starts a \`READ ONLY\` transaction. In the run, the changed entity was never written and a \`JdbcClient\` update failed with \`cannot execute UPDATE in a read-only transaction\`. A method that joins an existing transaction silently inherits its isolation, timeout and read-only flag unless the manager's \`validateExistingTransaction\` is set. \`timeout\` (seconds) becomes a query timeout, and \`isolation\` maps to the levels of lesson 5.4. Boot adds two properties: \`spring.transaction.default-timeout\` and \`spring.transaction.rollback-on-commit-failure\`.

#### Service boundaries and after-commit events

Put \`@Transactional\` on service methods that represent one use case, such as placing an order, not on controllers and not on every repository call. Keep remote calls out: a transaction that waits eight seconds for PaySetu holds a connection and row locks for eight seconds. Split the flow instead: save the order as \`PAYMENT_PENDING\`, call PaySetu with no transaction open, then record the result in a second short transaction.

Side effects that must happen only if the data committed belong in a \`@TransactionalEventListener\`, whose default phase is \`AFTER_COMMIT\` (others: \`BEFORE_COMMIT\`, \`AFTER_ROLLBACK\`, \`AFTER_COMPLETION\`). In the run, the SMS to Ananya went out after the commit and was replaced by the \`AFTER_ROLLBACK\` listener when stock reservation failed. An after-commit listener is not atomic with the commit: if the process dies between the two, the SMS is lost. For messages that must not be lost, use the transactional outbox (lesson 11.5). Finally, Spring Framework 7's \`@Retryable\` combines safely with \`@Transactional\`: the retry advice is outermost, so each attempt runs in a fresh transaction.`,
  diagrams: [
    {
      id: 'l6-5-requires-new',
      type: 'sequence',
      title: 'REQUIRES_NEW: the audit row commits, the order rolls back',
      desc:
        'The caller invokes placeThenPaymentTimesOut on the CheckoutService proxy, which begins transaction 1 on connection 1. CheckoutService persists the order and calls record on the AuditService proxy. That proxy suspends transaction 1, begins transaction 2 on a second connection, inserts the PAYMENT_ATTEMPTED audit row and commits transaction 2, then resumes transaction 1. CheckoutService then throws because PaySetu timed out, and the CheckoutService proxy rolls back transaction 1. The audit row stays; the order row is gone.',
      actors: [
        { id: 'caller', label: 'Caller', kind: 'actor' },
        { id: 'cp', label: 'Checkout proxy', kind: 'box' },
        { id: 'cs', label: 'CheckoutService', kind: 'service' },
        { id: 'ap', label: 'Audit proxy', kind: 'box' },
        { id: 'pg', label: 'PostgreSQL', kind: 'store' },
      ],
      steps: [
        { from: 'caller', to: 'cp', label: 'placeThenPaymentTimesOut()' },
        { from: 'cp', to: 'pg', label: 'begin tx 1 (connection 1)' },
        { from: 'cp', to: 'cs', label: 'invoke' },
        { from: 'cs', to: 'ap', label: 'record(PAYMENT_ATTEMPTED)' },
        { from: 'ap', to: 'pg', label: 'suspend tx 1, begin tx 2' },
        { note: 'tx 2 uses a second connection', over: ['ap', 'pg'] },
        { from: 'ap', to: 'pg', label: 'insert audit, commit tx 2' },
        { note: 'tx 1 resumed', over: ['cs', 'ap'] },
        { from: 'cs', to: 'cp', label: 'throws: PaySetu timed out', style: 'bad' },
        { from: 'cp', to: 'pg', label: 'rollback tx 1' },
        { note: 'audit row stays, order row gone', over: ['cp', 'pg'] },
      ],
    },
  ],
  example: {
    intro:
      'Two Boot 4.2.1 applications on PostgreSQL 19 with `org.springframework.orm.jpa.JpaTransactionManager` at DEBUG. The output keeps only its decisions (`[tx]` lines), what the code printed (`>>`) and the rows left afterwards. The first covers propagation and self-invocation; the second covers rollback rules, transaction-bound events, `readOnly` and `NESTED`.',
    tabs: [
      { label: 'Propagation', example: 'm06/l6-5/propagation' },
      { label: 'Rollback rules and events', example: 'm06/l6-5/rollback-rules' },
    ],
    after:
      'Match each scenario to the table. In `required-inner-fails`, the caller caught nothing yet got `UnexpectedRollbackException`, and no order was left. The two `REQUIRES_NEW` runs show "Suspending" and "Resuming" lines and opposite outcomes: the inner rollback spared the order, and the inner commit survived the outer rollback. `self-invocation` has no suspension at all. In the second run, the checked exception committed by default, `rollbackFor` changed that, the SMS listener fired only after a real commit, and both `NESTED` attempts failed with the two different messages. Use the simulator below to predict the rows left for each propagation before you step through it.',
  },
  tryIt: [
    {
      id: 'l6-5-t1',
      type: 'predict',
      prompt:
        '`placeOrder` is `@Transactional`. It saves the order, then calls `loyalty.awardPoints()` on another bean, also `@Transactional` with the default propagation, inside `try { ... } catch (RuntimeException e) { log(e); }`. `awardPoints` throws `IllegalStateException`. What does the caller of `placeOrder` see, and what is left in `orders`?',
      options: [
        { text: 'Normal return; the order is committed', correct: false, why: 'The inner interceptor marked the shared transaction rollback-only before the catch block ran.' },
        { text: '`UnexpectedRollbackException`; no order row', correct: true, why: 'Right, as in the `required-inner-fails` run: the commit attempt finds the rollback-only mark, rolls back, and Spring reports it so that nobody believes the order was saved.' },
        { text: 'Normal return; only the loyalty work is rolled back', correct: false, why: 'That needs `REQUIRES_NEW` (or a savepoint). With `REQUIRED` there is one physical transaction.' },
        { text: '`IllegalStateException` from `awardPoints`', correct: false, why: 'It was caught inside `placeOrder`; the caller sees what the commit attempt produces.' },
      ],
    },
    {
      id: 'l6-5-t2',
      type: 'fill',
      prompt: 'Make a declined UPI payment (a checked exception) roll the order back, and make the audit entry commit on its own.',
      code: `@Transactional(___ = PaymentDeclinedException.class)
public void placeOrder(OrderRequest request) throws PaymentDeclinedException { ... }

@Transactional(propagation = Propagation.___)
public void record(String orderNumber, String event) { ... }`,
      blanks: [['rollbackFor'], ['REQUIRES_NEW']],
      why: 'Checked exceptions commit by default, so `rollbackFor` adds a rule (the recorded attribute shows `-in.rasoirush.order.PaymentDeclinedException`). `REQUIRES_NEW` suspends the caller\'s transaction and commits the audit row independently.',
    },
    {
      id: 'l6-5-t3',
      type: 'design',
      prompt:
        '`placeOrder` is one `@Transactional` method that saves the order, calls PaySetu over HTTP (timeout 8 seconds) and then marks the order paid. At the IPL-final peak the HikariCP pool of 10 connections runs dry. What do you change?',
      options: [
        { text: 'Raise `maximum-pool-size` to 200.', correct: false, why: 'Each connection is a PostgreSQL backend process; 200 per instance across many pods overloads the database, and each transaction still holds row locks for up to 8 seconds.' },
        { text: 'Run the PaySetu call in a `REQUIRES_NEW` method.', correct: false, why: 'That needs a second connection while the first stays checked out, which makes exhaustion worse.' },
        { text: 'Split it: a short transaction saves the order as `PAYMENT_PENDING`, PaySetu is called with no transaction open, and a second short transaction records the result.', correct: true, why: 'Right. Connections and locks are held for milliseconds, not seconds. The pending state plus PaySetu\'s callback or a reconciliation job (lessons 11.5 and 11.6) cover a crash between the steps.' },
        { text: 'Mark `placeOrder` `readOnly = true` to save connections.', correct: false, why: 'A read-only transaction still uses a connection and now rejects the writes the method needs.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Catching an exception from a `REQUIRED` participant and expecting the outer transaction to commit.',
      fix: 'The participant already marked the transaction rollback-only. Let the exception propagate, or move the optional work into a `REQUIRES_NEW` method on another bean.',
    },
    {
      mistake: 'Assuming every exception rolls back.',
      fix: 'Checked exceptions commit by default. Add `rollbackFor`, or set `@EnableTransactionManagement(rollbackOn = RollbackOn.ALL_EXCEPTIONS)` for the application.',
    },
    {
      mistake: 'Calling a `@Transactional` method on `this` and expecting its settings to apply.',
      fix: 'Self-invocation bypasses the proxy. Put the method on another bean or use `TransactionTemplate`.',
    },
    {
      mistake: 'Annotating `private` methods, or objects created with `new`.',
      fix: 'Only Spring beans called through their proxy are transactional, and `private` or `final` methods cannot be intercepted.',
    },
    {
      mistake: 'Making HTTP calls to PaySetu or sending e-mail inside a database transaction.',
      fix: 'Keep transactions to database work only. Call remote systems between short transactions, and send notifications from an after-commit listener or the outbox.',
    },
    {
      mistake: 'Using `Propagation.NESTED` in a JPA service.',
      fix: '`JpaTransactionManager` cannot create savepoints for JPA work. Use `REQUIRES_NEW` for independent work, or a JDBC transaction manager for pure JDBC code.',
    },
  ],
  production:
    'Transaction boundaries are a design decision, so review them like an API. One use case, one short transaction, no network calls inside it; PostgreSQL shows violators as sessions `idle in transaction` in `pg_stat_activity`, and `idle_in_transaction_session_timeout` limits the damage. Size the pool for `REQUIRES_NEW`: every request that uses it needs two connections at once, so ten connections with twenty busy threads can deadlock in the pool. Many teams set `rollbackOn = ALL_EXCEPTIONS` so a checked exception can never commit half an order. Put `readOnly = true` on read paths: Hibernate skips snapshots, PostgreSQL rejects stray writes, and a routing data source can send those transactions to a replica. Boot 4.2 can also wrap the pool so that a transaction borrows its connection only at the first statement (`spring.datasource.connection-fetch=lazy`), which helps methods that often return before touching the database. Use after-commit listeners for best-effort side effects such as the Ananya SMS, and the outbox for anything that must reach Kafka. When an incident report says "the API returned 500 but the order exists", look for an exception thrown after the commit, for example in an after-commit listener or in serialising the response.',
  deeper:
    'Spring binds the current transaction\'s resources (the `EntityManagerHolder`, the JDBC `ConnectionHolder`, synchronisations) to the thread in `TransactionSynchronizationManager`; that thread-local binding is why `JdbcClient` and the repository share one connection, and why a transaction does not follow work handed to another thread. `REQUIRES_NEW` unbinds and stores those resources (`SuspendedResourcesHolder`), then rebinds them on resume. `JpaTransactionManager` overrides `shouldCommitOnGlobalRollbackOnly()` to return `true`, so it attempts the commit and lets Hibernate roll back, which is why the log says "Initiating transaction commit" immediately before `UnexpectedRollbackException`. Set `globalRollbackOnParticipationFailure = false` on the manager only if participants should be able to fail without spoiling the outer transaction, which is rarely what you want. Programmatic control is available through `TransactionTemplate` (used in the earlier examples) and `TransactionAspectSupport.currentTransactionStatus().setRollbackOnly()`. Since Spring 6.1, `TransactionExecutionListener` beans observe begin, commit and rollback for metrics.',
  interview: {
    answer:
      '`REQUIRED`, the default, joins the caller\'s transaction, so everything shares one physical transaction and one connection. If an inner `REQUIRED` method throws, it marks the whole transaction rollback-only, and if the outer method catches the exception and returns, the commit fails with `UnexpectedRollbackException`. `REQUIRES_NEW` suspends the caller\'s transaction and runs on its own connection, so it commits or rolls back independently: good for an audit row that must survive a failed order, but it needs two connections per request, so the pool must be sized for it. By default Spring rolls back only for unchecked exceptions and errors; a checked exception commits unless you add `rollbackFor`, or switch the default to all exceptions with `@EnableTransactionManagement(rollbackOn = ALL_EXCEPTIONS)`.',
    followUps: [
      {
        q: 'Why does a `@Transactional` method called on `this` not start a new transaction?',
        a: 'The transaction logic lives in a proxy around the bean. A call on `this` goes straight to the target object, so the interceptor never sees it and the method runs in whatever transaction is already active, ignoring its own settings.',
      },
      {
        q: 'Can you use `NESTED` with JPA?',
        a: 'Not with `JpaTransactionManager`. It refuses by default, and even with `nestedTransactionAllowed` the Hibernate dialect cannot create savepoints, because the persistence context cannot roll back to one. Savepoints work with JDBC transaction managers.',
      },
    ],
  },
  recall: {
    line: 'REQUIRED joins (inner failure spoils the whole transaction), REQUIRES_NEW suspends and uses a second connection, NESTED needs JDBC savepoints; unchecked exceptions roll back, checked ones commit unless rollbackFor.',
    cards: [
      { front: 'When does Spring throw `UnexpectedRollbackException`?', back: 'When an inner `REQUIRED` participant marked the shared transaction rollback-only and the outer code still tried to commit, for example after catching the exception.' },
      { front: 'Which exceptions roll back a Spring transaction by default?', back: '`RuntimeException` and `Error`. Checked exceptions commit unless a rollback rule (`rollbackFor`) or `rollbackOn = ALL_EXCEPTIONS` says otherwise.' },
      { front: 'What does `REQUIRES_NEW` cost?', back: 'A second connection and persistence context while the outer transaction stays open, so the pool must exceed concurrent threads by at least one.' },
      { front: 'What is the default phase of `@TransactionalEventListener`?', back: '`AFTER_COMMIT`: the listener runs only if the transaction committed, and not at all if there was no transaction (unless `fallbackExecution = true`).' },
    ],
  },
  quick: [
    {
      id: 'l6-5-q1',
      type: 'single',
      prompt: 'A `@Transactional` method with default settings throws a checked `PaymentDeclinedException`. What happens to its writes?',
      options: [
        { text: 'They are committed.', correct: true, why: 'The default rules roll back only for unchecked exceptions and errors, as the `checked-default` run shows.' },
        { text: 'They are rolled back.', correct: false, why: 'Only with `rollbackFor`, a matching pattern, or `rollbackOn = ALL_EXCEPTIONS`.' },
        { text: 'Spring throws `UnexpectedRollbackException`.', correct: false, why: 'That needs a rollback-only mark followed by a commit attempt.' },
      ],
    },
    {
      id: 'l6-5-q2',
      type: 'multi',
      prompt: 'Which statements about `Propagation.REQUIRES_NEW` are true? Select all that apply.',
      options: [
        { text: 'It suspends the caller\'s transaction.', correct: true, why: 'The log shows "Suspending current transaction, creating new transaction".' },
        { text: 'Its commit survives a later rollback of the caller.', correct: true, why: 'The `PAYMENT_ATTEMPTED` row stayed after PaySetu timed out.' },
        { text: 'It shares the caller\'s persistence context.', correct: false, why: 'It opens its own `EntityManager` and connection.' },
        { text: 'It works when the method is called on `this`.', correct: false, why: 'Self-invocation bypasses the proxy, so no new transaction starts.' },
      ],
    },
    {
      id: 'l6-5-q3',
      type: 'short',
      prompt: 'Which `TransactionPhase` should a listener use to send Ananya an SMS only after her order really committed?',
      accept: ['AFTER_COMMIT', 'TransactionPhase.AFTER_COMMIT', 'after commit', '/^(transactionphase\\.)?after[_ ]commit$/i'],
      answer: '`AFTER_COMMIT`, the default phase of `@TransactionalEventListener`.',
      why: 'The listener then never runs for rolled-back orders; the recorded run fired `AFTER_ROLLBACK` instead when stock reservation failed.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: transaction propagation', url: 'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/tx-propagation.html' },
    { title: 'Spring Framework reference: rolling back a declarative transaction', url: 'https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/rolling-back.html' },
    { title: 'Spring Framework reference: transaction-bound events', url: 'https://docs.spring.io/spring-framework/reference/data-access/transaction/event.html' },
  ],
};
