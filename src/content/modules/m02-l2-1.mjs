// Lesson 2.1 · Inversion of control and dependency injection
export default {
  id: 'l2-1',
  num: '2.1',
  title: 'Inversion of control and dependency injection',
  minutes: 60,
  label: 'Core',
  prereqs: ['l1-8'],
  simple:
    'In a Spring application your classes do not create the objects they depend on. You describe them, and a container called the `ApplicationContext` builds each one, hands it the collaborators its constructor asks for, and keeps the finished objects, called beans, ready for use. When two beans could fill the same slot, Spring refuses to guess and stops at start-up, so wiring mistakes surface before any customer sees them.',
  analogy: {
    text:
      'Think of the shift manager at the Rasoi Rush dark store in Baner. Packers do not hire their own riders or buy their own scanners. Before the shift opens, the manager reads the roster, gives every packer the equipment and the rider that their job card asks for, and checks that nothing is missing. If a job card says "one UPI terminal" and two unlabelled terminals sit on the shelf, the manager stops and asks which one, instead of opening the shift on a guess.',
    limit:
      'The analogy breaks at sharing: a real rider serves one packer at a time, while a singleton bean is one object that every request thread uses at once, so it must hold no per-order state.',
  },
  how: `#### The container and its two phases

*Inversion of control* means that your code no longer decides when its collaborators are created or which implementation it gets; the container decides. *Dependency injection* is how Spring does it: a class declares what it needs, usually as constructor parameters, and the container supplies them.

The core is \`DefaultListableBeanFactory\`. An \`ApplicationContext\` wraps it and adds the \`Environment\` (profiles and properties, lesson 2.3), application events, resource loading, messages and automatic registration of post-processors. Without Boot you create one yourself, for example \`new AnnotationConfigApplicationContext(WiringApp.class)\`; Boot creates and refreshes one inside \`SpringApplication.run\` ([lesson 3.1](#/learn/m03/l3-1)).

The work happens in two phases. First the container collects *bean definitions*: metadata that says which class or factory method to call, the scope, whether the bean is lazy or primary, and its init and destroy methods. No object exists yet. Then \`refresh()\` runs the post-processors and creates every non-lazy singleton, resolving each constructor parameter against the registered definitions. So a missing or ambiguous dependency fails the whole start-up, not the first request that needs it.

{{diagram:l2-1-container}}

#### Three ways to register beans

| Source | How you write it | Default bean name | Use it for |
|---|---|---|---|
| Component scanning | \`@Component\`, \`@Service\`, \`@Repository\` or \`@Controller\` on the class; \`@ComponentScan\` on a configuration class | the class name, decapitalised: \`paySetuGateway\` | your own classes |
| \`@Bean\` methods | a method in a \`@Configuration\` class that returns the object | the method name: \`clock\` | third-party classes and factory logic |
| \`BeanRegistrar\` (Spring 7) | \`register(BeanRegistry, Environment)\`, brought in with \`@Import\` | the name you pass | beans decided by a loop or a condition |

\`@ComponentScan\` without attributes scans the package of the annotated class and its sub-packages. A class in a sibling package is skipped without a word, and you find out through \`NoSuchBeanDefinitionException\`.

#### How Spring chooses a bean for a constructor parameter

Since Spring 4.3 a class with a single constructor needs no \`@Autowired\`. For each parameter, \`DefaultListableBeanFactory\` collects the beans whose type matches, drops those that fail a \`@Qualifier\`, and then decides:

1. Exactly one candidate: inject it.
2. No candidate: fail with \`NoSuchBeanDefinitionException\`, unless the parameter is optional (\`Optional<T>\`, \`ObjectProvider<T>\` or \`@Nullable\`, lesson 2.3).
3. Several candidates: take the one marked \`@Primary\`; otherwise the one whose bean name equals the parameter name; otherwise the one with the highest \`@Priority\`; otherwise fail with \`NoUniqueBeanDefinitionException\`. A bean marked \`@Fallback\` (Spring 6.2) is chosen only when no other candidate is left.

Matching by parameter name needs the names in the class files, so compile with \`javac -parameters\`. Boot's parent POM does that; the recorded run without it fails. \`@Order\` does **not** choose a single candidate. It only sorts a \`List<PaymentGateway>\` parameter, which receives every candidate; a \`Map<String, PaymentGateway>\` receives them keyed by bean name.

\`ObjectProvider<T>\` defers the lookup to the moment you call it: \`getIfAvailable()\` returns \`null\` when no bean exists, \`getIfUnique()\` returns \`null\` when there are several, and \`orderedStream()\` streams all of them in \`@Order\`. Use it for optional features and for collaborators that should not be created at start-up.

Prefer constructor injection. Fields can be \`final\`, a unit test can build the class with \`new\`, a missing dependency fails at start-up, and a constructor with eight parameters makes an overgrown class impossible to ignore. Field injection (\`@Autowired\` on a private field) hides the dependencies and needs reflection to test.

#### \`@Bean\` methods and \`proxyBeanMethods\`

By default a \`@Configuration\` class is subclassed with CGLIB, a library that generates subclasses at run time; the recorded class name is \`StoreConfig$$SpringCGLIB$$0\`. When one \`@Bean\` method calls another, as \`slaTimer()\` calls \`clock()\`, the subclass intercepts the call and returns the container's singleton. With \`@Configuration(proxyBeanMethods = false)\`, called *lite mode*, there is no subclass and the call is plain Java, so \`slaTimer\` got a second \`Clock\`. Lite mode starts faster and suits ahead-of-time (AOT) processing, and Boot's own auto-configurations use it. The rule that keeps it safe: ask for collaborators as method parameters, as in \`slaTimer(Clock clock)\`, and never call \`@Bean\` methods yourself.

| | \`proxyBeanMethods = true\` (default) | \`proxyBeanMethods = false\` (lite) |
|---|---|---|
| Configuration bean | CGLIB subclass | the class itself |
| \`clock()\` called from another \`@Bean\` method | returns the singleton | creates a new object |
| Start-up cost | a generated class | none |
| \`final\` configuration class | not allowed | allowed |

#### Programmatic registration with \`BeanRegistrar\`

Spring Framework 7 adds \`BeanRegistrar\` for beans that depend on logic. Its \`register(BeanRegistry registry, Environment env)\` method can loop over configuration and call \`registry.registerBean(name, DispatchQueue.class, spec -> spec.supplier(context -> new DispatchQueue(code, context.bean(Clock.class))))\`. The \`spec\` also offers \`lazyInit()\`, \`primary()\`, \`fallback()\`, \`prototype()\`, \`description(...)\` and \`order(...)\`, and \`env.matchesProfiles("drone-pilot")\` makes a registration conditional. You bring a registrar in with \`@Import(DarkStoreRegistrar.class)\`. It replaces most hand-written \`BeanDefinitionRegistryPostProcessor\` classes, and it works with AOT processing and native images because the instance suppliers are ordinary functions rather than reflection.`,
  diagrams: [
    {
      id: 'l2-1-container',
      type: 'flow',
      title: 'From bean definitions to wired singletons',
      desc:
        'Three sources register bean definitions: component scanning of classes annotated with @Service or @Component, @Bean methods in @Configuration classes, and a Spring 7 BeanRegistrar. The definitions are metadata only: class, scope, primary and lazy flags. When refresh() runs, the container applies its post-processors, then creates each non-lazy singleton and injects its constructor parameters, for example PaySetuGateway into CheckoutService. A missing or ambiguous dependency stops refresh() with an exception.',
      cols: 3,
      rows: 4,
      cellW: 190,
      nodes: [
        { id: 'scan', label: 'Component scan', sub: '@Service, @Component', kind: 'box', at: [0, 0] },
        { id: 'bean', label: '@Bean methods', sub: '@Configuration', kind: 'box', at: [1, 0] },
        { id: 'reg', label: 'BeanRegistrar', sub: 'Spring 7', kind: 'box', at: [2, 0] },
        { id: 'defs', label: 'Bean definitions', sub: 'class, scope, primary', kind: 'store', at: [1, 1] },
        { id: 'refresh', label: 'refresh()', sub: 'post-processors first', kind: 'state', at: [1, 2] },
        { id: 'beans', label: 'Wired singletons', sub: 'created and injected', kind: 'service', at: [0, 3] },
        { id: 'fail', label: 'Start-up fails', sub: 'missing or ambiguous', kind: 'danger', at: [2, 3] },
      ],
      edges: [
        { from: 'scan', to: 'defs', style: 'call' },
        { from: 'bean', to: 'defs', style: 'call' },
        { from: 'reg', to: 'defs', style: 'call' },
        { from: 'defs', to: 'refresh', style: 'call' },
        { from: 'refresh', to: 'beans', style: 'call' },
        { from: 'refresh', to: 'fail', style: 'call' },
      ],
    },
  ],
  example: {
    intro:
      'Two plain Spring Framework 7.1.1 programs, built with Maven and started with `java`, with no Boot anywhere: the container is all there is. The first scans the `in.rasoirush.checkout` package and shows how each constructor parameter is resolved, then provokes an ambiguity on purpose and builds the same code once more without `-parameters`. The second compares a proxied and a lite `@Configuration` class and registers one dispatch queue per dark store with a `BeanRegistrar`.',
    tabs: [
      { label: 'Scanning and resolution', example: 'm02/l2-1/wiring' },
      { label: '@Bean methods and BeanRegistrar', example: 'm02/l2-1/bean-methods' },
    ],
    after:
      'In the first run, `CheckoutService` asked for one `PaymentGateway`, two existed, and the parameter name `paySetuGateway` settled it; the `List` parameter received both, in `@Order`. `ReceiptPrinter`, whose parameter is named `gateway`, stopped the context with `NoUniqueBeanDefinitionException`, which names both candidates. Marking `cashOnDeliveryGateway` primary beat the parameter name, but not `RefundService`\'s `@Qualifier`. Rebuilt without `-parameters`, code that worked a minute earlier fails, because the names are no longer in the class files. In the second run, the proxied configuration returned the same `Clock` from an inter-bean call and the lite one did not, and the registrar produced four queues, plus a fifth only under the `drone-pilot` profile.',
  },
  tryIt: [
    {
      id: 'l2-1-t1',
      type: 'predict',
      prompt:
        'You add `@Component @Primary class PaySetuSandboxGateway implements PaymentGateway` to the package of the recorded wiring run. `CheckoutService` still names its parameter `paySetuGateway`, and `RefundService` keeps `@Qualifier("paySetuGateway")`. Which beans do the two services receive?',
      options: [
        { text: 'Checkout gets `paySetuSandboxGateway`; refunds get `paySetuGateway`', correct: true, why: 'Right. `@Primary` is checked before the parameter name, exactly as `cashOnDeliveryGateway` won in the third recorded run, while the qualifier removes every other candidate before `@Primary` is even considered.' },
        { text: 'Both get `paySetuGateway`', correct: false, why: 'The parameter name is only consulted when no candidate is primary.' },
        { text: 'Both get `paySetuSandboxGateway`', correct: false, why: '`@Qualifier("paySetuGateway")` filters the candidates first, so the sandbox bean is not a candidate for `RefundService` at all.' },
        { text: 'Start-up fails with `NoUniqueBeanDefinitionException`', correct: false, why: 'One primary bean among three candidates is a clear winner. The exception needs no winner, or two primary beans.' },
      ],
    },
    {
      id: 'l2-1-t2',
      type: 'fixbug',
      prompt:
        'Tests replace the `Clock` bean with `Clock.fixed(...)` to check the 20-minute promise, but `SlaTimer` still reads the system clock. Click the line that causes it.',
      code: `@Configuration(proxyBeanMethods = false)
public class DispatchConfig {

    @Bean
    public Clock clock() {
        return Clock.system(ZoneId.of("Asia/Kolkata"));
    }

    @Bean
    public SlaTimer slaTimer() {
        return new SlaTimer(clock());
    }

    @Bean
    public RiderEta riderEta(Clock clock) {
        return new RiderEta(clock);
    }
}`,
      bugLines: [11],
      fix: 'Take the bean as a parameter: `public SlaTimer slaTimer(Clock clock) { return new SlaTimer(clock); }`, exactly as `riderEta` does.',
      why: 'In lite mode nothing intercepts `clock()`, so it is a plain Java call that builds a second, private `Clock`. The recorded run printed `slaTimer uses the Clock bean: false` for the same mistake.',
    },
    {
      id: 'l2-1-t3',
      type: 'fill',
      prompt: 'Complete the Spring Framework 7 registrar that creates one `DispatchQueue` bean per dark store.',
      code: `@Configuration
@___(StoreQueueRegistrar.class)
class DispatchConfig {}

class StoreQueueRegistrar implements BeanRegistrar {
    @Override
    public void register(BeanRegistry registry, Environment env) {
        for (String code : env.getRequiredProperty("rasoi.stores", String[].class)) {
            registry.___("dispatchQueue-" + code, DispatchQueue.class,
                    spec -> spec.___(context -> new DispatchQueue(code, context.bean(Clock.class))));
        }
    }
}`,
      blanks: [['Import', '@Import'], ['registerBean'], ['supplier']],
      why: '`@Import` brings the registrar into the configuration, `registerBean(name, type, customizer)` adds one definition per store, and `supplier` says how to build the instance, asking the context for the shared `Clock`.',
    },
  ],
  mistakes: [
    {
      mistake: 'Creating a collaborator with `new OrderService(...)` inside another bean.',
      fix: 'That object is not a bean: nothing is injected into it and no proxy wraps it, so its `@Transactional` and `@Cacheable` annotations do nothing. Inject it through the constructor instead.',
    },
    {
      mistake: 'Putting `@Autowired` on private fields.',
      fix: 'Use constructor injection with `final` fields. The dependencies become visible, the object is complete when built, and a unit test can pass fakes to `new`.',
    },
    {
      mistake: 'Expecting `@Order(1)` to make one bean the default for a single injection point.',
      fix: '`@Order` only sorts collections. Mark the default with `@Primary`, or say exactly which one with `@Qualifier`.',
    },
    {
      mistake: 'Letting parameter names choose between two beans, then building with a tool that drops `-parameters`.',
      fix: 'Make real choices explicit with `@Qualifier` or `@Primary`, and keep `-parameters` on (Boot\'s parent POM sets it). The recorded run shows the same code failing once the names are gone.',
    },
    {
      mistake: 'Calling one `@Bean` method from another in a `proxyBeanMethods = false` class.',
      fix: 'Declare the collaborator as a parameter of the `@Bean` method; never call `@Bean` methods yourself.',
    },
    {
      mistake: 'Calling `context.getBean(...)` from business code.',
      fix: 'That is a service locator: it hides dependencies and fails late. Inject the dependency, or an `ObjectProvider` when the lookup must be lazy or optional.',
    },
  ],
  production:
    'In a Boot service the container holds several hundred beans, most of them from auto-configuration, and you will rarely build a context by hand. What carries over is the start-up contract: a missing or ambiguous bean fails the deployment, which is what you want, because the rollout stops at the first pod instead of serving errors. Keep that contract strong. Boot sets `spring.main.allow-bean-definition-overriding=false`, so a second definition with an existing name fails start-up instead of silently replacing the first; leave it that way. Make real choices explicit with `@Primary` or `@Qualifier`, because a refactor can rename a parameter. Use `ObjectProvider` for optional or expensive collaborators, such as a loyalty client behind a feature flag. Start-up time matters for autoscaling and native images: prefer `proxyBeanMethods = false` with method parameters in your own configuration, keep component scanning to the service\'s root package, and use a `BeanRegistrar` instead of reflection-heavy post-processors when beans depend on configuration, such as one dispatch queue per dark store. Constructor injection also keeps most unit tests free of Spring; slice and full-context tests (lesson 9.2) are for checking the wiring itself.',
  deeper:
    'Most of what feels like "annotation magic" is one class: `ConfigurationClassPostProcessor`, a `BeanDefinitionRegistryPostProcessor` that `AnnotationConfigApplicationContext` registers for you. It parses `@Configuration`, `@ComponentScan`, `@Import`, `@PropertySource` and `@Bean`, registers the resulting definitions, calls imported `BeanRegistrar`s, and enhances full configuration classes through `ConfigurationClassEnhancer`. Creation then runs in `AbstractAutowireCapableBeanFactory.createBean`: `ConstructorResolver` picks the constructor and asks `DefaultListableBeanFactory.resolveDependency` for each argument. The tie-break order lives in `determineAutowireCandidate`: primary, then a bean name equal to the parameter or field name, then `@Priority`, then a unique default candidate; `@Bean(defaultCandidate = false)` keeps a bean in the context but out of by-type injection unless a qualifier asks for it. A bare `DefaultListableBeanFactory` processes no annotations at all until you register `AutowiredAnnotationBeanPostProcessor`, one reason applications always use an `ApplicationContext`. For AOT builds, `ApplicationContextAotGenerator` turns the bean definitions into generated Java code at build time, which is why registrars hand over suppliers instead of class names to reflect on.',
  interview: {
    answer:
      'Inversion of control means my classes don\'t create their collaborators; the `ApplicationContext` does. It first registers bean definitions from component scanning, `@Bean` methods and, in Spring 7, `BeanRegistrar`s. On refresh it creates the singletons and injects their dependencies, which I always take through the constructor, so fields stay final and tests can use `new`. For each parameter Spring matches by type. One match is injected. None fails start-up unless the dependency is optional, like an `ObjectProvider`. Several are narrowed by `@Qualifier`, then `@Primary`, then a bean name equal to the parameter name, and otherwise it throws `NoUniqueBeanDefinitionException`. I like that failure: an ambiguous wiring stops the deployment instead of reaching production.',
    followUps: [
      {
        q: 'Why prefer constructor injection over field injection?',
        a: 'The dependencies are explicit and final, the object is complete once constructed, a unit test can call `new` with fakes, and a missing bean fails at start-up. A long constructor also exposes a class that does too much.',
      },
      {
        q: 'What does `proxyBeanMethods = false` change?',
        a: 'Spring no longer subclasses the configuration class with CGLIB, so a call from one `@Bean` method to another is plain Java and creates a new object. It starts faster and suits AOT; you pass dependencies as method parameters instead.',
      },
    ],
  },
  recall: {
    line: 'Definitions first (scan, @Bean, BeanRegistrar), singletons on refresh; match by type, then @Qualifier, @Primary, parameter name, or NoUniqueBeanDefinitionException.',
    cards: [
      { front: 'In what order does Spring narrow several candidate beans for one injection point?', back: '`@Qualifier` filters first; then `@Primary`; then a bean whose name equals the parameter or field name (needs `-parameters`); then `@Priority`. Otherwise it throws `NoUniqueBeanDefinitionException`.' },
      { front: 'What does `@Configuration(proxyBeanMethods = false)` change?', back: 'There is no CGLIB subclass, so calling one `@Bean` method from another is a plain Java call that creates a new object. Pass dependencies as method parameters instead.' },
      { front: 'What does `ObjectProvider<T>.getIfAvailable()` return when no bean of type `T` exists?', back: '`null`. The lookup happens when you call it, not at start-up, which suits optional features.' },
      { front: 'How do you register beans in a loop in Spring Framework 7?', back: 'Implement `BeanRegistrar.register(BeanRegistry, Environment)`, call `registry.registerBean(name, type, spec -> spec.supplier(...))` for each item, and bring it in with `@Import`.' },
    ],
  },
  quick: [
    {
      id: 'l2-1-q1',
      type: 'single',
      prompt: 'A `@Service` class has exactly one constructor with two parameters. What must you add so that Spring injects them?',
      options: [
        { text: 'Nothing', correct: true, why: 'Since Spring 4.3 a single constructor is used for injection automatically.' },
        { text: '`@Autowired` on the constructor', correct: false, why: 'Only needed when the class has several constructors and Spring must be told which one to use.' },
        { text: '`@Qualifier` on each parameter', correct: false, why: 'Qualifiers resolve ambiguity between candidates; they do not switch injection on.' },
        { text: 'A setter for each dependency', correct: false, why: 'Setters are an alternative injection style, not a requirement.' },
      ],
    },
    {
      id: 'l2-1-q2',
      type: 'multi',
      prompt: 'Two `PaymentGateway` beans exist and neither is primary. Which injection points start without an ambiguity error? Select all that apply.',
      options: [
        { text: '`List<PaymentGateway> gateways`', correct: true, why: 'A collection receives every candidate, sorted by `@Order`, as the recorded `payment options` line shows.' },
        { text: '`Map<String, PaymentGateway> gateways`', correct: true, why: 'A map receives every candidate keyed by bean name.' },
        { text: '`ObjectProvider<PaymentGateway> gateways`, used only through `orderedStream()`', correct: true, why: 'The provider resolves nothing at start-up, and streaming is fine with several candidates.' },
        { text: '`PaymentGateway gateway`', correct: false, why: 'One slot, two candidates and no matching name: `NoUniqueBeanDefinitionException`, as `ReceiptPrinter` showed.' },
        { text: '`Optional<PaymentGateway> gateway`', correct: false, why: '`Optional` covers a missing bean, not several. The lookup is still ambiguous and throws.' },
      ],
    },
    {
      id: 'l2-1-q3',
      type: 'short',
      prompt: 'Which Spring Framework 7 interface registers beans programmatically, for example one per dark store, and is brought in with `@Import`?',
      accept: ['BeanRegistrar', 'org.springframework.beans.factory.BeanRegistrar', '/^(org\\.springframework\\.beans\\.factory\\.)?beanregistrar$/i'],
      answer: '`BeanRegistrar`, whose `register(BeanRegistry registry, Environment env)` method calls `registry.registerBean(...)`.',
      why: 'It replaces most hand-written `BeanDefinitionRegistryPostProcessor`s and works with AOT, because each bean gets an instance supplier rather than reflection.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: Dependency Injection', url: 'https://docs.spring.io/spring-framework/reference/core/beans/dependencies/factory-collaborators.html' },
    { title: 'Spring Framework reference: @Bean and @Configuration basics', url: 'https://docs.spring.io/spring-framework/reference/core/beans/java/basic-concepts.html' },
    { title: 'Spring Framework reference: Programmatic bean registration', url: 'https://docs.spring.io/spring-framework/reference/core/beans/java/programmatic-bean-registration.html' },
  ],
};
