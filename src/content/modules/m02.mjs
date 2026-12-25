// M2 · Spring core: the container, configuration and proxies
// Each lesson lives in its own file (m02-l2-1.mjs ... m02-l2-4.mjs); this file
// holds the module-level fields and imports the lessons in syllabus order.
import l2_1 from './m02-l2-1.mjs';
import l2_2 from './m02-l2-2.mjs';
import l2_3 from './m02-l2-3.mjs';
import l2_4 from './m02-l2-4.mjs';

const quiz = [
  {
    id: 'm02-q01',
    type: 'single',
    prompt: 'Start-up fails with `NoSuchBeanDefinitionException` for a `@Service` in `in.rasoirush.checkout.web`. The only configuration class, with a bare `@ComponentScan`, is in `in.rasoirush.checkout.config`. What is wrong?',
    options: [
      { text: 'The scan covers `in.rasoirush.checkout.config` and its sub-packages only, so the sibling package `web` is never scanned.', correct: true, why: 'A bare `@ComponentScan` starts at the package of the annotated class. Move the configuration class up to `in.rasoirush.checkout`, or name the packages with `basePackageClasses`.' },
      { text: 'A `@Service` needs `@Autowired` on its constructor.', correct: false, why: 'A single constructor is used automatically since Spring 4.3; `@Autowired` only picks one of several constructors.' },
      { text: 'The class needs `@Component` as well as `@Service`.', correct: false, why: '`@Service` is meta-annotated with `@Component`, so scanning already recognises it.' },
      { text: 'Component scanning only works with Spring Boot.', correct: false, why: 'Scanning is a Framework feature; the recorded wiring run used it with plain Spring.' },
    ],
  },
  {
    id: 'm02-q02',
    type: 'multi',
    prompt: 'Which statements about `@Configuration(proxyBeanMethods = false)` are true? Select all that apply.',
    options: [
      { text: 'The configuration class is not subclassed with CGLIB.', correct: true, why: 'The recorded lite configuration bean was `LiteStoreConfig` itself, not a `$$SpringCGLIB$$` subclass.' },
      { text: 'Calling one `@Bean` method from another creates a new object.', correct: true, why: 'Nothing intercepts the call; the recorded run printed `slaTimer uses the Clock bean: false`.' },
      { text: 'Boot\'s own auto-configuration classes use it.', correct: true, why: 'It avoids class generation at start-up and suits AOT; dependencies arrive as method parameters.' },
      { text: '`@Bean` methods can no longer declare parameters.', correct: false, why: 'Parameters are exactly how lite mode receives other beans, as `injectedSlaTimer(Clock clock)` did.' },
      { text: 'Every bean defined in the class becomes a prototype.', correct: false, why: 'Scope is unchanged; only direct method calls between `@Bean` methods behave differently.' },
    ],
  },
  {
    id: 'm02-q03',
    type: 'match',
    prompt: 'Match each start-up failure to its cause.',
    pairs: [
      { left: '`NoUniqueBeanDefinitionException`', right: 'Two candidates, no `@Primary` and no matching parameter name' },
      { left: '`NoSuchBeanDefinitionException`', right: 'No candidate at all for a required dependency' },
      { left: '`BeanCurrentlyInCreationException`', right: 'Two constructors that need each other' },
      { left: '"Could not resolve placeholder"', right: 'An `@Value` key that no source has and that has no default' },
      { left: '"Binding to target ... failed"', right: 'A `@Validated` properties record with an invalid value' },
    ],
    why: 'Each failure names a different stage: candidate resolution, creation order, placeholder resolution and Boot\'s binder. All of them stop start-up, which is the point: the deployment fails before a customer request does.',
  },
  {
    id: 'm02-q04',
    type: 'single',
    prompt: 'A singleton `PackingStation` takes a prototype `PickList` as a constructor parameter. It packs Ananya\'s order and then Rohan\'s. How many `PickList` instances did it use?',
    options: [
      { text: 'One, shared by both orders', correct: true, why: 'Injection happens once, when the singleton is built; the recorded `SharedListStation` put both orders\' SKUs into `PickList#1`.' },
      { text: 'Two, one per order', correct: false, why: 'That needs `ObjectProvider.getObject()` or a `@Lookup` method per order.' },
      { text: 'A new one for every method call', correct: false, why: 'That is the behaviour of a scoped proxy around a prototype, which is why its recorded list came back empty.' },
      { text: 'None: a singleton cannot depend on a prototype', correct: false, why: 'It can; the dependency stops behaving like a prototype.' },
    ],
  },
  {
    id: 'm02-q05',
    type: 'order',
    prompt: 'A context with an advised singleton that implements `SmartLifecycle` is started and then closed. Put these steps in order.',
    items: [
      '`BeanFactoryPostProcessor` runs',
      'The singleton\'s constructor runs',
      'Its `@PostConstruct` method runs',
      'A proxy replaces it after initialisation',
      '`SmartLifecycle.start()`',
      '`ContextRefreshedEvent` is published',
      '`ContextClosedEvent` is published',
      'Its `@PreDestroy` method runs',
    ],
    why: 'Definitions are edited before any bean exists; each bean is then built, initialised and possibly wrapped; lifecycle beans start once every singleton exists; and on close the event comes first, then lifecycle stop, then destroy callbacks. The recorded lifecycle run logged this order.',
  },
  {
    id: 'm02-q06',
    type: 'single',
    prompt: 'Inside a `@Transactional` method, `OrderService` publishes `OrderPlaced`. A `@TransactionalEventListener` with the default phase sends the SMS. The stock check then fails and the transaction rolls back. What happens to the SMS?',
    options: [
      { text: 'It is never sent.', correct: true, why: 'The default phase is `AFTER_COMMIT`, and there was no commit; in the recorded run only the `AFTER_ROLLBACK` listener ran for Rohan\'s order.' },
      { text: 'It is sent before the rollback.', correct: false, why: 'That is what a plain `@EventListener` would do, because it runs inside the transaction.' },
      { text: 'It is sent after the rollback.', correct: false, why: 'Only a listener with `phase = AFTER_ROLLBACK` or `AFTER_COMPLETION` runs then.' },
      { text: 'The event is queued and delivered with the next committed transaction.', correct: false, why: 'Transaction-bound events are tied to the transaction they were published in and discarded with it.' },
    ],
  },
  {
    id: 'm02-q07',
    type: 'multi',
    prompt: 'A Boot 4.2 service fails at start-up because `OrderService` and `InventoryService` need each other in their constructors. Which changes fix it? Select all that apply.',
    options: [
      { text: 'Move the logic both of them need into a third bean.', correct: true, why: 'This removes the cycle, which is the real fix.' },
      { text: 'Let one side publish an event that the other side listens to.', correct: true, why: 'The publisher no longer needs a reference to the listener.' },
      { text: 'Put `@Lazy` on one of the constructor parameters.', correct: true, why: 'Spring injects a lazy-resolution proxy (`OrderService$$SpringCGLIB$$0` in the run), so start-up succeeds; treat it as a stopgap.' },
      { text: 'Switch both classes to field injection.', correct: false, why: 'Boot sets `spring.main.allow-circular-references=false`, so the field cycle fails too, as the recorded run showed.' },
      { text: 'Set `spring.main.allow-bean-definition-overriding=true`.', correct: false, why: 'Overriding is about two definitions with the same name; it has nothing to do with cycles.' },
    ],
  },
  {
    id: 'm02-q08',
    type: 'single',
    prompt: 'Plain Spring: `@PropertySource("classpath:rasoi.properties")` sets `rasoi.delivery.fee=25.00`, the environment variable `RASOI_DELIVERY_FEE=35.00` is set, and there is no system property. What does `@Value("${rasoi.delivery.fee}")` inject?',
    options: [
      { text: '35.00', correct: true, why: 'Environment variables come before `@PropertySource` files, and the environment source finds `rasoi.delivery.fee` under `RASOI_DELIVERY_FEE`, as run 2 recorded.' },
      { text: '25.00', correct: false, why: 'The file has the lowest precedence of the sources in play.' },
      { text: 'Start-up fails because the key is defined twice', correct: false, why: 'Several definitions are normal; the first source that holds the key wins.' },
      { text: 'Nothing: environment variables are read only by Spring Boot', correct: false, why: 'A plain `StandardEnvironment` already contains the `systemEnvironment` source.' },
    ],
  },
  {
    id: 'm02-q09',
    type: 'short',
    prompt: 'Which property key, in Boot\'s `application.properties`, defines a profile group named `prod` that also activates `paysetu-live` and `pg-primary`? Type the key.',
    accept: ['spring.profiles.group.prod', 'spring.profiles.group.prod=paysetu-live,pg-primary', '/^spring\\.profiles\\.group\\.prod(\\s*=.*)?$/i'],
    answer: '`spring.profiles.group.prod=paysetu-live,pg-primary`',
    why: 'Activating `prod` then activates all three; the recorded run printed `active profiles [prod, paysetu-live, pg-primary]`.',
  },
  {
    id: 'm02-q10',
    type: 'single',
    prompt: 'In Spring Framework 7, a constructor parameter is declared as JSpecify `@Nullable LoyaltyClient loyalty`, and no `LoyaltyClient` bean exists. What happens?',
    options: [
      { text: 'Spring injects `null` and the context starts.', correct: true, why: 'Spring treats a nullable injection point as optional; the recorded context started and `pointsOrNone()` handled the `null`.' },
      { text: 'Start-up fails with `NoSuchBeanDefinitionException`.', correct: false, why: 'That is what happens without `@Nullable`, `Optional` or `ObjectProvider`.' },
      { text: 'Spring injects a no-op proxy.', correct: false, why: 'Only `@Lazy` injects a proxy, and that proxy would fail on first use.' },
      { text: 'Spring skips creating the bean that declares the parameter.', correct: false, why: 'Skipping beans is what conditions do; `@Nullable` affects only the parameter.' },
    ],
  },
  {
    id: 'm02-q11',
    type: 'single',
    prompt: '`CheckoutFacade` calls `orderService.place(...)` for two orders. `place()` is `@Transactional`, and for the second order it throws after its `insert`. Which rows are in `orders` afterwards?',
    options: [
      { text: 'Only the first order', correct: true, why: 'Each call crossed the proxy and ran in its own transaction; the second was rolled back, like `RR-PNQ-2027-000133` in the recorded run.' },
      { text: 'Both orders', correct: false, why: 'That is the self-invocation result, where no transaction exists, as with `RR-PNQ-2027-000131`.' },
      { text: 'Neither order', correct: false, why: 'The first call committed its own transaction before the second began.' },
      { text: 'Only the second order', correct: false, why: 'The second insert is the one that was rolled back.' },
    ],
  },
  {
    id: 'm02-q12',
    type: 'match',
    prompt: 'Match each setting or technique to its effect.',
    pairs: [
      { left: '`@Proxyable(ProxyType.TARGET_CLASS)`', right: 'A CGLIB proxy for one bean, whatever the global default' },
      { left: '`spring.aop.proxy-target-class=false`', right: 'JDK interface proxies in a Boot application' },
      { left: '`@EnableAspectJAutoProxy(exposeProxy = true)`', right: 'Lets `AopContext.currentProxy()` return the current proxy' },
      { left: '`spring-boot-starter-aspectj`', right: 'Brings `spring-aop` and `aspectjweaver` for your own aspects' },
      { left: 'Moving the called method to another bean', right: 'Every call crosses the proxy: the preferred self-invocation fix' },
    ],
    why: 'Proxy type is a global default with a per-bean override, `exposeProxy` exists only for the discouraged `AopContext` workaround, the Boot 4 starter is only about aspects, and the cleanest fix for self-invocation is structural.',
  },
  {
    id: 'm02-q13',
    type: 'multi',
    prompt: 'Which methods can a CGLIB proxy not intercept? Select all that apply.',
    options: [
      { text: 'A `private` method', correct: true, why: 'A subclass cannot override it.' },
      { text: 'A `final` method', correct: true, why: 'It runs on the proxy instance itself, which is why `merchantId()` returned `null` in the recorded run.' },
      { text: 'Any method of a `final` class', correct: true, why: 'A `final` class cannot be subclassed, so no CGLIB proxy can be created at all.' },
      { text: 'A `protected` method', correct: false, why: 'A subclass can override it, and since Spring 6.0 `@Transactional` applies to such methods with class-based proxies.' },
      { text: 'A public method that is not declared on any interface', correct: false, why: 'That is exactly what CGLIB adds over a JDK proxy, which sees interface methods only.' },
    ],
  },
  {
    id: 'm02-q14',
    type: 'short',
    prompt: 'Which Spring Framework 7 annotation, placed on a `@Component` class or a `@Bean` method, chooses the proxy type for that one bean?',
    accept: ['@Proxyable', 'Proxyable', 'org.springframework.context.annotation.Proxyable', '/^@?(org\\.springframework\\.context\\.annotation\\.)?proxyable(\\(.*\\))?$/i'],
    answer: '`@Proxyable`, for example `@Proxyable(ProxyType.TARGET_CLASS)` or `@Proxyable(ProxyType.INTERFACES)`.',
    why: 'New in Spring Framework 7.0; the recorded run gave `cashOnDeliveryGateway` a CGLIB proxy while `paySetuGateway` kept its JDK proxy.',
  },
];

const cheatsheets = [
  {
    id: 'cs-spring-annotations',
    title: 'Spring annotations',
    intro: 'The container, configuration and proxy annotations from M2, checked against Spring Framework 7.1.1 and Spring Boot 4.2.1, with the defaults that differ between plain Spring and Boot.',
    sections: [
      {
        title: 'Defining beans',
        md: `| Annotation or type | What it does, and what to watch |
|---|---|
| \`@Component\`, \`@Service\`, \`@Repository\`, \`@Controller\` | register the class when it is scanned, named like \`paySetuGateway\`; in Boot, \`@Repository\` beans also get persistence-exception translation |
| \`@ComponentScan\` | scans the annotated class's package and its sub-packages; sibling packages are skipped |
| \`@Configuration\` | a class of \`@Bean\` methods, CGLIB-proxied; with \`proxyBeanMethods = false\`, inter-bean calls create new objects |
| \`@Bean\` | registers the method's return value under the method name; \`static\` for post-processors; \`defaultCandidate = false\` keeps it out of by-type injection |
| \`@Import\` | brings in configuration classes and \`BeanRegistrar\`s |
| \`BeanRegistrar\` (Spring 7) | \`register(BeanRegistry, Environment)\`: beans in loops and conditions, with AOT-friendly instance suppliers |
| \`@Scope("prototype")\` | a new instance per lookup; no destroy callbacks; shared for ever if injected into a singleton |
| \`@Lazy\` | create on first use; on a parameter, inject a lazy proxy; hides wiring errors until that first use |`,
      },
      {
        title: 'Injection and lookup',
        md: `| Annotation or type | Use |
|---|---|
| single constructor | injected automatically (Spring 4.3+), fields \`final\` |
| \`@Autowired\` | pick one of several constructors; avoid on fields |
| \`@Qualifier("paySetuGateway")\` | filter candidates by name or qualifier, before anything else |
| \`@Primary\` / \`@Fallback\` (6.2) | the default candidate / used only when nothing else matches |
| \`@Order\` | order inside \`List<T>\` and \`orderedStream()\`; never picks a single bean |
| \`List<T>\`, \`Map<String, T>\` | every candidate, sorted, or keyed by bean name |
| \`ObjectProvider<T>\` | \`getIfAvailable()\`, \`getIfUnique()\`, \`getObject()\`, \`orderedStream()\`, resolved on call |
| \`@Lookup\` | abstract method overridden with a container lookup (prototype per call) |
| \`@Nullable\` (JSpecify), \`Optional<T>\` | optional dependency: \`null\` or empty when no bean exists |
| \`@Value("\${key:default}")\`, \`@Value("#{...}")\` | one property with a default; SpEL expression |

Resolution order for several candidates: \`@Qualifier\` filter, \`@Primary\`, parameter or field name (needs \`-parameters\`), \`@Priority\`, otherwise \`NoUniqueBeanDefinitionException\`.`,
      },
      {
        title: 'Lifecycle and events',
        md: `| Hook | When |
|---|---|
| \`BeanFactoryPostProcessor\` | after definitions are registered, before any bean |
| constructor, then \`@Autowired\` setters and fields, then \`*Aware\` | creation and injection |
| \`@PostConstruct\`, then \`afterPropertiesSet()\`, then \`@Bean(initMethod)\` | initialisation, on the raw object |
| \`BeanPostProcessor.postProcessAfterInitialization\` | proxies are created here |
| \`SmartInitializingSingleton\` | once all singletons exist |
| \`SmartLifecycle.start()\` / \`stop()\` | ascending phase on start, descending on stop; default phase \`Integer.MAX_VALUE\` |
| \`ContextRefreshedEvent\`, \`ContextClosedEvent\` | after start-up; first step of close |
| \`@PreDestroy\`, then \`destroy()\`, then \`@Bean(destroyMethod)\` | close, singletons only |
| \`@EventListener\` | synchronous, in the publisher's thread and transaction |
| \`@TransactionalEventListener\` | \`AFTER_COMMIT\` (default), \`AFTER_ROLLBACK\`, \`AFTER_COMPLETION\`, \`BEFORE_COMMIT\`; skipped without a transaction unless \`fallbackExecution = true\` |
| \`@Async\` (with \`@EnableAsync\`) | runs on an executor; define a bounded one |`,
      },
      {
        title: 'Configuration and profiles',
        md: `| Annotation or setting | Use |
|---|---|
| \`@PropertySource("classpath:rasoi.properties")\` | adds a file with the lowest precedence |
| \`@Profile("dev")\`, \`@Profile("!dev & !perf")\` | register only under matching profiles; \`!\`, \`&\`, \`\\|\`, parentheses |
| \`spring.profiles.active\`, \`SPRING_PROFILES_ACTIVE\` | activate profiles; \`default\` is active when none is |
| \`@Conditional(MyCondition.class)\` | register when \`matches(...)\` is true; runs before beans exist |
| \`@ConfigurationProperties("rasoi.delivery")\` on a record | Boot: bind a prefix into an immutable object |
| \`@ConfigurationPropertiesScan\`, \`@EnableConfigurationProperties\` | register properties records |
| \`@DefaultValue("20m")\` | default for a record component |
| \`@Validated\` with Jakarta constraints | fail start-up on bad values (\`spring-boot-starter-validation\`) |
| \`spring.profiles.group.prod=paysetu-live,pg-primary\` | Boot: one name for several profiles |
| \`@NullMarked\` (package), \`@Nullable\` (type use) | JSpecify null-safety; enforce with NullAway \`OnlyNullMarked=true\` |

Plain Spring precedence: \`-D\` system properties, then environment variables (\`RASOI_DELIVERY_FEE\`), then \`@PropertySource\` files. Boot puts command-line arguments on top and \`application.properties\` above \`@PropertySource\`.`,
      },
      {
        title: 'Proxies and AOP',
        md: `| Annotation or setting | Effect |
|---|---|
| \`@EnableAspectJAutoProxy(proxyTargetClass = true, exposeProxy = true)\` | aspects on; CGLIB everywhere; \`AopContext.currentProxy()\` works |
| \`@Proxyable(ProxyType.TARGET_CLASS)\` / \`INTERFACES\` (Spring 7) | proxy type for one bean |
| \`@EnableTransactionManagement\`, \`@EnableCaching\`, \`@EnableAsync\` | proxy-based \`@Transactional\`, \`@Cacheable\`, \`@Async\` |
| \`@Aspect\` + \`@Around\`, \`@Before\`, \`@AfterReturning\`, \`@AfterThrowing\`, \`@After\` | advice; \`@Around\` must \`return call.proceed()\` |
| \`execution(...)\`, \`within(...)\`, \`@annotation(...)\`, \`bean(...)\` | pointcut designators |
| \`@Order\` on an aspect | lower value = outer |
| \`spring.aop.proxy-target-class\` (Boot, default \`true\`) | \`false\` gives JDK proxies |
| \`spring-boot-starter-aspectj\` (Boot 4) | \`spring-aop\` + \`aspectjweaver\`; replaces \`spring-boot-starter-aop\` |

Self-invocation: a call on \`this\` skips the proxy. Move the method to another bean; never rely on \`private\` or \`final\` methods being advised.`,
      },
      {
        title: 'Plain Spring 7.1 versus Boot 4.2 defaults',
        md: `| Behaviour | Plain Spring Framework 7.1.1 | Spring Boot 4.2.1 |
|---|---|---|
| Circular references | allowed, through early references | refused (1) |
| Bean definition overriding | allowed | refused (2) |
| Proxy type | JDK proxy when the bean has an interface | CGLIB (3) |
| \`@Async\` executor | \`SimpleAsyncTaskExecutor\`: a thread per task | 8 core threads named \`task-\` |
| \`@Value List<String>\` from \`a,b,c\` | one element (property editors) | three elements |
| \`Duration\` from \`20m\` | fails without a conversion service | converted |
| Shutdown wait per lifecycle phase | 10 seconds | 30 seconds (4) |

1. \`spring.main.allow-circular-references=false\`
2. \`spring.main.allow-bean-definition-overriding=false\`
3. \`spring.aop.proxy-target-class=true\`
4. \`spring.lifecycle.timeout-per-shutdown-phase=30s\``,
      },
    ],
  },
];

export default {
  id: 'm02',
  num: 2,
  phase: 2,
  title: 'Spring core: the container, configuration and proxies',
  intro:
    'Most surprising Spring bugs come from the container and its proxies, not from business code: a bean that is never created, two beans where one was expected, a prototype that is quietly shared, a property read from the wrong place, a `@Transactional` method that leaves half an order behind. This module shows what the container does before Boot hides it. The worked examples are plain Spring Framework 7.1.1 programs started with `java`, plus small Boot 4.2.1 runs where a feature exists only in Boot, so every step appears in a real log: registration and injection, the bean lifecycle, property sources and profiles, null-safety and proxies. The module ends with the lab *Spring without Boot*, in which you build a Java-configured context and prove with tests which calls pass through a proxy.',
  objectives: [
    'Explain how an `ApplicationContext` registers bean definitions and resolves each constructor parameter, and fix `NoSuchBeanDefinitionException` and `NoUniqueBeanDefinitionException`.',
    'Choose between component scanning, `@Bean` methods with or without `proxyBeanMethods`, and a Spring 7 `BeanRegistrar`.',
    'Predict the lifecycle of a bean, including where its proxy is created, and use scopes, `SmartLifecycle` and events without sharing state by accident.',
    'Trace a property value to the source it came from, bind settings into validated `@ConfigurationProperties` records, and select beans with profiles and conditions.',
    'Use JSpecify annotations with NullAway to catch null dereferences at build time.',
    'Explain JDK and CGLIB proxies and why self-invocation bypasses `@Transactional`, `@Cacheable` and `@Async`, and fix it.',
  ],
  lessons: [l2_1, l2_2, l2_3, l2_4],
  quiz,
  closing: {
    type: 'review',
    id: 'rv-m02',
    title: 'Review: Spring core',
    minutes: 60,
    steps: [
      {
        title: 'Mixed quiz',
        minutes: 20,
        kind: 'mixed-quiz',
        from: ['m01', 'm02'],
        count: 12,
        body: 'Twelve questions mixed from modern Java and this module. Answer each before revealing it, and turn every miss into a card with **Make a card**.',
      },
      { title: 'Due flashcards', minutes: 15, kind: 'flashcards' },
      {
        title: 'Weakest topic',
        minutes: 15,
        kind: 'weakest',
        body: 'Open the M2 lesson with your lowest score and repair it from its recorded output, not from memory. For 2.1, cover the output of the wiring run and predict each line from the resolution rules: type, qualifier, primary, parameter name. For 2.2, use the bean-lifecycle simulator until you can order the log lines without a hint, then explain why line 9 of the lifecycle run shows a proxy class. For 2.3, predict the fee and the PaySetu client for each of the three plain-Spring runs before looking. For 2.4, explain aloud why `RR-PNQ-2027-000131` stayed in the table and `RR-PNQ-2027-000133` did not. Finish by redoing that lesson\'s three quick questions.',
      },
      { title: 'Spoken question', minutes: 10, kind: 'spoken' },
    ],
    spoken: {
      q: 'A nightly import in `order-service` sometimes leaves orders whose stock was never reserved, and those customers never get a confirmation SMS. `importAll()` loops over `place()` in the same class; `place()` is `@Transactional`, and an `@TransactionalEventListener` sends the SMS. Explain what is going on, how Spring\'s proxies and transaction-bound events cause it, and how you would fix it and prove the fix.',
      points: [
        'Explains that `@Transactional` works through a proxy created by a bean post-processor, and that other beans hold the proxy, not the target.',
        'Identifies self-invocation: `importAll()` calls `place()` on `this`, so no transaction starts and every statement autocommits, leaving half-written orders.',
        'Connects the missing SMS: with no active transaction, the `@TransactionalEventListener` is skipped unless `fallbackExecution = true`.',
        'Gives the preferred fix, moving the loop into another bean, and weighs the alternatives: self-injection, `AopContext.currentProxy()`, `TransactionTemplate`.',
        'Names the related limits: `private` and `final` methods, JDK versus CGLIB proxies, and the same bypass for `@Cacheable` and `@Async`.',
        'Proves the fix with tests: rows left after an injected failure, `isActualTransactionActive()` inside `place()`, `AopUtils.isAopProxy`, and an SMS only after commit.',
      ],
      model:
        'The symptoms point at one cause: `place()` is not running in a transaction at all. `@Transactional` does nothing by itself. At start-up a bean post-processor wraps `OrderService` in a proxy, and other beans are injected with that proxy; when they call `place()`, the proxy\'s `TransactionInterceptor` begins a transaction, calls the real method and commits or rolls back. But `importAll()` calls `place()` on `this`, inside the target, so the call never meets the interceptor. With no transaction, every `insert` commits on its own: when the stock reservation fails after the order row is written, the row stays, which is the half-written order. The missing SMS has the same root. A `@TransactionalEventListener` runs after commit, and when no transaction is active Spring skips it entirely unless `fallbackExecution` is set, so those customers hear nothing, even for orders that did go through. I would fix it structurally: move the loop into an `OrderImporter` bean that calls `orderService.place(...)` per order and catches failures per order, so every call crosses the proxy and each order gets its own transaction. Self-injection or `AopContext.currentProxy()` also work but tie the class to being proxied, and a `TransactionTemplate` is fine when the boundary must be explicit. I would also check that `place()` is not `private` or `final`, and look for the same bypass on `@Cacheable` and `@Async` methods. Then I would prove it: a test against PostgreSQL that injects a stock failure and asserts no order row is left, an assertion that `TransactionSynchronizationManager.isActualTransactionActive()` is true inside `place()`, `AopUtils.isAopProxy` on the bean, and a check that the SMS listener fires only after a commit.',
    },
  },
  summary: `The container decides which objects exist, how they are connected and which proxies stand between them; most surprising Spring behaviour follows from those three things.

- **2.1** Definitions first (scan, \`@Bean\`, \`BeanRegistrar\`), singletons on refresh. One constructor needs no \`@Autowired\`; several candidates are narrowed by \`@Qualifier\`, \`@Primary\`, the parameter name (with \`-parameters\`) and \`@Priority\`, or start-up fails. In lite mode, inter-bean calls create new objects.
- **2.2** Singleton means one per context; a prototype injected into a singleton is shared. Construct, inject, Aware, \`@PostConstruct\`, \`afterPropertiesSet\`, \`initMethod\`, proxy, \`SmartLifecycle.start\`, \`ContextRefreshedEvent\`; reverse on close. Boot refuses circular references. Plain listeners run inside the caller's transaction; transactional ones after commit, and not at all without a transaction.
- **2.3** The first property source that holds the key wins. Bind groups of settings into validated \`@ConfigurationProperties\` records; profiles and conditions decide which beans exist; JSpecify with NullAway catches nulls at build time.
- **2.4** A proxy runs the interceptors: a JDK proxy for interfaces in plain Spring, CGLIB in Boot. Calls on \`this\` bypass it.

| Situation | Choose |
|---|---|
| Your own services and repositories | component scanning and constructor injection |
| A third-party class or factory logic | a \`@Bean\` method, lite mode, dependencies as parameters |
| One bean per store or tenant from configuration | a \`BeanRegistrar\` |
| Two implementations and one default | \`@Primary\` on the default, \`@Qualifier\` where it matters |
| An optional or lazy dependency | \`ObjectProvider<T>\` or JSpecify \`@Nullable\` |
| A fresh stateful helper per use | \`ObjectProvider.getObject()\`, or plain \`new\` |
| A side effect after commit | \`@TransactionalEventListener\`; the outbox if it must not be lost |
| A group of settings | a validated \`@ConfigurationProperties\` record |
| An internal call that needs a transaction | move the method to another bean |

#### Top traps

1. A prototype injected into a singleton, or per-order state in a singleton's fields.
2. \`@Transactional\`, \`@Cacheable\` or \`@Async\` called on \`this\`, or put on \`private\` and \`final\` methods.
3. \`@PostConstruct\` calling a proxied method of the same bean.
4. \`@Value List<String>\` in plain Spring: one element holding the whole string.
5. \`@TransactionalEventListener\` with no transaction: silently skipped.
6. Calling \`@Bean\` methods directly in lite mode.`,
  cheatsheets,
  refs: [
    { title: 'Spring Framework reference: The IoC container', url: 'https://docs.spring.io/spring-framework/reference/core/beans.html' },
    { title: 'Spring Framework reference: Aspect Oriented Programming with Spring', url: 'https://docs.spring.io/spring-framework/reference/core/aop.html' },
    { title: 'Spring Boot reference: Core features', url: 'https://docs.spring.io/spring-boot/reference/features/index.html' },
    { title: 'JSpecify user guide', url: 'https://jspecify.dev/docs/user-guide/' },
  ],
};
