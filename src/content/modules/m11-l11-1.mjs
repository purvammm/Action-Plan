// Lesson 11.1 · Monolith, modular monolith or microservices
export default {
  id: 'l11-1',
  num: '11.1',
  title: 'Monolith, modular monolith or microservices',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l10-3'],
  simple:
    'A monolith is one application that you build and deploy as a whole; microservices split it into several applications that talk over the network. A modular monolith stays one deployable but keeps firm, tested walls between its features, so any one of them could become a service later. Splitting buys independent deploys and scaling, and it costs network failures, harder consistency and a lot more operations work.',
  analogy: {
    text:
      'Think of the Baner dark store. A modular monolith is one building with separate counters for dairy, vegetables and billing: the dairy clerk never opens the billing drawer, and requests pass through the counter window as slips. Microservices are separate shops along the street. Each shop can renovate or stay open late without asking the others, but every order now needs a runner between shops, and a runner can be slow, get lost, or deliver the same slip twice.',
    limit:
      'Shops on a street fail independently and visibly; services often share a database, a deploy pipeline or a slow dependency, so they fail together in ways the street picture hides.',
  },
  how: `#### Three shapes, one question

A *monolith* is one deployable unit: one build, one process type, usually one database. A *modular monolith* is still one deployable, but its features are modules with enforced boundaries, and each module owns its own tables. *Microservices* are several independently deployable services, each owning its data and talking to the others over HTTP or a broker. The useful question is not "how big is the code?" but "which parts must change, deploy and scale independently, and can we afford to operate the result?"

#### What a network hop costs

- **Latency.** An in-process method call costs nanoseconds. An HTTP call between two pods in one region typically costs 0.5 to 2 ms plus JSON serialisation (simplified: measure your own). A checkout that calls five services one after another pays it five times.
- **Partial failure.** A remote call can succeed, fail, or time out with an *unknown outcome*. The double charge in lesson 11.5 came from exactly that: the payment went through, the answer did not.
- **Consistency.** No ACID transaction spans two databases. You replace it with an outbox, idempotent consumers and sagas (lessons 11.5 and 11.6).
- **Operations.** Every service needs its own pipeline, image, configuration, dashboards, alerts and on-call runbook, and debugging needs distributed tracing (lesson 11.7).
- **Testing.** Each pair of services needs a contract (lesson 9.4), because they no longer compile together.

Peter Deutsch's *fallacies of distributed computing* name the beliefs that break: the network is reliable, latency is zero, the topology does not change.

#### What it buys

Independent deploys (catalogue ships three times a day without retesting payments), independent scaling (catalogue reads grow about fiftyfold during an IPL final; payments do not), fault isolation (only if timeouts and bulkheads exist; without them one slow service stalls its callers, as inventory-service did in M10), and freedom to use a different stack where it pays. Team autonomy is the biggest gain, and it only appears when each team owns whole services.

#### Bounded contexts and database per service

A *bounded context* is a boundary inside which a model and its words have one meaning. "Order" in order-service is lines, totals and a state machine; in delivery it is a drop-off with a slot and a rider; in payment it is an amount to collect. Boundaries drawn along contexts keep calls coarse and rare. Boundaries drawn along technical layers ("validation-service", "database-service") turn every use case into a chain of remote calls.

*Database per service* means each service owns its tables and nobody else reads or writes them; others use its API or its events. The pragmatic minimum is one schema and one database user per service in a shared PostgreSQL cluster, with grants on that schema only. Two services that share a table form a *distributed monolith*: they deploy separately, but every schema change needs both teams on the same day.

#### Conway's law

Melvin Conway observed in 1968 that organisations design systems that copy their communication structure. Turn it around: choose service boundaries that match team boundaries. A team of eight is one team, so it fits a modular monolith or a handful of services. Ten services for eight engineers means everyone is on call for everything, and most changes touch three repositories.

#### Spring Modulith 2: boundaries you can test

Spring Modulith 2.2 turns packages into modules. Each direct sub-package of the \`@SpringBootApplication\` package is an *application module*; its base package is the module's API, and its sub-packages (\`inventory.internal\`) are internal, even when their types are \`public\` because the module itself needs them. Java's \`public\` cannot say "public to my module only", so Modulith checks it instead:

- \`ApplicationModules.of(RasoiRushApplication.class).verify()\` uses ArchUnit to reject cycles between modules, references to another module's internal types, and dependencies that a module did not list in \`@ApplicationModule(allowedDependencies = ...)\` on its \`package-info.java\`.
- \`@NamedInterface("spi")\` exposes an extra package; other modules refer to it as \`"order :: spi"\`, to every named interface as \`"order :: *"\`, and to everything as \`"order :: **"\`.
- \`@ApplicationModule(type = Type.OPEN)\` relaxes the internal-type rule for legacy code you are still untangling.
- \`@ApplicationModuleTest\` starts one module only: \`STANDALONE\` (the default), \`DIRECT_DEPENDENCIES\` or \`ALL_DEPENDENCIES\`. Beans of other modules are mocked with \`@MockitoBean\`, and \`AssertablePublishedEvents\` asserts the events the module published.
- \`Documenter\` writes C4 and PlantUML component diagrams from the same model, so the architecture picture cannot drift from the code.

{{diagram:l11-1-modules}}

#### Choosing

| | Monolith | Modular monolith | Microservices |
|---|---|---|---|
| Deploy unit | one | one | one per service |
| Boundaries | conventions | \`verify()\` in every build | the network and separate data |
| Consistency | local ACID | local ACID, events between modules | outbox, sagas, idempotency |
| Operations cost | lowest | low | high: pipelines, tracing, on-call per service |
| Fits | one small team, early product | one to three teams, boundaries still moving | several teams with different deploy or scaling needs |

Start modular, and extract a module when it has a concrete reason: it scales differently, deploys on a different cadence, belongs to another team, or isolates a risky dependency such as PaySetu. Extract it with the *strangler fig* approach: the gateway routes one capability to the new service while everything else still reaches the monolith.`,
  diagrams: [
    {
      id: 'l11-1-modules',
      type: 'raw',
      title: 'Rasoi Rush as a modular monolith',
      desc:
        'One deployable application contains four modules: catalogue, order, inventory and payment. The order module calls the catalogue module for prices and the inventory module through its API, InventoryService, to reserve stock. The order module publishes an OrderPlaced event that the payment module listens to, and payment calls back into the order module API to mark the order paid, so the dependency points from payment to order only. The inventory.internal package, which holds StockLedger, is internal: a direct reference from order to it is rejected by ApplicationModules.verify().',
      svg: `<svg viewBox="0 0 640 288" xmlns="http://www.w3.org/2000/svg">
<g class="dg-group"><rect class="dg-group-box" x="4" y="4" width="632" height="210" rx="16"/><text class="dg-group-label" x="16" y="20">one deployable: rasoi-rush</text></g>
<path class="dg-edge dg-call" d="M206,62 L138,62" fill="none" marker-end="url(#ah-l11-1-modules)"/>
<g class="dg-elabel"><rect x="142.9" y="40" width="58.2" height="19" rx="5"/><text class="dg-small" x="172" y="50" text-anchor="middle" dominant-baseline="middle">priceOf</text></g>
<path class="dg-edge dg-event" d="M350,52 L444,52" fill="none" marker-end="url(#ahe-l11-1-modules)"/>
<g class="dg-elabel"><rect x="354.7" y="28" width="84.6" height="19" rx="5"/><text class="dg-small" x="397" y="38" text-anchor="middle" dominant-baseline="middle">OrderPlaced</text></g>
<path class="dg-edge dg-call" d="M446,76 L352,76" fill="none" marker-end="url(#ah-l11-1-modules)"/>
<g class="dg-elabel"><rect x="364.6" y="80" width="64.8" height="19" rx="5"/><text class="dg-small" x="397" y="90" text-anchor="middle" dominant-baseline="middle">markPaid</text></g>
<path class="dg-edge dg-call" d="M280,90 L280,138" fill="none" marker-end="url(#ah-l11-1-modules)"/>
<g class="dg-elabel"><rect x="212.9" y="104" width="58.2" height="19" rx="5"/><text class="dg-small" x="242" y="114" text-anchor="middle" dominant-baseline="middle">reserve</text></g>
<path class="dg-edge dg-call" d="M355,168 L439,168" fill="none" marker-end="url(#ah-l11-1-modules)"/>
<g class="dg-elabel"><rect x="358.0" y="144" width="78.0" height="19" rx="5"/><text class="dg-small" x="397" y="154" text-anchor="middle" dominant-baseline="middle">own module</text></g>
<path class="dg-edge dg-line" d="M521,230 L521,198" fill="none"/>
<g class="dg-node dg-service"><rect class="dg-shape" x="16" y="34" width="120" height="56" rx="14"/><text class="dg-text dg-strong" x="76" y="54.0" text-anchor="middle" dominant-baseline="middle">catalogue</text><text class="dg-sub" x="76" y="70.0" text-anchor="middle" dominant-baseline="middle">CatalogueService</text></g>
<g class="dg-node dg-service"><rect class="dg-shape" x="210" y="34" width="140" height="56" rx="14"/><text class="dg-text dg-strong" x="280" y="54.0" text-anchor="middle" dominant-baseline="middle">order</text><text class="dg-sub" x="280" y="70.0" text-anchor="middle" dominant-baseline="middle">OrderService</text></g>
<g class="dg-node dg-service"><rect class="dg-shape" x="446" y="34" width="130" height="56" rx="14"/><text class="dg-text dg-strong" x="511" y="54.0" text-anchor="middle" dominant-baseline="middle">payment</text><text class="dg-sub" x="511" y="70.0" text-anchor="middle" dominant-baseline="middle">PaymentService</text></g>
<g class="dg-node dg-service"><rect class="dg-shape" x="205" y="140" width="150" height="56" rx="14"/><text class="dg-text dg-strong" x="280" y="160.0" text-anchor="middle" dominant-baseline="middle">inventory</text><text class="dg-sub" x="280" y="176.0" text-anchor="middle" dominant-baseline="middle">InventoryService (API)</text></g>
<g class="dg-node dg-danger"><rect class="dg-shape" x="441" y="140" width="160" height="56" rx="14"/><text class="dg-text dg-strong" x="521" y="160.0" text-anchor="middle" dominant-baseline="middle">inventory.internal</text><text class="dg-sub" x="521" y="176.0" text-anchor="middle" dominant-baseline="middle">StockLedger</text></g>
<g class="dg-node dg-note"><rect class="dg-shape" x="330" y="230" width="300" height="52" rx="4"/><text class="dg-text dg-strong" x="480" y="240.0" text-anchor="middle" dominant-baseline="middle">verify() in CI rejects</text><text class="dg-sub" x="480" y="256.0" text-anchor="middle" dominant-baseline="middle">cycles, access to internals,</text><text class="dg-sub" x="480" y="272.0" text-anchor="middle" dominant-baseline="middle">undeclared dependencies</text></g>
</svg>`,
    },
  ],
  example: {
    intro:
      'One Maven project holds two versions of the same Rasoi Rush code: `tangled`, as it looked after launch week, and `modular`, after the refactoring. Three real test runs: `ApplicationModules.verify()` on each version, then an `@ApplicationModuleTest` that starts only the order module. Spring Modulith 2.2.0 on Boot 4.2.1; Boot does not manage Modulith, so the POM imports `spring-modulith-bom`.',
    tabs: [
      { label: 'verify() and a module test', example: 'm11/l11-1/modulith-verify' },
      {
        label: 'The same check with Gradle',
        illustrative: true,
        code: {
          lang: 'kotlin',
          title: 'build.gradle.kts',
          code: `dependencies {
    implementation(platform("org.springframework.modulith:spring-modulith-bom:2.2.0"))
    implementation("org.springframework.modulith:spring-modulith-starter-core")
    testImplementation("org.springframework.boot:spring-boot-starter-test")
    testImplementation("org.springframework.modulith:spring-modulith-starter-test")
}
// ./gradlew test --tests '*ModularityTests'`,
        },
        why: 'The recorded run uses Maven; this Gradle build declares the same dependencies and was not run here.',
      },
    ],
    after:
      'Run 1 failed the build with three different rules. The cycle report names every reference that forms it: a constructor parameter, a field and a method call in each direction. `catalogue` broke its own promise (`allowedDependencies = {}`) by calling inventory, and `order` reached into `inventory.internal`, reported once per reference. Nothing in the Java compiler objected to any of this. In run 2, `+` marks a module\'s exposed beans and `o` an internal one (`StockLedger`). Run 3 shows the cost of a module test: Spring started only the order module, re-pointed auto-configuration at `in.rasoirush.modular.order`, and the payment module\'s bean did not exist, so the test could only assert that `OrderPlaced` was published.',
  },
  tryIt: [
    {
      id: 'l11-1-t1',
      type: 'design',
      prompt:
        'Rasoi Rush has eight back-end engineers in one team. The product is two years old, checkout and catalogue change weekly, and PaySetu\'s SDK needs a separate audit before every upgrade. What do you propose?',
      options: [
        { text: 'Six microservices now, one per noun (catalogue, inventory, order, payment, notification, customer), each with its own database', correct: false, why: 'Eight people would own six pipelines, six on-call rotations and every cross-service change; most features would need coordinated releases. The costs arrive on day one, the benefits only with more teams.' },
        { text: 'A modular monolith with `ApplicationModules.verify()` in CI, one schema per module, events between modules, and payment extracted first if its audit cadence keeps blocking releases', correct: true, why: 'One deployable keeps local transactions and cheap operations, the verified boundaries keep the code splittable, and the extraction has a stated trigger instead of a fashion.' },
        { text: 'Keep the monolith as it is and enforce boundaries in code review', correct: false, why: 'The tangled run shows what reviews miss: a cycle and internal access that the compiler accepts. Unverified boundaries erode, and a later split becomes a rewrite.' },
        { text: 'Microservices that share one PostgreSQL schema, so data stays consistent', correct: false, why: 'Shared tables make a distributed monolith: separate deploys, but every schema change needs every team at once.' },
      ],
    },
    {
      id: 'l11-1-t2',
      type: 'fixbug',
      prompt: '`verify()` fails for this class in the `order` module. Click the line that breaks a module boundary.',
      code: `package in.rasoirush.modular.order;

import in.rasoirush.modular.catalogue.CatalogueService;
import in.rasoirush.modular.inventory.internal.StockLedger;
import org.springframework.stereotype.Service;

@Service
public class OrderService {
    private final CatalogueService catalogue;
    private final StockLedger ledger;
    // ...
}`,
      bugLines: [4],
      fix: 'Depend on the inventory module\'s API, `in.rasoirush.modular.inventory.InventoryService`, and let inventory use its own `StockLedger`. If order really needs another inventory type, inventory exposes it through a `@NamedInterface` package.',
      why: '`inventory.internal` is a sub-package of the inventory module, so every type in it is internal, even a `public` one. Line 10 is a consequence of line 4; removing the import forces the fix.',
    },
    {
      id: 'l11-1-t3',
      type: 'self',
      prompt:
        'Sketch the module map for Rasoi Rush\'s modular monolith: modules, each module\'s API, who calls whom, which interactions are events, and which module you would extract first and why. Then compare with the model.',
      checklist: [
        'Modules follow bounded contexts (catalogue, inventory, order, payment, notification), not layers.',
        'Each module has a small API package; repositories and entities stay internal.',
        'Dependencies form a directed acyclic graph; no pair of modules calls each other.',
        'Side effects after an order (payment start, SMS, loyalty) are events, not calls from order.',
        'Each module owns its tables (one schema each), and no module queries another module\'s tables.',
        'The first extraction has a concrete trigger (scaling, deploy cadence, audit, team ownership).',
      ],
      model:
        'Five modules. **catalogue** exposes `CatalogueService` (prices, product details) and depends on nothing. **inventory** exposes `InventoryService.reserve/release` and depends on nothing; `StockLedger` stays internal. **order** depends on catalogue and inventory, and publishes `OrderPlaced` and `OrderCancelled`. **payment** depends on order (it listens to `OrderPlaced` and calls `OrderService.markPaid`), so order never calls payment. **notification** depends on order only through its events. Every module has its own schema (`catalogue`, `inventory`, `orders`, `payments`), and `allowedDependencies` on each `package-info.java` makes the graph explicit. I would extract **payment** first: PaySetu integration has its own audit and release cadence, its traffic pattern differs, and isolating it limits the blast radius of a slow UPI switch. Catalogue would be next, when IPL-final read traffic needs separate scaling.',
    },
  ],
  mistakes: [
    {
      mistake: 'Splitting by technical layer: a validation service, a pricing-rules service, a "database service".',
      fix: 'Split along bounded contexts, so one use case lives mostly inside one service. Layer splits turn every request into a chain of remote calls with no team that owns the outcome.',
    },
    {
      mistake: 'Letting a second service read the first one\'s tables "only for a report".',
      fix: 'Give each service its own schema and database user. Reporting reads events or a replica built from them, so the owning team can change its tables.',
    },
    {
      mistake: 'Choosing microservices for a small team because large companies use them.',
      fix: 'Count the costs per service (pipeline, on-call, dashboards, contracts) against the team\'s size. Start with a modular monolith and extract with a named reason.',
    },
    {
      mistake: 'Trusting package names to protect internals: `public` types in `internal` packages get used anyway.',
      fix: 'Run `ApplicationModules.of(App.class).verify()` as a unit test in every build, so a forbidden reference fails CI like a compile error.',
    },
    {
      mistake: 'Breaking a cycle between modules by annotating a constructor parameter with `@Lazy`.',
      fix: '`@Lazy` hides the cycle from Spring, not from the design (the tangled run used it and `verify()` still failed). Invert one direction with an event, or move the shared concept into the module that owns it.',
    },
  ],
  production:
    'Teams that run modular monoliths well make the boundaries mechanical. `verify()` is a unit test, so a forbidden reference fails the pull request; each module owns a PostgreSQL schema and a Flyway location, so its tables can move with it; and integration between modules uses events, so extracting a module later means pointing the same events at Kafka (lesson 11.2). The usual triggers for extraction are concrete: a module needs a different scaling profile (catalogue reads at the IPL final), a different release cadence or audit (PaySetu integration), a separate team, or isolation from a risky dependency. Each extraction then adds real cost: a pipeline, an image, health probes, dashboards, alerts, an on-call rotation, a contract test and tracing across the new hop. On the database side, a shared cluster with per-service schemas and credentials is a sound start; separate clusters come when load or blast radius demands them. Security improves with separation (payment credentials live in one service), but so does the attack surface: every new hop needs authentication, as lesson 8.4 showed with client credentials.',
  deeper:
    'Modulith builds its model with ArchUnit, so `ApplicationModules.of(App.class, JavaClass.Predicates.resideInAPackage("..legacy.."))` can exclude code you are not ready to check, and `detectViolations().filter(...)` lets you accept known violations while blocking new ones, a useful ratchet for a legacy migration. `spring.modulith.detection-strategy=explicitly-annotated` limits modules to packages annotated with `@ApplicationModule`; nested modules (since 1.3) govern structure inside a large module. Java\'s module system (JPMS) could enforce visibility at compile time, but it needs `module-info.java` per Maven module and fights with reflection-heavy frameworks; Modulith gives most of the benefit inside one artefact. With `spring-modulith-observability` on the classpath, each call that crosses a module boundary becomes a span, so a trace (lesson 11.7) shows module interactions before any service exists. Conway\'s argument also works in reverse during reorganisations: if two teams must change one module together every sprint, the boundary or the teams are wrong.',
  interview: {
    answer:
      'For a team of eight I\'d start with a modular monolith, not microservices. Eight people is one team, and microservices charge a fixed cost per service: a pipeline, dashboards, on-call, contract tests, tracing, and no local transactions, so we\'d need outboxes and sagas everywhere. A modular monolith keeps one deployable and ACID inside it, while Spring Modulith\'s `verify()` runs in CI and rejects cycles and access to another module\'s internals. Each module owns its schema and talks to others through an API or events. Then I extract a module only for a concrete reason: payment, because PaySetu\'s audit and release cadence differ, or catalogue when IPL traffic needs separate scaling. Boundaries follow bounded contexts, and per Conway\'s law they should match team ownership.',
    followUps: [
      {
        q: 'How do you extract a module into a service without a big-bang rewrite?',
        a: 'Strangler fig: the module already has an API and events, so I deploy it as a service with its own schema copy, switch the gateway route or the client for that capability, publish the same events to Kafka, migrate its data, and delete the in-process path once traffic has moved.',
      },
      {
        q: 'What stops a modular monolith from becoming a big ball of mud?',
        a: 'Mechanical checks: `verify()` as a unit test, `allowedDependencies` per module, internal sub-packages, one schema per module, and module tests that start one module alone. Reviews alone miss what the recorded tangled run showed.',
      },
    ],
  },
  recall: {
    line: 'Distribution costs latency, partial failure, no cross-service ACID and per-service operations; start with a modular monolith whose boundaries verify() enforces, and extract for a named reason.',
    cards: [
      { front: 'What does Spring Modulith\'s `ApplicationModules.verify()` reject?', back: 'Cycles between modules, references to another module\'s internal types (its sub-packages), and dependencies a module did not declare in `@ApplicationModule(allowedDependencies = ...)`.' },
      { front: 'Which packages does Spring Modulith treat as application modules by default?', back: 'Each direct sub-package of the package holding the `@SpringBootApplication` class. A module\'s base package is its API; its sub-packages are internal unless exposed with `@NamedInterface`.' },
      { front: 'What is a distributed monolith?', back: 'Services that deploy separately but share tables or must release together, so you pay the costs of distribution and keep the coupling of a monolith.' },
      { front: 'What does `@ApplicationModuleTest` start by default?', back: 'Only the module of the test\'s package (`BootstrapMode.STANDALONE`); beans of other modules must be mocked, for example with `@MockitoBean`.' },
    ],
  },
  quick: [
    {
      id: 'l11-1-q1',
      type: 'single',
      prompt: 'In the recorded tangled run, `PaymentService` took `@Lazy OrderService` in its constructor. What did `verify()` report?',
      options: [
        { text: 'A cycle between the order and payment modules, listing the constructor, field and method references', correct: true, why: '`@Lazy` only delays bean creation; the type references still form a cycle in the module graph.' },
        { text: 'Nothing: `@Lazy` breaks the cycle', correct: false, why: 'It breaks Spring\'s creation-time cycle, not the design-time dependency that ArchUnit sees.' },
        { text: 'A `BeanCurrentlyInCreationException`', correct: false, why: 'That is a container error at start-up; `verify()` analyses types without starting a context.' },
      ],
    },
    {
      id: 'l11-1-q2',
      type: 'multi',
      prompt: 'Which are real costs of moving from one deployable to five services? Select all that apply.',
      options: [
        { text: 'Remote calls that can time out with an unknown outcome', correct: true, why: 'Partial failure is the defining new failure mode; it caused the double charge in lesson 11.5.' },
        { text: 'No ACID transaction across the services\' databases', correct: true, why: 'Consistency moves to outboxes, idempotent consumers and sagas.' },
        { text: 'A pipeline, dashboards and on-call per service', correct: true, why: 'Operations cost grows with the number of deployables, not with the number of features.' },
        { text: 'Slower compilation of each service', correct: false, why: 'Each service usually builds faster; build time is not where the cost lies.' },
      ],
    },
    {
      id: 'l11-1-q3',
      type: 'short',
      prompt: 'Which annotation, placed on a `package-info.java`, exposes an extra package of a Spring Modulith module to other modules?',
      accept: ['@NamedInterface', 'NamedInterface', '/^@?namedinterface(\\(.*\\))?$/i'],
      answer: '`@NamedInterface("spi")`; other modules then depend on it as `"order :: spi"`.',
      why: 'By default only the base package is the module\'s API; a named interface adds more packages deliberately instead of opening the whole module.',
    },
  ],
  refs: [
    { title: 'Spring Modulith reference: fundamentals', url: 'https://docs.spring.io/spring-modulith/reference/fundamentals.html' },
    { title: 'Spring Modulith reference: verifying application module structure', url: 'https://docs.spring.io/spring-modulith/reference/verification.html' },
    { title: 'Spring Modulith reference: integration testing application modules', url: 'https://docs.spring.io/spring-modulith/reference/testing.html' },
  ],
};
