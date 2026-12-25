// Lesson 2.2 · Scopes, lifecycle and events
export default {
  id: 'l2-2',
  num: '2.2',
  title: 'Scopes, lifecycle and events',
  minutes: 60,
  label: 'Core',
  prereqs: ['l2-1'],
  widget: 'bean-lifecycle',
  simple:
    'A bean\'s scope says how many instances the container makes: one shared instance (singleton, the default) or a new one for every lookup (prototype). Each singleton goes through a fixed life: it is built, its dependencies are injected, its start-up methods run, and it may be wrapped in a proxy before anyone receives it; at shutdown its clean-up methods run in reverse order. Beans can also talk through events, which by default run at once in the caller\'s thread, or only after a database transaction commits.',
  analogy: {
    text:
      'A Rasoi Rush dark store opens the same way every morning. Staff arrive and collect their equipment, each runs a quick check, and only when everybody is ready does the manager raise the shutter; at closing time the shutter comes down first, then the staff tidy up and leave. The store has one shared weighing scale, but every order gets a fresh paper pick list. When a packer calls out "order packed", everyone nearby reacts at once, whereas the "on its way" SMS goes out only after the cashier has closed the bill.',
    limit:
      'The analogy breaks at timing: real staff work in parallel, while Spring by default builds singletons one at a time on the start-up thread and runs an ordinary event listener inside the caller\'s own method call.',
  },
  how: `#### Singleton and prototype

A *scope* decides how many instances of a bean the container creates and how long they live.

| Scope | Instances | Destroy callbacks | Typical use |
|---|---|---|---|
| \`singleton\` (default) | one per container | yes, when the context closes | stateless services, clients, repositories |
| \`prototype\` | a new one for every injection or \`getBean\` | never: the caller owns it | stateful helpers, such as a pick list being filled |
| \`request\`, \`session\` | one per HTTP request or session (web contexts only) | at the end of the request or session | per-request data, used sparingly |

"Singleton" means one per container, not one per JVM: two contexts hold two instances. Every request thread shares a singleton, so it must keep no per-order state in its fields.

#### A prototype inside a singleton

A dependency is injected once, when the singleton is built. If that dependency is a prototype, the singleton keeps the same instance for ever and the scope has no effect. In the recorded run \`SharedListStation\` held \`PickList#1\`, and Rohan's Bengaluru order came out with Ananya's Pune SKUs in it. There are three fixes:

- Ask the container each time: inject \`ObjectProvider<PickList>\` and call \`getObject()\` per order.
- Method injection: an abstract method annotated \`@Lookup\`, which Spring implements in a CGLIB subclass (\`LookupStation$$SpringCGLIB$$0\`).
- A scoped proxy, \`@Scope(value = "prototype", proxyMode = ScopedProxyMode.TARGET_CLASS)\`. Beware: the proxy fetches a new target for *every method call*, so \`add\` and \`describe\` each met a fresh \`PickList\` and the recorded list came back empty. Scoped proxies suit request and session scope, where one target lives for the whole request.

Often the best fix is not to make the object a bean at all: a pick list is per-order data, and \`new PickList()\` inside the method is enough.

#### The lifecycle of a singleton

{{diagram:l2-2-lifecycle}}

The recorded run logged every callback of one bean, \`stockCache\`:

1. Definitions are registered and \`BeanFactoryPostProcessor\`s run. They edit definitions, never instances: the first line counted 15 definitions while \`stockCache\` did not exist yet.
2. The constructor runs, receiving its constructor-injected dependencies.
3. Field and setter injection (\`@Autowired setStoreCode\`), then *Aware* callbacks such as \`setBeanName\`.
4. Each \`BeanPostProcessor\`'s \`postProcessBeforeInitialization\`. \`@PostConstruct\` is run by one of them, \`CommonAnnotationBeanPostProcessor\`, which is why it is the first init method.
5. \`InitializingBean.afterPropertiesSet()\`, then the \`initMethod\` from \`@Bean(initMethod = "connect")\`.
6. Each \`postProcessAfterInitialization\`. AOP proxies are created here: the tracing post-processor saw a plain \`StockCache\` before initialisation and \`StockCache$$SpringCGLIB$$0\` after it, because the auto-proxy creator is ordered first.
7. Once every singleton exists: \`SmartInitializingSingleton.afterSingletonsInstantiated()\`, then \`SmartLifecycle.start()\`, then \`ContextRefreshedEvent\`.

On \`close()\` the order reverses: \`ContextClosedEvent\`, \`SmartLifecycle.stop()\`, then \`@PreDestroy\`, \`DisposableBean.destroy()\` and the \`destroyMethod\`. A prototype goes through steps 2 to 6 on every lookup and gets no destroy callbacks. Two consequences matter. Other beans receive the proxy from step 6. And \`@PostConstruct\` runs on the raw object before that proxy exists, so a \`@Transactional\` method called from it runs without a transaction.

#### Post-processors

A \`BeanFactoryPostProcessor\` changes definitions before any bean exists; \`PropertySourcesPlaceholderConfigurer\` resolves \`\${...}\` placeholders this way. A \`BeanPostProcessor\` sees each new instance and may replace it, which is how \`@Autowired\`, \`@PostConstruct\`, \`@Async\` and AOP proxies work. Post-processors must exist before ordinary beans, so declare their \`@Bean\` methods \`static\`. Otherwise the configuration class is created early, and Spring warns that its beans are "not eligible for getting processed by all BeanPostProcessors (for example: not eligible for auto-proxying)".

#### \`SmartLifecycle\`: start last, stop first

Use \`SmartLifecycle\` for work that should run only while the whole application is ready, such as a stock-sync poller or a message consumer. \`start()\` runs after every singleton is initialised. Beans start in ascending \`getPhase()\` order and stop in descending order; the default phase is \`Integer.MAX_VALUE\`, so by default they start last and stop first. \`stop(Runnable callback)\` lets a bean finish in-flight work: plain Spring waits up to 10 seconds per phase (since 6.2), Boot 30 seconds (\`spring.lifecycle.timeout-per-shutdown-phase\`).

#### Circular dependencies

When \`OrderService\` needs \`InventoryService\` in its constructor and \`InventoryService\` needs \`OrderService\`, neither can be built first, and start-up fails with \`BeanCurrentlyInCreationException\`. With field injection, plain Spring resolves the cycle by handing out an *early reference* to the half-built bean (\`desk.stock.orders is the same OrderDesk: true\`). Boot switches that off with \`spring.main.allow-circular-references=false\` (since Boot 2.6), so the same code fails there. \`@Lazy\` on one constructor parameter works, because it injects a proxy that resolves later, but the real fix is design: move the shared logic into a third bean, or let one side publish an event.

#### Events

\`ApplicationEventPublisher.publishEvent(new OrderPlaced(...))\` delivers any object to every matching \`@EventListener\` method. Delivery is synchronous: the listener runs in the caller's thread and transaction before \`publishEvent\` returns, and its exceptions reach the caller.

| Listener | When it runs | With no transaction active |
|---|---|---|
| \`@EventListener\` | at once, in the publisher's thread and transaction | runs |
| \`@TransactionalEventListener\` (default phase \`AFTER_COMMIT\`) | after a successful commit, still in that thread | skipped, unless \`fallbackExecution = true\` |
| \`@TransactionalEventListener(phase = AFTER_ROLLBACK)\` | after a rollback | skipped |
| \`@EventListener\` with \`@Async\` | on an executor thread | runs; exceptions go to the async handler |

An after-commit listener is not atomic with the commit: if the process dies in between, Ananya never gets her SMS. Messages that must not be lost go through the outbox ([lesson 11.5](#/learn/m11/l11-5)).`,
  diagrams: [
    {
      id: 'l2-2-lifecycle',
      type: 'layers',
      title: 'The life of a singleton bean',
      desc:
        'Eight stages from top to bottom. One: bean definitions are registered. Two: BeanFactoryPostProcessors edit definitions while no bean exists. Three: the constructor runs with constructor injection. Four: field and setter injection, then Aware callbacks such as setBeanName. Five: initialisation, in the order BeanPostProcessor before-initialisation, @PostConstruct, afterPropertiesSet, custom init method. Six: BeanPostProcessor after-initialisation, where AOP proxies for @Transactional, @Async and aspects are created; other beans receive this proxy. Seven: ready, with SmartInitializingSingleton, SmartLifecycle start and ContextRefreshedEvent. Eight: on close, ContextClosedEvent, SmartLifecycle stop, @PreDestroy, DisposableBean destroy and the custom destroy method.',
      layers: [
        { label: '1. Register bean definitions', sub: 'scan, @Bean, BeanRegistrar', kind: 'muted' },
        { label: '2. BeanFactoryPostProcessors', sub: 'edit definitions; no beans exist yet', kind: 'box' },
        { label: '3. Construct', sub: 'constructor injection', kind: 'box' },
        { label: '4. Field and setter injection, Aware callbacks', sub: '@Autowired setters, setBeanName', kind: 'box' },
        { label: '5. Initialise', sub: 'in order: BPP before-init, @PostConstruct, afterPropertiesSet, initMethod', kind: 'box' },
        { label: '6. BPP after-init: proxies created here', sub: '@Transactional, @Async, aspects; others receive the proxy', kind: 'accent' },
        { label: '7. Ready', sub: 'in order: SmartInitializingSingleton, SmartLifecycle.start, ContextRefreshedEvent', kind: 'box' },
        { label: '8. Close', sub: 'in order: ContextClosedEvent, stop, @PreDestroy, destroy, destroyMethod', kind: 'danger' },
      ],
      caption: 'Prototypes repeat steps 3 to 6 on every lookup and skip step 8.',
    },
  ],
  example: {
    intro:
      'Four plain Spring Framework 7.1.1 programs. The first logs every lifecycle callback of one bean, including the moment a proxy replaces it. The second puts a prototype inside a singleton and tries three fixes. The third builds circular dependencies with and without Boot\'s default. The fourth publishes an `OrderPlaced` event inside real PostgreSQL 19 transactions and checks, over a second connection, whether the order row is visible yet.',
    tabs: [
      { label: 'Lifecycle order', example: 'm02/l2-2/lifecycle' },
      { label: 'Prototype in a singleton', example: 'm02/l2-2/scopes' },
      { label: 'Circular dependencies', example: 'm02/l2-2/cycles' },
      { label: 'Events and transactions', example: 'm02/l2-2/events' },
    ],
    after:
      'In the lifecycle run, line 9 is the one to remember: the object the container hands out (`StockCache$$SpringCGLIB$$0`) is not the one it constructed in line 2, and the advice in line 13 ran because callers hold that proxy. In the scopes run, `PickList#1` collected both orders\' SKUs; the provider and `@Lookup` fixes created a fresh list per order, and the scoped proxy created one per method call, which is why its list came back empty. In the cycles run, only the field cycle under plain Spring\'s default started. In the events run, compare `row visible to others=false` inside the transaction with `true` after the commit, and notice that the import without a transaction sent no SMS. Use the simulator below to put the lifecycle log lines in order yourself before stepping through the real sequence.',
  },
  tryIt: [
    {
      id: 'l2-2-t1',
      type: 'order',
      prompt: 'A singleton has an `@Autowired` setter, `@PostConstruct`, `InitializingBean`, an `initMethod`, an aspect that advises it, and it implements `BeanNameAware` and `SmartLifecycle`. Put the callbacks in the order Spring calls them.',
      items: [
        'Constructor, with constructor injection',
        '`@Autowired` setter injection',
        '`setBeanName(...)`',
        '`@PostConstruct` method',
        '`afterPropertiesSet()`',
        '`@Bean(initMethod = ...)` method',
        'Proxy created in `postProcessAfterInitialization`',
        '`SmartLifecycle.start()`',
      ],
      why: 'Construction and injection come first, then Aware callbacks, then the three init methods in a fixed order (annotation, interface, declared method), then the after-initialisation post-processors that may swap in a proxy. `start()` waits until every singleton exists. The recorded lifecycle run logged exactly this sequence.',
    },
    {
      id: 'l2-2-t2',
      type: 'predict',
      prompt:
        '`PriceService` is a singleton. Its `@PostConstruct` method calls its own `@Transactional` method `loadPrices()`, which reads prices from PostgreSQL and writes an audit row. What happens?',
      options: [
        { text: '`loadPrices()` runs without a transaction', correct: true, why: 'Right. `@PostConstruct` runs in step 4 on the raw object, before step 6 creates the proxy, and the call goes to `this` anyway. Each statement autocommits on its own. Run such work from `SmartInitializingSingleton` or a Boot `ApplicationReadyEvent` listener that calls through the proxy, or use a `TransactionTemplate`.' },
        { text: '`loadPrices()` runs in a transaction because it is annotated', correct: false, why: 'The annotation does nothing by itself; the proxy interprets it, and no proxy is involved in this call.' },
        { text: 'Start-up fails because the proxy does not exist yet', correct: false, why: 'Nothing checks for it. The call bypasses the transaction, which is why this bug survives code review.' },
        { text: 'Spring delays `@PostConstruct` until the proxy is ready', correct: false, why: 'The order is fixed: init callbacks always run before `postProcessAfterInitialization`.' },
      ],
    },
    {
      id: 'l2-2-t3',
      type: 'fixbug',
      prompt:
        'After a "small optimisation", Rohan\'s order shows SKUs from Ananya\'s order again. `PickList` is still a prototype bean. Click the line that causes it.',
      code: `@Component
class PackingStation {
    private final ObjectProvider<PickList> pickLists;
    private PickList current;

    PackingStation(ObjectProvider<PickList> pickLists) { this.pickLists = pickLists; }

    String pack(String orderId, List<String> skus) {
        if (current == null) current = pickLists.getObject();
        skus.forEach(current::add);
        return orderId + " -> " + current.describe();
    }
}`,
      bugLines: [9],
      fix: 'Use a local variable: `PickList pickList = pickLists.getObject();` and remove the `current` field. Each call then gets its own prototype instance.',
      why: 'Caching the prototype in a field of a singleton recreates the original bug, and it adds a data race, because every request thread shares that field.',
    },
  ],
  mistakes: [
    {
      mistake: 'Keeping per-order or per-request state in fields of a singleton, such as `private Order current;`.',
      fix: 'Keep that state in local variables and method parameters. A singleton is shared by every request thread at once.',
    },
    {
      mistake: 'Injecting a prototype into a singleton and expecting a new instance per use.',
      fix: 'Call `ObjectProvider.getObject()` per use, declare a `@Lookup` method, or create the object with `new` when it needs no injection.',
    },
    {
      mistake: 'Calling `@Transactional` or `@Async` methods from `@PostConstruct`.',
      fix: 'The proxy does not exist yet. Do start-up work from `SmartInitializingSingleton`, a Boot `ApplicationReadyEvent` listener, or with a `TransactionTemplate`.',
    },
    {
      mistake: 'Declaring a `BeanPostProcessor` with a non-static `@Bean` method, or making it depend on business beans.',
      fix: 'Make the `@Bean` method `static` and keep post-processors free of business dependencies; otherwise those beans are created early and miss auto-proxying.',
    },
    {
      mistake: 'Fixing a constructor cycle with field injection or `spring.main.allow-circular-references=true`.',
      fix: 'Break the cycle: move the shared logic into a third bean or publish an event. Use `@Lazy` on one parameter only as a stopgap.',
    },
    {
      mistake: 'Sending the SMS from a plain `@EventListener` while the order transaction is still open.',
      fix: 'Use `@TransactionalEventListener` so it runs after commit, remember that it is skipped when no transaction is active, and use the outbox for messages that must never be lost.',
    },
  ],
  production:
    'Three lifecycle facts matter on call. Start-up: everything in `@PostConstruct` and `afterPropertiesSet` delays readiness, and an exception there fails the pod, so keep remote calls out of them or give them short timeouts; Kubernetes sends traffic only after the readiness probe passes (lesson 3.5). Shutdown: on a rolling deploy the pod receives `SIGTERM`, Boot\'s graceful shutdown stops taking requests, and `SmartLifecycle` beans stop in phase order within `spring.lifecycle.timeout-per-shutdown-phase` (30 seconds by default), so a consumer that ignores `stop()` loses or repeats in-flight work. `kill -9` and an `OOMKilled` container skip every destroy callback, so never rely on `@PreDestroy` to save data. Events: synchronous listeners add their time to the request, and an after-commit listener that calls an SMS gateway still runs in the request thread, so a slow gateway slows checkout. Mark such listeners `@Async` with a bounded executor, or use the outbox when the message must not be lost. Finally, avoid `spring.main.lazy-initialization=true` in production: it shortens start-up but moves wiring errors and first-call latency onto live traffic.',
  deeper:
    'Early references are how plain Spring survives field cycles. `DefaultSingletonBeanRegistry` keeps three maps: `singletonObjects` (finished beans), `earlySingletonObjects` (half-built beans already handed out) and `singletonFactories` (lambdas that produce an early reference). After construction and before injection, `doCreateBean` registers a factory that calls each `SmartInstantiationAwareBeanPostProcessor.getEarlyBeanReference`, so the auto-proxy creator can hand out the proxy early and the cycle partner does not keep the raw object. If a later post-processor still wraps the bean differently, start-up fails with a message about a bean "injected into other beans in its raw version as part of a circular reference". Events go through `SimpleApplicationEventMulticaster`; giving it a task executor makes every listener asynchronous, which is rarely what you want, so prefer `@Async` per listener. `@TransactionalEventListener` registers a `TransactionSynchronization` and is skipped, logged at DEBUG as "No transaction is active - skipping", when there is none. During `AFTER_COMMIT` the connection is still bound to the thread but the commit is over, so any write there needs `REQUIRES_NEW`. Since 6.2, `@Bean(bootstrap = Bootstrap.BACKGROUND)` can initialise a slow singleton on a background thread.',
  interview: {
    answer:
      'For a singleton, Spring first registers all bean definitions and runs the `BeanFactoryPostProcessor`s, which can still change them. Then, bean by bean, it calls the constructor with the dependencies, does any field or setter injection and the Aware callbacks, and runs the `BeanPostProcessor`s around initialisation: `@PostConstruct`, then `afterPropertiesSet`, then a custom init method. In `postProcessAfterInitialization` the AOP infrastructure may replace the bean with a proxy, and that proxy is what other beans get injected. When every singleton exists, `SmartLifecycle` beans start in phase order and the context publishes `ContextRefreshedEvent`. Shutdown runs in reverse: lifecycle beans stop, then `@PreDestroy` and the destroy methods run. Prototypes get no destroy callbacks.',
    followUps: [
      {
        q: 'How do you use a prototype bean from a singleton?',
        a: 'Inject `ObjectProvider<T>` and call `getObject()` each time, or declare a `@Lookup` method. Plain injection happens once, so the singleton would keep one instance for ever. Often a plain `new` is better than a prototype bean.',
      },
      {
        q: 'When does a `@TransactionalEventListener` run, and when does it not run at all?',
        a: 'By default after the surrounding transaction commits, in the same thread. It does not run if the transaction rolls back (that needs `AFTER_ROLLBACK`) or if no transaction is active, unless `fallbackExecution = true`.',
      },
    ],
  },
  recall: {
    line: 'Singleton: one per context; prototype: one per lookup. Construct, inject, @PostConstruct, afterPropertiesSet, initMethod, proxy, start; plain listeners run in the caller\'s transaction, transactional ones after commit.',
    cards: [
      { front: 'In which lifecycle step does Spring create AOP proxies, and why does it matter?', back: 'In `postProcessAfterInitialization`, after every init method. Other beans receive the proxy, but `@PostConstruct` ran on the raw object, so `@Transactional` and `@Async` do not apply there.' },
      { front: 'What happens when a prototype bean is injected into a singleton?', back: 'It is injected once, so the singleton shares one instance for ever. Use `ObjectProvider.getObject()` or a `@Lookup` method to get a new one per use.' },
      { front: 'How does Boot treat circular references differently from plain Spring?', back: 'Boot sets `spring.main.allow-circular-references=false` (since 2.6), so even field-injection cycles fail with `BeanCurrentlyInCreationException`. Plain Spring resolves them with early references.' },
      { front: 'What is the default phase of `@TransactionalEventListener`, and what happens without a transaction?', back: '`AFTER_COMMIT`. With no active transaction the listener is skipped, unless `fallbackExecution = true`.' },
    ],
  },
  quick: [
    {
      id: 'l2-2-q1',
      type: 'single',
      prompt: 'A singleton has `@PostConstruct`, `afterPropertiesSet()` and `@Bean(initMethod = "connect")`. Which runs first?',
      options: [
        { text: 'The `@PostConstruct` method', correct: true, why: 'It is run by `CommonAnnotationBeanPostProcessor` in the before-initialisation step, ahead of the interface and declared init methods.' },
        { text: '`afterPropertiesSet()`', correct: false, why: 'It runs second, after the annotated method.' },
        { text: '`connect()`', correct: false, why: 'The declared init method always runs last of the three.' },
        { text: 'They run in an unspecified order', correct: false, why: 'The order is fixed and was recorded: annotation, interface, declared method.' },
      ],
    },
    {
      id: 'l2-2-q2',
      type: 'multi',
      prompt: 'Which statements about a plain `@EventListener` method are true by default? Select all that apply.',
      options: [
        { text: 'It runs in the publisher\'s thread before `publishEvent` returns.', correct: true, why: 'The default multicaster has no executor, so delivery is a direct method call.' },
        { text: 'It runs inside the publisher\'s transaction.', correct: true, why: 'The recorded audit listener printed `in-tx=true` while other connections could not see the row yet.' },
        { text: 'An exception it throws reaches the publisher.', correct: true, why: 'Being a direct call, its exception propagates, and inside a transaction it causes a rollback.' },
        { text: 'It runs only after the transaction commits.', correct: false, why: 'That is `@TransactionalEventListener` with its default `AFTER_COMMIT` phase.' },
        { text: 'It runs on a separate thread pool.', correct: false, why: 'Only with `@Async`, or a task executor set on the multicaster.' },
      ],
    },
    {
      id: 'l2-2-q3',
      type: 'short',
      prompt: 'Which Boot property, `false` by default since Boot 2.6, would let field-injection cycles start again?',
      accept: ['spring.main.allow-circular-references', '/^spring\\.main\\.allow-circular-references(=true)?$/i'],
      answer: '`spring.main.allow-circular-references`. Leave it `false` and break the cycle instead.',
      why: 'Plain Spring allows such cycles by default, which is why the recorded field cycle started there but failed with Boot\'s setting.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: Bean scopes', url: 'https://docs.spring.io/spring-framework/reference/core/beans/factory-scopes.html' },
    { title: 'Spring Framework reference: Lifecycle callbacks and Aware interfaces', url: 'https://docs.spring.io/spring-framework/reference/core/beans/factory-nature.html' },
    { title: 'Spring Framework reference: Transaction-bound events', url: 'https://docs.spring.io/spring-framework/reference/data-access/transaction/event.html' },
  ],
};
