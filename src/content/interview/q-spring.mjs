// Interview bank: Spring core and Boot internals (A10). Must-include questions 6, 7 and 8.
// One object per question; shape and rules in src/content/README.md and the
// interview section of the course brief (A10). Block fields are Markdown.
export default [
  {
    id: 'iq-spring-01',
    cat: 'spring',
    q: 'What happens, step by step, when a Spring Boot application starts?',
    answer: `I describe it from \`java -jar\` to the first request the pod can serve.

\`java -jar\` runs Boot's \`JarLauncher\`, which builds a class loader over \`BOOT-INF/lib\` and calls my \`main\`. \`SpringApplication\` deduces the application type from the classpath, servlet when Spring MVC and Tomcat are present, and loads initialisers and listeners from \`spring.factories\`.

Next it prepares the \`Environment\`: command-line arguments, environment variables, \`application.yaml\`, profile documents and \`spring.config.import\`. Logging is initialised here, before any bean exists, which is why \`logging.*\` cannot come from \`@PropertySource\`.

It then creates the context, \`AnnotationConfigServletWebServerApplicationContext\` for MVC, applies the context initialisers, registers the main class and calls \`refresh()\`. Inside the refresh, \`ConfigurationClassPostProcessor\` parses \`@SpringBootApplication\`: component scanning first, then the deferred auto-configuration import, whose conditions see my beans and back off. Placeholders are resolved, bean post-processors are registered, \`onRefresh\` creates the embedded Tomcat, and every non-lazy singleton is created, injected and wrapped in a proxy where needed. \`finishRefresh\` starts the \`SmartLifecycle\` beans, and that is when Tomcat begins accepting connections.

Finally Boot publishes \`ApplicationStartedEvent\` with liveness \`CORRECT\`, runs \`ApplicationRunner\` and \`CommandLineRunner\` beans, and publishes \`ApplicationReadyEvent\` with readiness \`ACCEPTING_TRAFFIC\`; Kubernetes sends traffic only after that. If anything fails, a \`FailureAnalyzer\` prints the "APPLICATION FAILED TO START" report. To see where the seconds go, I set \`BufferingApplicationStartup\` and read the Actuator \`startup\` endpoint.`,
    why: `This is the signature Boot internals question. A 3 lists "create the context, scan, auto-configure, start Tomcat". A 4 places the environment and logging before the context, explains why auto-configuration runs after user configuration, knows when proxies appear and when Tomcat really starts listening, and ties readiness to the end of the sequence. The trap is a vague "Spring scans and wires everything".`,
    followUps: [
      { q: 'Where would you put code that must run once the application is up?', a: `In an \`ApplicationRunner\`, if start-up should fail when that code fails, or in an \`ApplicationReadyEvent\` listener, if it should run after readiness without blocking it. Not in \`@PostConstruct\`, which runs before proxies exist, so \`@Transactional\` methods called there run without a transaction.` },
      { q: 'Start-up got slower after adding a dependency. How do you find out why?', a: `Set \`BufferingApplicationStartup\` on the \`SpringApplication\` and read \`/actuator/startup\`, which times each step and each bean's creation, and run with \`--debug\` to see which new auto-configurations matched. A new starter often brings auto-configurations that open connections or scan packages; excluding them or setting their properties removes the cost.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'A standard Spring Boot internals question in recent banks and interview reports, often the first Spring question',
    modules: ['m03', 'm02'],
    mustInclude: 6,
  },
  {
    id: 'iq-spring-02',
    cat: 'spring',
    q: 'How does auto-configuration decide whether to create a bean, and how do you debug it?',
    answer: `Every auto-configuration is a plain \`@Configuration\` class listed in a Boot module's \`AutoConfiguration.imports\` file, and every bean it offers sits behind conditions. Boot imports these classes with a deferred import selector, after my own configuration has registered its bean definitions. It removes exclusions, discards classes whose required classes are absent using a metadata index written at build time, sorts the rest and evaluates their conditions.

Take the connection pool in order-service. In Boot 4.2.1, \`DataSourceConfiguration.Hikari\` in \`spring-boot-jdbc\` has three conditions. \`@ConditionalOnClass(HikariDataSource.class)\`: HikariCP must be on the classpath. \`@ConditionalOnMissingBean(DataSource.class)\`: nobody may have defined a \`DataSource\` yet. \`@ConditionalOnProperty(name = "spring.datasource.type", havingValue = "com.zaxxer.hikari.HikariDataSource", matchIfMissing = true)\`: Hikari is the default unless I ask for another pool. If I declare my own \`DataSource\`, the second condition fails, and every \`spring.datasource.hikari.*\` property silently stops applying, because only Boot's bean reads them.

To debug, I run with \`--debug\`, or call \`/actuator/conditions\` on a running pod, and search for the class. A negative match quotes the failing condition and its reason. A positive match with wrong values sends me to \`/actuator/configprops\` and \`env\`. No entry at all means the module is missing: in Boot 4 a library without its starter has no auto-configuration. When start-up fails on a missing bean, \`NoSuchBeanDefinitionFailureAnalyzer\` lists the auto-configurations that could have created it and why each was skipped. For my own starters, \`ApplicationContextRunner\` tests pin every condition down.`,
    why: `The interviewer checks whether you reason from conditions instead of guessing. A 3 knows \`@ConditionalOnClass\` and \`@ConditionalOnMissingBean\`. A 4 explains the ordering that makes backing off work, walks through a real auto-configuration, names the property side effect of replacing a bean, and has a debugging path that ends in the condition report. The trap is adding configuration until the bean appears.`,
    followUps: [
      { q: 'Why not use `@ConditionalOnMissingBean` in your application\'s own configuration?', a: `Bean conditions see only the definitions registered so far, and you do not control the order in which your own configuration classes are parsed. Boot guarantees that auto-configuration runs after user configuration, which is why the condition is reliable there. In application code, choose beans with profiles or property conditions instead.` },
      { q: 'How do you switch off one auto-configuration?', a: `Exclude it with \`@SpringBootApplication(exclude = ...)\` or the \`spring.autoconfigure.exclude\` property, which can also be set as an environment variable in one environment only. Prefer the feature's own switch where one exists, such as \`spring.docker.compose.enabled=false\`, and check the exclusions section of the condition report to confirm it took effect.` },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Very often',
    freqNote: 'A core Spring Boot question in recent banks and senior interview write-ups, often framed as "a bean is missing in production"',
    modules: ['m03'],
    mustInclude: 7,
  },
  {
    id: 'iq-spring-03',
    cat: 'spring',
    q: 'How does `@Transactional` work, and why does it fail on self-invocation?',
    answer: `\`@Transactional\` is metadata; a proxy does the work. At start-up an auto-proxy creator, a bean post-processor, wraps every bean with transactional methods, a CGLIB subclass in Boot, and other beans are injected with that proxy. A call through the proxy reaches \`TransactionInterceptor\`, which reads the attributes, asks the \`PlatformTransactionManager\` to begin or join a transaction, calls the target, and then commits, or rolls back on a \`RuntimeException\` or \`Error\`. A checked exception commits unless \`rollbackFor\` says otherwise.

The transaction is bound to the current thread: the manager stores the connection or \`EntityManager\` in \`TransactionSynchronizationManager\`. That is how repository calls further down join it, and why work handed to another thread, such as an \`@Async\` method, runs outside it.

Self-invocation fails because inside the bean, \`this\` is the target, not the proxy. When \`OrderService.importAll()\` calls \`this.place(order)\`, the call never passes an interceptor, so the \`@Transactional\` on \`place\` is ignored. In the course run on PostgreSQL that printed \`transaction active=false\`, each insert committed on its own, and a failed order stayed half-placed in the table. The same gap affects \`@Cacheable\`, \`@Async\` and \`@PreAuthorize\`, so it can be a security bug too.

My fixes, in order: move the method to another bean that the caller reaches through its proxy; use \`TransactionTemplate\` for an explicit boundary; inject the bean's own proxy through \`ObjectProvider\` as a stopgap. AspectJ weaving removes the gap at the cost of a special build.`,
    why: `This is the most common Spring internals probe. A 3 says "proxies, and self-calls bypass them". A 4 explains the interceptor flow, the thread-bound resources, the default rollback rules and a concrete consequence of the bypass, and ranks the fixes, noting that method security has the same gap. The trap is offering \`AopContext.currentProxy()\` as the first fix, or forgetting that checked exceptions commit.`,
    followUps: [
      { q: 'Does `@Transactional` work on a `private` method?', a: `No. A proxy can only intercept methods it can override or implement, so \`private\` and \`final\` methods never get a transaction, and a \`final\` class cannot be subclassed at all. Since Spring 6.0, \`protected\` and package-private methods work with class-based proxies. Kotlin classes need the all-open compiler plugin for the same reason.` },
      { q: 'Why does a `@Transactional` method called from `@PostConstruct` run without a transaction?', a: `\`@PostConstruct\` runs during initialisation on the raw object, before \`postProcessAfterInitialization\` replaces the bean with its proxy, so there is no interceptor in the call path yet. Do such work from an \`ApplicationReadyEvent\` listener that calls the bean through its proxy, or wrap it in a \`TransactionTemplate\`.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'A fixture of Spring interviews in recent banks and interview write-ups, often told as a debugging story',
    modules: ['m02', 'm06'],
    mustInclude: 8,
  },
  {
    id: 'iq-spring-04',
    cat: 'spring',
    q: 'What are inversion of control and dependency injection, and what does an `ApplicationContext` add to a `BeanFactory`?',
    answer: `Inversion of control means my classes no longer create or look up their collaborators; something outside decides which implementation they get and when it is built. Dependency injection is how Spring does it: \`OrderService\` declares a \`PaymentGateway\` constructor parameter, and the container passes in whichever bean is configured, \`PaySetuGateway\` in production or a fake in a test. The class stays plain Java and easy to test.

The container works in two phases. First it collects bean definitions: metadata about which class or factory method to call, the scope and the lifecycle methods, from component scanning, \`@Bean\` methods and, in Spring 7, \`BeanRegistrar\` implementations. Then \`refresh()\` creates the non-lazy singletons and resolves each dependency against those definitions, so a missing or ambiguous bean fails start-up instead of the first request.

\`BeanFactory\` is the core: definitions, creation and injection, implemented by \`DefaultListableBeanFactory\`. \`ApplicationContext\` wraps it and adds what an application needs: the \`Environment\` with profiles and properties, application events, resource loading, internationalised messages, eager creation of singletons, and automatic registration of the post-processors that make \`@Autowired\` and \`@PostConstruct\` work. A bare \`BeanFactory\` processes no annotations until you register those post-processors yourself, so applications always use a context; Boot creates one inside \`SpringApplication.run\`.`,
    why: `It is an opener, so the score comes from precision. A 3 defines the terms. A 4 explains the two phases, why wiring errors fail at start-up, and what the context adds, especially post-processor registration. The trap is describing DI as "Spring creates objects for you" without saying why it matters: replaceable collaborators and classes you can test without the container.`,
    followUps: [
      { q: 'Is a Spring singleton the same as the singleton pattern?', a: `No. A Spring singleton is one instance per container for one bean definition: two contexts, or two definitions of the same class, give two instances. The singleton pattern enforces one instance per class loader with a private constructor, which makes testing and substitution hard. Spring gives the sharing without the global state.` },
      { q: 'What is a service locator, and why avoid it?', a: `Calling \`context.getBean(...)\` from business code to fetch collaborators. It hides dependencies inside methods, couples the class to Spring, and fails only when that line runs, possibly in production. Inject the dependency instead, or an \`ObjectProvider\` when the lookup must be lazy or optional.` },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'Opens many Spring interviews at every level, in question banks and interview reports',
    modules: ['m02'],
  },
  {
    id: 'iq-spring-05',
    cat: 'spring',
    q: 'Constructor, setter or field injection: which do you use, and why?',
    answer: `Constructor injection by default. The dependencies are explicit in the signature, the fields can be \`final\`, and the object is complete the moment it exists, so it can never be used half-wired. A unit test builds it with \`new OrderService(fakeGateway, fixedClock)\`, without Spring or reflection. Since Spring 4.3 a class with one constructor needs no \`@Autowired\`. A constructor with eight parameters is a useful smell: the class does too much.

Setter injection is for genuinely optional dependencies that have a sensible default, or for collaborators that must be replaceable after construction, which is rare in services. Field injection, \`@Autowired\` on a private field, hides the dependencies, rules out \`final\`, needs reflection or a Spring context in tests, and lets the object exist with nulls between construction and injection.

Constructor injection has one consequence people discover late: a cycle between two beans fails at start-up with \`BeanCurrentlyInCreationException\`, because neither can be built first. I treat that as a design signal and break the cycle, rather than switching to field injection to hide it.

For optional or lazily needed collaborators, such as a loyalty client behind a feature flag, I inject \`ObjectProvider<LoyaltyClient>\` through the constructor and call \`getIfAvailable()\` when I need it.`,
    why: `Everyone says "constructor injection"; the score depends on the reasons. A 3 mentions immutability and testability. A 4 adds fail-fast completeness, the design signal of long constructors and cycles, and the right tool for optional dependencies. The trap is defending field injection as "less code", or treating setter injection as interchangeable with constructor injection.`,
    followUps: [
      { q: 'How do you inject an optional dependency with constructor injection?', a: `Take \`ObjectProvider<T>\` and call \`getIfAvailable()\` or \`ifAvailable(...)\`, or take \`Optional<T>\`, or mark the parameter \`@Nullable\` from JSpecify, which Spring 7 treats as optional. \`ObjectProvider\` is the most flexible, because it also defers creation and can stream several candidates in order.` },
      { q: 'Can you unit test a field-injected class?', a: `Yes, but only through reflection, Mockito's \`@InjectMocks\` or a Spring test context, all of which hide what the class needs and keep passing quietly when a new field is added. With a constructor, the compiler tells every test about a new dependency. That feedback is the real benefit.` },
    ],
    difficulty: 'Easy',
    type: 'Trade-off',
    freq: 'Very often',
    freqNote: 'Very common in Spring screens; question banks list constructor versus setter injection as a standard item',
    modules: ['m02'],
  },
  {
    id: 'iq-spring-06',
    cat: 'spring',
    q: 'What does `@SpringBootApplication` do, and why does the package of the main class matter?',
    answer: `\`@SpringBootApplication\` combines three annotations. \`@SpringBootConfiguration\` marks the class as a \`@Configuration\`. \`@ComponentScan\` scans the main class's package and all its sub-packages for \`@Component\`, \`@Service\`, \`@Repository\`, \`@Controller\` and \`@Configuration\` classes, with filters that skip auto-configuration classes. \`@EnableAutoConfiguration\` imports the auto-configurations from every Boot module on the classpath, after my own configuration, so they can back off. It also records the main class's package with \`@AutoConfigurationPackage\`, which JPA entity scanning and Spring Data repositories use as their default base package.

So the package is a decision. With the main class in \`in.rasoirush.order\`, everything under it is found: \`in.rasoirush.order.web\`, \`in.rasoirush.order.payment\`. A class in a sibling package such as \`in.rasoirush.common\` is skipped without a warning, and the failure shows up later as \`NoSuchBeanDefinitionException\` or a repository that does not exist. The fix is to move the main class to the root package, or to add \`scanBasePackages\`, \`@EnableJpaRepositories\` and \`@EntityScan\` deliberately; shared code is usually better packaged as a starter.

I keep the scan to the service's root package, because every scanned class costs start-up time and a broad scan of a shared library can pick up beans nobody intended. The \`exclude\` attribute switches off specific auto-configurations when needed.`,
    why: `A simple question, so precision matters. A 3 names the three annotations. A 4 explains the scanning boundary and its silent failure mode, the auto-configuration package that JPA and Spring Data use, and the ordering that lets Boot back off. The trap is putting the main class in a sub-package and fixing it with ever wider \`scanBasePackages\`.`,
    followUps: [
      { q: 'What is the difference between `@SpringBootApplication` and `@EnableAutoConfiguration`?', a: `\`@EnableAutoConfiguration\` only imports the auto-configurations. \`@SpringBootApplication\` adds component scanning from its package and marks the class as configuration. You would use \`@EnableAutoConfiguration\` alone in an unusual setup, such as a test configuration that imports exactly the beans it needs; services use the combined annotation.` },
      { q: 'Can a Spring Boot application run without a web server?', a: `Yes. Boot deduces the type from the classpath: without Spring MVC and a servlet container it starts a plain context, and \`spring.main.web-application-type=none\` forces that even when they are present. That suits batch jobs, Kafka consumers and command-line tools, which exit when their work is done unless non-daemon threads keep running.` },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'A staple of Spring Boot question banks and of screens for two to five years of experience',
    modules: ['m03', 'm02'],
  },
  {
    id: 'iq-spring-07',
    cat: 'spring',
    q: 'Two beans implement `PaymentGateway`. How does Spring choose one, and how do you control it?',
    answer: `Spring matches by type first. For a single injection point with several candidates it narrows them in a fixed order: candidates that fail a \`@Qualifier\` are dropped; then a bean marked \`@Primary\` wins; otherwise a bean whose name equals the parameter name; otherwise the one with the highest \`@Priority\`. If more than one is left, start-up fails with \`NoUniqueBeanDefinitionException\`. Spring 6.2 added \`@Fallback\`, the opposite of \`@Primary\`: such a bean is chosen only when no other candidate remains.

For Rasoi Rush, \`PaySetuGateway\` handles UPI and \`CashOnDeliveryGateway\` handles cash. I mark the default with \`@Primary\` and name the exception where needed, \`@Qualifier("cashOnDeliveryGateway")\` in the refund flow, or better a custom qualifier annotation such as \`@CashOnDelivery\`, which a typo cannot break.

When I want all of them, I inject \`List<PaymentGateway>\`, sorted by \`@Order\`, or \`Map<String, PaymentGateway>\` keyed by bean name, and pick one at run time from the order's payment method. \`@Order\` only sorts collections; it never picks a single candidate, which surprises people.

Matching by parameter name relies on the \`-parameters\` compiler flag, which Boot's parent POM sets. I do not rely on it for real decisions: renaming a parameter in a refactor can change which bean is injected, and a build without the flag fails at start-up.`,
    why: `It checks whether you know the resolution order and prefer explicit wiring. A 3 knows \`@Qualifier\` and \`@Primary\`. A 4 gives the order, knows that \`@Order\` only sorts collections, uses collection injection for strategy selection, and avoids depending on parameter names. Mentioning \`@Fallback\` shows current knowledge. The trap is \`@Order(1)\` to choose a default.`,
    followUps: [
      { q: '`@Primary` or `@Qualifier`: which wins?', a: `A \`@Qualifier\` at the injection point wins, because qualifiers narrow the candidates before \`@Primary\` is considered. \`@Primary\` sets the default for injection points that do not say otherwise, and \`@Qualifier\` is the explicit exception. Using both is normal: one default, a few deliberate exceptions.` },
      { q: 'How would you choose a gateway per request instead of per injection point?', a: `Inject a \`Map<String, PaymentGateway>\` or a \`List\` and look the gateway up by the order's payment method, or give each implementation a \`supports(PaymentMethod)\` method and pick the first that matches. The choice then happens at run time, in plain code you can unit test, rather than in the container.` },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'A common follow-up to dependency-injection questions in banks and interview reports, usually as `@Qualifier` versus `@Primary`',
    modules: ['m02'],
  },
  {
    id: 'iq-spring-08',
    cat: 'spring',
    q: '`@ConfigurationProperties` or `@Value`: when do you use each?',
    answer: `For anything beyond a single value I bind a prefix into a \`@ConfigurationProperties\` record. Boot's \`Binder\` binds \`rasoi.paysetu.*\` into \`PaySetuProperties(URI baseUrl, Duration timeout, String webhookSecret)\` through the constructor, converts \`3s\` to a \`Duration\` and \`10MB\` to a \`DataSize\`, and accepts relaxed names: \`base-url\` in YAML, or \`RASOI_PAYSETU_BASEURL\` as an environment variable. With \`@Validated\` and Jakarta constraints, a missing secret or a negative fee stops start-up with a report naming the property, the value's origin and the reason, so a bad rollout fails on its first pod. The configuration processor generates metadata for IDE completion and for the properties migrator. New in Boot 4.2, placeholders inside \`@DefaultValue\` are resolved, so one shared default such as \`\${rasoi.defaults.http-timeout:3s}\` can serve several clients.

\`@Value("\${rasoi.delivery.promise-minutes:20}")\` injects one value, with an optional default after the colon. It is fine for a one-off, and it is the only one of the two that evaluates SpEL, \`#{...}\`. Its weaknesses are scattering, the same key read in five classes with five defaults, and limited relaxed binding.

Two traps. Plain Spring without a conversion service turns a comma-separated \`@Value\` into a one-element \`List<String>\`, while Boot's \`ApplicationConversionService\` splits it. And a properties record prints every component in its generated \`toString()\`, so I override it when the record holds a secret.`,
    why: `It tests whether you treat configuration as typed, validated input. A 3 says \`@ConfigurationProperties\` groups values. A 4 adds constructor binding into records, relaxed binding with the environment-variable form, validation that fails the rollout early, metadata, and the SpEL niche of \`@Value\`. The trap is dozens of \`@Value\` fields whose defaults drift apart.`,
    followUps: [
      { q: 'How do you bind a list from environment variables?', a: `Use the index in the name: \`RASOI_STORES_0=PNQ-BANER\` and \`RASOI_STORES_1=PNQ-KOTHRUD\` bind to \`rasoi.stores[0]\` and \`rasoi.stores[1]\`, or set \`RASOI_STORES=PNQ-BANER,PNQ-KOTHRUD\` and let the conversion service split it. The environment form of a canonical key is upper case, with dots turned into underscores and dashes removed.` },
      { q: 'Do `@DefaultValue` values appear in the `Environment`?', a: `No. The binder applies them to the properties object only, so a \`@Value\` or a condition that reads the same key does not see them and needs its own default. That is one more reason to inject the properties record everywhere instead of reading keys directly.` },
    ],
    difficulty: 'Easy',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: 'A regular configuration question in Spring Boot banks and experienced screens',
    modules: ['m02', 'm03'],
  },
  {
    id: 'iq-spring-09',
    cat: 'spring',
    q: 'What is a Spring Boot starter, and what changed about starters and modules in Boot 4?',
    answer: `A starter is a POM with no code: a curated set of dependencies for one capability. \`spring-boot-starter-webmvc\` brings the core starter, Jackson, Tomcat and the \`spring-boot-webmvc\` module. Versions come from one bill of materials, \`spring-boot-dependencies\` 4.2.1, which \`spring-boot-starter-parent\` inherits along with plugin defaults such as the \`-parameters\` compiler flag. So I declare starters without versions and upgrade by changing one number. For an urgent CVE I override one managed property, such as \`tomcat.version\`, and remove it at the next Boot patch.

Boot 4 split the old single \`spring-boot-autoconfigure\` jar into one module per technology, such as \`spring-boot-jdbc\`, \`spring-boot-flyway\` and \`spring-boot-webmvc\`, each carrying its own auto-configuration. The rule is now "no module, no auto-configuration". In the course's Flyway run, \`flyway-core\` alone, the Boot 3 habit, put the library on the classpath but not \`FlywayAutoConfiguration\`, and the schema stayed empty without a warning. \`spring-boot-starter-flyway\` fixed it.

Several starters were renamed: \`spring-boot-starter-web\` became \`spring-boot-starter-webmvc\`, \`-aop\` became \`-aspectj\`, and the OAuth2 resource-server starter gained a \`security-\` prefix. Each technology also has a test starter, such as \`spring-boot-starter-webmvc-test\`. For migrations, the \`spring-boot-starter-classic\` starters put every module back on the classpath; I treat them as scaffolding to remove.`,
    why: `Easy to answer superficially. A 3 says starters bundle dependencies. A 4 explains the BOM and how to override one version safely, and knows Boot 4's per-technology modules with their silent-disappearance trap and the renamed starters. The trap is pinning versions of Boot-managed libraries "to be safe", which breaks the combination Boot tested.`,
    followUps: [
      { q: 'How do you check which version of a library Boot actually gives you?', a: `Run \`./mvnw dependency:tree -Dincludes=org.apache.tomcat.embed\` or \`dependency:list\`, or read the running service's SBOM at \`/actuator/sbom/application\`, which Boot's parent generates at build time. The SBOM answers "is this pod running the vulnerable version" from production itself, rather than from an old build log.` },
      { q: 'Why might a feature disappear after a Boot 4 upgrade without any error?', a: `Its auto-configuration now lives in a separate module that the old dependency list does not bring in, so nothing configures the feature and nothing fails. Test the features you rely on, such as a migration having run or a bean existing, and read the condition report after upgrading: a class missing from the report was never on the classpath.` },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'Starters are a staple of Spring Boot banks; the Boot 4 module change is a newer follow-up in 2026 write-ups',
    modules: ['m03'],
  },
  {
    id: 'iq-spring-10',
    cat: 'spring',
    q: 'How do you run code at start-up in Spring Boot, and which hook fits which job?',
    answer: `It depends on what the code needs and on what should happen if it fails.

\`@PostConstruct\` runs per bean, after injection and before the bean is handed to others. It suits cheap checks of the bean's own state. It runs on the raw object before any proxy exists, so \`@Transactional\` and \`@Async\` do nothing there, and an exception fails start-up.

\`SmartInitializingSingleton.afterSingletonsInstantiated()\` runs once every singleton exists, still inside the refresh. \`SmartLifecycle.start()\` is for components that run while the application runs, such as a stock-sync poller or a message consumer: it starts after all beans are ready, in phase order, and its \`stop()\` is called on shutdown.

\`ApplicationRunner\` and \`CommandLineRunner\` run after the context has refreshed and the web server is up, but before readiness turns to \`ACCEPTING_TRAFFIC\`. An exception there fails start-up, which is right for something the service cannot work without, such as loading the delivery-slot table. A slow runner delays readiness, so remote calls inside it need timeouts.

An \`@EventListener(ApplicationReadyEvent.class)\` runs after readiness, for work that should not block traffic, such as warming the catalogue-service cache. Early events such as \`ApplicationEnvironmentPreparedEvent\` fire before any bean exists, so their listeners must be registered with \`SpringApplication.addListeners\` or in \`spring.factories\`.`,
    why: `The interviewer checks whether you match the hook to the failure mode. A 3 lists \`@PostConstruct\` and \`CommandLineRunner\`. A 4 explains the ordering relative to proxies, the web server and readiness, says which hooks fail start-up, and knows why early listeners cannot be beans. The trap is calling transactional or remote code from \`@PostConstruct\`.`,
    followUps: [
      { q: '`ApplicationRunner` or `CommandLineRunner`?', a: `They run at the same point and differ only in their arguments: \`CommandLineRunner\` receives the raw \`String[]\`, \`ApplicationRunner\` an \`ApplicationArguments\` object that parses \`--name=value\` options. Order several runners with \`@Order\`. I prefer \`ApplicationRunner\` for readability; the behaviour is the same.` },
      { q: 'How do you take a pod out of rotation while a long cache rebuild runs?', a: `Publish \`AvailabilityChangeEvent.publish(context, ReadinessState.REFUSING_TRAFFIC)\` before the rebuild and \`ACCEPTING_TRAFFIC\` after it. The readiness probe then fails, Kubernetes stops sending traffic to that pod, and liveness stays healthy, so the pod is not restarted while it works.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'A common practical question in Spring Boot banks and screens',
    modules: ['m02', 'm03'],
  },
  {
    id: 'iq-spring-11',
    cat: 'spring',
    q: 'Explain the main bean scopes. What goes wrong when a prototype bean is injected into a singleton?',
    answer: `A scope decides how many instances the container creates and how long they live. \`singleton\`, the default, is one instance per container, shared by every request thread, so it must not hold per-request state in its fields. \`prototype\` creates a new instance for every injection or \`getBean\` call, and the container then forgets it: no destroy callbacks run. Web contexts add \`request\` and \`session\`, one instance per HTTP request or session, and \`application\`, one per servlet context.

The problem: injection happens once, when the singleton is built. A prototype injected into a singleton is therefore created once and kept for ever, and the scope does nothing. In the course run, \`SharedListStation\` kept \`PickList#1\`, and Rohan's HSR Layout order came out with Ananya's Baner SKUs in it.

Three fixes work. Inject \`ObjectProvider<PickList>\` and call \`getObject()\` for each order. Declare an abstract \`@Lookup\` method, which Spring overrides to return a fresh instance. Or use a scoped proxy, which is right for request and session scope but a trap for prototype: the proxy fetches a new target on every method call, so \`add()\` and \`describe()\` met two different lists and the recorded list came back empty.

Often the best fix is that the object should not be a bean at all. A pick list is per-order data with no dependencies, so \`new PickList()\` inside the method is simpler and thread-safe.`,
    why: `Scopes are basic; the follow-up separates levels. A 3 defines the scopes. A 4 explains that injection happens once, gives the three fixes with the scoped-proxy caveat, and notes that per-request data usually should not be a bean. The trap is making the singleton's methods \`synchronized\`, which serialises requests and still shares the state.`,
    followUps: [
      { q: 'Is a singleton bean thread-safe?', a: `Only if you make it so. Spring creates one instance and every request thread calls it concurrently; the container adds no locking. Stateless services with final, thread-safe collaborators are safe. A mutable field, such as a \`SimpleDateFormat\` or a running total, is shared state and needs immutability, a thread-safe type or a lock.` },
      { q: 'How does a request-scoped bean work inside a singleton controller?', a: `The controller receives a scoped proxy, a CGLIB subclass that looks up the current request's instance through \`RequestContextHolder\` on every call, so one controller sees a different target per request. Outside a request thread, for example in an \`@Async\` method, the lookup fails with an exception saying no thread-bound request was found.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'Bean scopes are a staple of Spring banks and screens; the prototype-in-singleton follow-up appears in experienced rounds',
    modules: ['m02'],
  },
  {
    id: 'iq-spring-12',
    cat: 'spring',
    q: 'What is the difference between a `BeanFactoryPostProcessor` and a `BeanPostProcessor`, and where in the lifecycle do proxies appear?',
    answer: `They act in different phases. A \`BeanFactoryPostProcessor\` runs after all bean definitions are registered and before any ordinary bean exists, and it changes definitions, never instances. \`PropertySourcesPlaceholderConfigurer\` resolves \`\${...}\` placeholders this way, and \`ConfigurationClassPostProcessor\`, a registry post-processor, is what parses \`@Configuration\`, \`@ComponentScan\`, \`@Import\` and auto-configuration in the first place.

A \`BeanPostProcessor\` sees each new instance around its initialisation: \`postProcessBeforeInitialization\`, then \`@PostConstruct\`, \`afterPropertiesSet\` and the init method, then \`postProcessAfterInitialization\`. It may return a different object. Most annotation behaviour lives here: \`AutowiredAnnotationBeanPostProcessor\` injects \`@Autowired\` and \`@Value\`, \`CommonAnnotationBeanPostProcessor\` runs \`@PostConstruct\`, and the auto-proxy creator wraps a bean in \`postProcessAfterInitialization\` when an advisor matches, for \`@Transactional\`, \`@Cacheable\`, \`@Async\` or my own aspects. That is why other beans receive the proxy, and why \`@PostConstruct\` runs on the raw object.

Two rules follow. Post-processors must exist before ordinary beans, so their \`@Bean\` methods should be \`static\`; otherwise the configuration class and everything it needs are created early, and Spring logs that those beans are "not eligible for getting processed by all BeanPostProcessors", which means no proxies for them. And a post-processor should not depend on business beans, for the same reason.

In a circular reference, a \`SmartInstantiationAwareBeanPostProcessor\` can hand out the proxy early, which is how the auto-proxy creator avoids injecting the raw object.`,
    why: `This is a container-internals probe. A 3 says one works on definitions and the other on instances. A 4 names real implementations, places proxy creation in \`postProcessAfterInitialization\`, explains the \`static @Bean\` rule and its warning, and connects it to \`@PostConstruct\` behaviour. The trap is writing a \`BeanPostProcessor\` that injects services, which silently disables their proxies.`,
    followUps: [
      { q: 'When would you write your own post-processor?', a: `Rarely in application code. A \`BeanPostProcessor\` suits cross-cutting wrapping, such as adding a correlation-ID interceptor to every \`RestClient.Builder\`, though Boot's customiser interfaces usually do that with less code. Registering beans from configuration is better done with a Spring 7 \`BeanRegistrar\`, which also works with AOT processing and native images.` },
      { q: 'What does "not eligible for auto-proxying" in the log mean?', a: `A bean was created before the auto-proxy creator was registered, usually because a post-processor or its non-static \`@Bean\` method depended on it. That bean will never get a proxy, so its \`@Transactional\` or \`@Cacheable\` annotations do nothing. Make the post-processor's \`@Bean\` method \`static\` and remove the dependency.` },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'Asked in senior Spring rounds that probe container internals, as a deeper form of the bean-lifecycle question',
    modules: ['m02'],
  },
  {
    id: 'iq-spring-13',
    cat: 'spring',
    q: 'Why does a circular dependency fail at start-up in Spring Boot, and how do you fix it properly?',
    answer: `With constructor injection, \`OrderService\` needs \`InventoryService\` to be built first and \`InventoryService\` needs \`OrderService\`, so neither can be created, and the container fails with \`BeanCurrentlyInCreationException\`; the "APPLICATION FAILED TO START" report draws the cycle.

Plain Spring could resolve cycles between field-injected singletons. \`DefaultSingletonBeanRegistry\` keeps three maps: finished singletons, early references already handed out, and factories that create an early reference. After constructing a bean and before injecting its fields, Spring registers such a factory, so the cycle partner receives the half-built bean through \`getEarlyBeanReference\`, which also lets the auto-proxy creator hand out the proxy instead of the raw object. Since Boot 2.6, \`spring.main.allow-circular-references\` is \`false\`, so the same code fails in Boot unless you switch it back on.

I do not switch it on, and I do not convert to field injection to make the error go away. A cycle usually means responsibilities are tangled. The fixes, best first: extract the shared logic into a third bean that both depend on, such as a \`StockReservations\` component; invert one direction with an event, so \`InventoryService\` publishes \`StockReserved\` and \`OrderService\` listens; or, as a stopgap, put \`@Lazy\` on one constructor parameter, which injects a proxy that resolves the target on first use.

In the Rasoi Rush order flow the event also decouples the modules, which pays off later when they become separate services.`,
    why: `Interviewers want to see that you treat cycles as design feedback. A 3 knows \`@Lazy\` and field injection as workarounds. A 4 explains why constructor cycles cannot work, how early references made field cycles work, and Boot's default since 2.6, then fixes the design. The trap is \`allow-circular-references=true\` as the solution.`,
    followUps: [
      { q: 'How can early references break proxies?', a: `If a cycle partner receives the raw object early and a later post-processor wraps the bean differently, the partner holds an object that is not the final bean. Spring detects this and fails with a message about a bean injected into other beans "in its raw version as part of a circular reference".` },
      { q: 'Does `@Lazy` have a cost?', a: `It injects a proxy that resolves the real bean on the first call, so a wiring error moves from start-up to the first request, and every call goes through one more indirection. It also hides the cycle instead of removing it. Use it as a stopgap with a comment and a ticket, not as the design.` },
    ],
    difficulty: 'Hard',
    type: 'Debugging',
    freq: 'Often',
    freqNote: 'Common in experienced Spring rounds, often from a real start-up failure after an upgrade',
    modules: ['m02'],
  },
  {
    id: 'iq-spring-14',
    cat: 'spring',
    q: '`@Component` or `@Bean`, and what does `proxyBeanMethods` change in a `@Configuration` class?',
    answer: `\`@Component\`, with its stereotypes \`@Service\`, \`@Repository\` and \`@Controller\`, marks my own class for component scanning; the class itself is the bean definition. \`@Bean\` is a factory method in a \`@Configuration\` class whose return value becomes the bean. I use it for third-party classes I cannot annotate, such as a \`Clock\` or the \`RestClient\` for PaySetu, and when creation needs logic or a choice between implementations.

By default a \`@Configuration\` class is subclassed with CGLIB. When one \`@Bean\` method calls another, the subclass intercepts the call and returns the existing singleton, so \`slaTimer()\` calling \`clock()\` shares the container's \`Clock\`. With \`@Configuration(proxyBeanMethods = false)\`, lite mode, there is no subclass: the call is plain Java and creates a second \`Clock\`, as the course run showed. Lite mode starts faster, allows \`final\` configuration classes and suits AOT processing; Boot's own \`@AutoConfiguration\` classes use it.

The rule that makes lite mode safe is to declare collaborators as method parameters instead of calling \`@Bean\` methods:

\`\`\`java
@Configuration(proxyBeanMethods = false)
class DispatchConfig {
    @Bean Clock clock() {
        return Clock.system(ZoneId.of("Asia/Kolkata"));
    }
    @Bean SlaTimer slaTimer(Clock clock) {    // a parameter, not clock()
        return new SlaTimer(clock, Duration.ofMinutes(20));
    }
}
\`\`\`

\`@Bean\` methods inside a \`@Component\` class also work, but always in lite mode, which is a common source of duplicate objects.`,
    why: `It checks whether you know what the container does with configuration classes. A 3 contrasts scanning with factory methods. A 4 explains the CGLIB interception, the duplicate-object bug in lite mode, why Boot uses lite mode, and the parameter-injection rule. The trap is calling \`@Bean\` methods directly in a class that someone later switches to \`proxyBeanMethods = false\`.`,
    followUps: [
      { q: 'Why must a `BeanPostProcessor` `@Bean` method be `static`?', a: `A non-static method needs an instance of the configuration class, so Spring creates that class, and everything it depends on, before the post-processors are registered. Those early beans then miss post-processing, including proxies. A \`static\` method can be called without creating the configuration instance.` },
      { q: 'What is `BeanRegistrar` in Spring 7?', a: `An interface for registering beans in code: its \`register(BeanRegistry, Environment)\` method can loop over configuration, for example one dispatch queue per dark store, and register each bean with a supplier, scope and flags. You bring it in with \`@Import\`. It replaces most hand-written registry post-processors and works with AOT, because suppliers are plain functions.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'The `@Bean` versus `@Component` comparison is common in banks; `proxyBeanMethods` appears in deeper Spring rounds',
    modules: ['m02'],
  },
  {
    id: 'iq-spring-15',
    cat: 'spring',
    q: 'How do profiles and property precedence work in Spring Boot, and how do you find where a value came from?',
    answer: `Every value comes from the \`Environment\`, an ordered list of property sources in which the first source holding the key wins. Roughly from the top: test properties, command-line arguments, \`SPRING_APPLICATION_JSON\`, system properties, environment variables, config files, then \`@PropertySource\` files and defaults. Within config files the order surprises people: a file outside the jar beats a profile-specific file inside it. In the course run, \`./config/application.properties\` with a page size of 30 beat the packaged \`prod\` document with 50.

Profiles choose beans and documents. \`@Profile("dev")\` registers a bean only when \`dev\` is active; \`spring.config.activate.on-profile: prod\` applies one YAML document only then; \`spring.profiles.group.prod=paysetu-live,pg-primary\` gives an environment one name that activates several profiles. I activate them with \`SPRING_PROFILES_ACTIVE\`, and I guard fakes with a positive profile, \`@Profile("dev")\`, never \`@Profile("!prod")\`, because a new \`staging\` environment would then get the fake PaySetu client.

My rule is that profiles select capabilities and properties carry values. Values that differ between environments come from the platform, ConfigMaps and environment variables, so one image moves unchanged from test to production.

To find where a value came from, I ask the running service. \`GET /actuator/env/rasoi.catalogue.page-size\` lists the value in each source, in precedence order, and marks the winner, with values masked by default; \`/actuator/configprops\` shows what was actually bound.`,
    why: `It checks whether you can explain and debug configuration, not only set it. A 3 lists the sources. A 4 knows that external files beat packaged profile files, uses profile groups, avoids negative profiles for fakes, separates beans from values, and debugs with the \`env\` endpoint. The trap is one giant profile per environment that overrides dozens of values.`,
    followUps: [
      { q: 'Which profile is active if you set none?', a: `The profile named \`default\`. Beans with \`@Profile("default")\` and an \`application-default.yaml\` apply only then, and they disappear as soon as any other profile is activated, which surprises teams that use \`default\` for local settings. An explicit \`dev\` profile for local work is clearer.` },
      { q: 'How do you override one property for one pod without rebuilding?', a: `Set an environment variable in that pod's spec, such as \`RASOI_CATALOGUE_PAGESIZE=10\`, or pass a command-line argument; both beat the packaged files. Use the canonical environment form: upper case, dots turned into underscores, dashes removed. The change needs a restart, because Boot reads its configuration at start-up.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'Profiles are a staple of Spring Boot banks; "which value wins" is a common follow-up for experienced roles',
    modules: ['m02', 'm03'],
  },
  {
    id: 'iq-spring-16',
    cat: 'spring',
    q: 'How does Spring AOP work, and when does Spring use a JDK dynamic proxy rather than a CGLIB proxy?',
    answer: `Spring AOP is proxy-based. An aspect is a bean whose advice methods, \`@Before\`, \`@AfterReturning\`, \`@AfterThrowing\`, \`@After\` and \`@Around\`, run at join points chosen by pointcuts such as \`execution(* in.rasoirush.order..*Service.*(..))\` or \`@annotation(in.rasoirush.payment.Audited)\`. An advisor pairs one pointcut with one piece of advice. At start-up the auto-proxy creator checks each bean against all advisors and, if any match, stores a proxy whose interceptor chain runs the advice and finally calls the target.

There are two proxy types. A JDK dynamic proxy implements the bean's interfaces, so it can be injected only as those interfaces and intercepts only interface methods. A CGLIB proxy is a generated subclass, such as \`PaySetuGateway$$SpringCGLIB$$0\`, so it can be injected as the class and intercepts any non-private, non-final method. Plain Spring uses a JDK proxy when the bean implements an interface; Boot sets \`spring.aop.proxy-target-class=true\`, so it uses CGLIB, and Spring 7's \`@Proxyable\` overrides the choice per bean.

The limits follow from the mechanism. Only calls that go through the proxy are advised, so self-calls, constructors, field access and objects created with \`new\` are not. With CGLIB, a \`final\` method runs on the proxy instance itself, whose fields are empty because Objenesis created it without running the constructor. Order matters too: an aspect with an explicit \`@Order\` runs outside the transaction advisor, which has the lowest precedence. AspectJ weaving removes these limits at the cost of a special compiler or agent.`,
    why: `It tests whether you can predict when advice runs. A 3 defines aspect, pointcut and advice. A 4 explains how the proxy type is chosen and what it can be injected as, the Boot default, which calls are never advised, and the \`final\`-method trap. Knowing that an aspect's order relative to the transaction matters shows real use. The trap is assuming AOP intercepts every method call.`,
    followUps: [
      { q: 'Why did `getBean(PaySetuGateway.class)` fail when the bean had a JDK proxy?', a: `The proxy implements \`PaymentGateway\` but is not a \`PaySetuGateway\`, so no bean matches the class type, and Spring throws \`NoSuchBeanDefinitionException\`. Inject the interface, or use class-based proxies, which Boot does by default.` },
      { q: 'Do you need `spring-boot-starter-aspectj` for `@Transactional`?', a: `No. Transactions, caching and \`@Async\` use Spring's own proxy infrastructure and work without it. The starter, renamed from \`spring-boot-starter-aop\` in Boot 4, brings \`aspectjweaver\` and enables \`@EnableAspectJAutoProxy\`, which you need only for your own \`@Aspect\` classes, such as a timing aspect.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'A standard Spring AOP question in banks; the proxy-type detail separates experienced candidates',
    modules: ['m02'],
  },
  {
    id: 'iq-spring-17',
    cat: 'spring',
    q: 'An `@Async` method still runs on the caller\'s thread, or its errors vanish. What are the usual causes?',
    answer: `\`@Async\` works only when async support is switched on with \`@EnableAsync\`, the call goes through the proxy, and the method can be intercepted: not \`private\`, not \`final\`. The commonest failure is self-invocation: \`sendSms\` called from another method of the same class runs on the caller's thread, and the course run printed \`main\` for exactly that.

Errors vanish because of the return type. A \`void\` method's exception goes to the \`AsyncUncaughtExceptionHandler\`, which by default only logs it, so the caller never knows. I return \`CompletableFuture<T>\` when the caller must react, and otherwise configure a handler that records a metric.

The executor is the production issue. Plain Spring falls back to \`SimpleAsyncTaskExecutor\`, a new thread per call. Boot's auto-configured executor has 8 core threads and an unbounded queue, so during an IPL-final burst 10,000 SMS tasks wait in memory while delays grow. I define a bounded \`ThreadPoolTaskExecutor\` with named threads and a rejection policy, or, with virtual threads enabled, put a concurrency limit in front of the SMS gateway.

Finally, context does not follow the task. The transaction, the security context and the MDC correlation ID are thread-bound, so the async method runs outside the caller's transaction and logs without \`correlationId\` unless a \`TaskDecorator\` copies the MDC. A notification that must wait for the order to commit belongs in a \`@TransactionalEventListener\` marked \`@Async\`, not in a plain async call made inside the transaction.`,
    why: `It checks whether you know that \`@Async\` is a proxy feature with an executor behind it. A 3 finds the self-invocation. A 4 also covers lost exceptions on \`void\` methods, the unbounded default queue, and the loss of transaction, security and MDC context on the new thread. The trap is fixing slowness by marking more methods \`@Async\` without sizing the executor.`,
    followUps: [
      { q: 'How do you carry the correlation ID into an `@Async` method?', a: `Register a \`TaskDecorator\` bean that copies \`MDC.getCopyOfContextMap()\` into the task and clears it afterwards; Boot applies it to its auto-configured executor. With Micrometer Tracing, \`spring.task.execution.propagate-context=true\` adds Spring's \`ContextPropagatingTaskDecorator\`, which carries the trace context and the IDs it puts in the MDC.` },
      { q: 'Is `@Async` a good way to send messages that must not be lost?', a: `No. The task lives only in memory, so a restart, a deploy or an \`OOMKilled\` pod loses whatever is queued, and nothing retries it. For messages that must survive, write an outbox row in the same transaction as the business change and let a relay publish it, as the M11 saga does.` },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'Asked in experienced Spring rounds as a debugging question; less common than the `@Transactional` variant',
    modules: ['m02', 'm03'],
  },
  {
    id: 'iq-spring-18',
    cat: 'spring',
    q: 'A `@Cacheable` method hits the database every time, or serves stale data. What do you check?',
    answer: `For misses on every call I check the proxy first. Caching must be switched on with \`@EnableCaching\`; without it Boot creates no \`CacheManager\` and every annotation is silently ignored. The call must also go through the proxy: a \`@Cacheable\` method called from another method of the same bean sends SQL every time. Then the key. By default \`SimpleKeyGenerator\` uses all the arguments, so a method taking \`(sku, requestTime)\` never repeats a key. I name the key, \`key = "#sku"\`, and give each result type its own cache name, because the method name is not part of the key.

For stale data I look at timing. An eviction that runs before the transaction commits lets another request reload the old row and cache it again. A transaction-aware cache manager, \`RedisCacheManagerBuilder.transactionAware()\`, defers puts and evictions until after the commit. Every entry also needs a time to live, such as \`spring.cache.redis.time-to-live\`, so a missed eviction heals itself.

Two more traps. A local cache on four catalogue-service pods cannot be evicted on the other three, which is why Rasoi Rush prices live in Redis. And a hot key that expires at the evening peak sends every request to PostgreSQL at once. \`@Cacheable(sync = true)\` coalesces the loads per key with a local cache such as Caffeine, but with Redis the default cache writer does not lock: in the course's stampede run, 100 concurrent callers still caused 100 database loads.`,
    why: `This applies proxy knowledge to caching and adds consistency. A 3 finds the self-invocation. A 4 also checks \`@EnableCaching\`, key generation, eviction timing relative to the transaction, TTLs as a safety net, invalidation across instances, and what \`sync = true\` really does with Redis. The trap is caching without a TTL and hoping every eviction fires.`,
    followUps: [
      { q: 'Should `@Cacheable` cache `null` or empty results?', a: `It depends on the cost of misses. Caching a "not found" briefly protects the database from repeated lookups of unknown SKUs, which matters with bad clients or scrapers, but a re-listed product then stays invisible until the entry expires. Use a short TTL for such entries, or \`unless = "#result == null"\` when absent values become present quickly.` },
      { q: 'Where would you put `@Cacheable`: repository, service or controller?', a: `On a service method that represents a stable read, such as \`priceFor(sku)\`, called through the proxy from controllers or other services. Repositories are too low, because entities with lazy associations do not cache well, and controllers are too high, because the key then depends on request details. Cache records or DTOs, not entities.` },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'Comes up in rounds for services with caching; the proxy cause overlaps with the `@Transactional` question',
    modules: ['m02', 'm07'],
  },
  {
    id: 'iq-spring-19',
    cat: 'spring',
    q: '`@EventListener` or `@TransactionalEventListener`: when does each run, and what can still go wrong?',
    answer: `Spring's events are synchronous by default. \`publishEvent(new OrderPlaced(...))\` calls every matching \`@EventListener\` in the publisher's thread, inside its transaction, before \`publishEvent\` returns, and a listener's exception reaches the caller. That is fine for in-process decoupling, but an SMS sent from a plain listener goes out even if the order transaction then rolls back.

\`@TransactionalEventListener\` binds the listener to the transaction. The default phase, \`AFTER_COMMIT\`, runs it only after a successful commit, still on the same thread; \`AFTER_ROLLBACK\`, \`AFTER_COMPLETION\` and \`BEFORE_COMMIT\` cover the other cases. With no transaction active it does not run at all unless \`fallbackExecution = true\`, which surprises people the first time they publish from a non-transactional method.

What can still go wrong? After commit, the transaction is over but its resources are still bound, so a listener that writes needs \`REQUIRES_NEW\`. Spring enforces this when it registers the listener: in Framework 7.1, a \`@Transactional\` listener for any phase except \`BEFORE_COMMIT\` must use \`REQUIRES_NEW\` or \`NOT_SUPPORTED\`, or start-up fails. The listener still runs in the request thread, so a slow SMS gateway slows checkout; I mark it \`@Async\` with a bounded executor. And it is not atomic with the commit: if the pod dies in between, Ananya never gets her SMS.

So a notification I can afford to lose gets an async after-commit listener. An event other services depend on, such as \`OrderPlaced\` for payment-service, goes into an outbox row in the same transaction, and a relay publishes it to Kafka.`,
    why: `It checks whether you understand transaction phases and the limits of in-process events. A 3 knows that after-commit listeners exist. A 4 explains synchronous delivery, the skip when no transaction is active, the \`REQUIRES_NEW\` rule for writes, the latency added to the request thread, and the crash window that leads to the outbox. The trap is treating an after-commit listener as reliable messaging.`,
    followUps: [
      { q: 'Can one listener publish further events?', a: `Yes: return a value or a collection from an \`@EventListener\` method and Spring publishes it as a new event, or inject the publisher. Keep chains short, because synchronous chains add latency and make the flow hard to follow; beyond two steps, an explicit orchestrating service or Spring Modulith's event publication registry is clearer.` },
      { q: 'How do you test a `@TransactionalEventListener`?', a: `Run the publishing service in a real transaction that commits, for example in a \`@SpringBootTest\` whose test method is not \`@Transactional\`, then assert the listener's effect, with Awaitility if the listener is asynchronous. A test method marked \`@Transactional\` rolls back at the end, so after-commit listeners never fire and the test checks nothing useful.` },
    ],
    difficulty: 'Hard',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'Comes up in design-oriented Spring rounds and in discussions of the outbox pattern',
    modules: ['m02', 'm06', 'm11'],
  },
  {
    id: 'iq-spring-20',
    cat: 'spring',
    q: 'Which Actuator endpoints do you expose in production, and how do you secure them?',
    answer: `Two settings decide what an endpoint can do. Exposure decides whether it is reachable over HTTP: \`management.endpoints.web.exposure.include\` defaults to \`health\` only. Access decides what it may do: \`management.endpoints.access.default\` and \`management.endpoint.<id>.access\` take \`none\`, \`read-only\` or \`unrestricted\`, and \`management.endpoints.access.max-permitted\` caps them all. Actuator itself authenticates nothing.

For a Rasoi Rush service I expose \`health\`, \`info\`, \`prometheus\` and \`loggers\`, plus \`threaddump\` for incidents. \`env\`, \`configprops\`, \`beans\`, \`conditions\` and \`sbom\` are useful but reveal internals, so they stay behind authentication even though values are masked by default. \`heapdump\` stays unreachable, because a dump contains tokens, UPI IDs and phone numbers, and \`shutdown\` stays off.

Then I separate the traffic. \`management.server.port=9001\` serves Actuator on its own port, which a Kubernetes NetworkPolicy opens only to Prometheus and the platform tools. With Spring Security, a dedicated filter chain matches \`EndpointRequest.toAnyEndpoint()\`, permits \`health\` and \`prometheus\`, and requires an operations role for the rest. \`loggers\` changes levels with a \`POST\`, so it is a write operation and needs that role. Health uses \`show-details=when-authorized\`, because component details reveal database products and hostnames.

The probes need one more thought: with a separate management port, a probe can pass while the main connector is saturated, so \`management.endpoint.health.probes.add-additional-paths=true\` also serves \`/livez\` and \`/readyz\` on the main port.`,
    why: `This checks whether you treat Actuator as an attack surface. A 3 lists endpoints. A 4 separates exposure from access, isolates the management port, secures writes such as \`loggers\`, explains why \`heapdump\` and \`env\` are sensitive, and keeps the probes meaningful. The trap is \`exposure.include=*\` on the public port, which turns a diagnostics feature into a data leak.`,
    followUps: [
      { q: 'Why is `heapdump` so dangerous?', a: `A heap dump is a copy of everything in memory: OAuth tokens, session data, PaySetu secrets, customer phone numbers and UPI IDs. Anyone who can download it can read them offline. Keep the endpoint unexposed, and when you need a dump, take it with \`jcmd\` on one pod and store it encrypted with short retention.` },
      { q: 'How do you add a custom health check?', a: `Implement \`HealthIndicator\`, from \`org.springframework.boot.health.contributor\` in Boot 4, as a bean that returns \`Health.up()\` or \`Health.down()\` with details, and keep it fast, because Kubernetes probes time out after one second by default. Then decide its group: readiness if this pod cannot serve without it, never liveness for a shared dependency.` },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Often',
    freqNote: 'Actuator basics are a staple of Spring Boot banks; securing them is the usual follow-up in experienced rounds',
    modules: ['m03', 'm08'],
  },
  {
    id: 'iq-spring-21',
    cat: 'spring',
    q: 'What is the difference between liveness and readiness, and what belongs in each?',
    answer: `They answer different questions, and Kubernetes reacts differently. A failed liveness probe means "this process is broken, restart it", so the kubelet kills the container. A failed readiness probe means "do not send me traffic now", so the pod is removed from the Service's endpoints and keeps running.

Boot 4 enables both groups by default. \`/actuator/health/liveness\` reflects \`LivenessState\` and \`/actuator/health/readiness\` reflects \`ReadinessState\`, which Boot sets from its own lifecycle: readiness turns \`ACCEPTING_TRAFFIC\` only after the runners finish, and \`REFUSING_TRAFFIC\` as soon as shutdown begins.

Liveness should contain only the JVM's own health. If it checked PostgreSQL, one database blip would restart every pod at once and turn a short outage into a long one with cold caches. I fail liveness only for states the process cannot recover from, by publishing \`LivenessState.BROKEN\` from code.

Readiness contains what this pod needs to serve. For order-service that is its own database: in the course run, with PostgreSQL unreachable, readiness returned 503 with \`db\` \`DOWN\` while liveness stayed 200. I am careful with shared dependencies, though. If every pod's readiness depends on the same Redis cluster, a Redis outage removes every pod, which may be worse than serving without the cache.

For slow starts I add a \`startupProbe\` instead of a long \`initialDelaySeconds\` on liveness, and I keep indicators fast, because Kubernetes waits one second by default.`,
    why: `It checks whether you design probes from their consequences. A 3 defines the two. A 4 explains the restart-versus-remove reaction, keeps dependencies out of liveness, thinks about shared dependencies in readiness, and knows how Boot drives the states during start-up and shutdown. The trap is pointing both probes at one \`/actuator/health\` that includes the database.`,
    followUps: [
      { q: 'What happens to readiness during a rolling deploy?', a: `On \`SIGTERM\`, Boot's graceful shutdown sets readiness to \`REFUSING_TRAFFIC\`, so the probe starts failing and the pod leaves the endpoints while in-flight requests finish. Because endpoint removal reaches load balancers with a delay, a short \`preStop\` sleep keeps the pod serving until they have caught up.` },
      { q: 'Should readiness include a downstream HTTP service such as PaySetu?', a: `Usually not. PaySetu is shared by every pod, so its outage would make all pods unready at once, including for requests that never touch payments. Handle it on the payment path with timeouts, a circuit breaker and a clear "payment pending" response, and alert on its error rate instead.` },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'Asked for roles that deploy to Kubernetes; common in production-oriented rounds',
    modules: ['m03', 'm12'],
  },
  {
    id: 'iq-spring-22',
    cat: 'spring',
    q: 'How does graceful shutdown work in Spring Boot, and what do you configure so a rolling deploy drops no requests?',
    answer: `\`server.shutdown=graceful\` is the default. When the JVM receives \`SIGTERM\`, the shutdown hook closes the context in a fixed order: readiness becomes \`REFUSING_TRAFFIC\`, \`ContextClosedEvent\` is published, and \`SmartLifecycle\` beans stop in descending phase order. The web server is one of them: Tomcat stops accepting new connections and waits for in-flight requests, up to \`spring.lifecycle.timeout-per-shutdown-phase\`, 30 seconds by default. Other lifecycle beans, such as Kafka listener containers, stop in their own phases, and finally destroy callbacks run and pools close.

In the course run, a three-second invoice request completed with 200 after shutdown had begun, while a new request was refused. With \`server.shutdown=immediate\` the in-flight request was cut off.

Kubernetes needs two settings to match. Endpoint removal is asynchronous, so a pod can receive new connections for a moment after \`SIGTERM\`; a \`preStop\` hook that sleeps about 10 seconds keeps it serving until the load balancers notice. And \`terminationGracePeriodSeconds\`, 30 seconds by default, must cover the \`preStop\` sleep plus Boot's shutdown phase, or the kubelet sends \`SIGKILL\` in the middle of draining. With a 30-second phase timeout and a 10-second sleep I would set about 45 seconds.

What graceful shutdown cannot do is save work after \`SIGKILL\`. \`kill -9\` and an \`OOMKilled\` container skip every hook, so durable state belongs in the database or an outbox, never in a \`@PreDestroy\` method.`,
    why: `It checks whether you can connect Boot's shutdown to the platform's. A 3 knows \`server.shutdown=graceful\`. A 4 describes the order of events, the per-phase timeout, the \`preStop\` delay for endpoint propagation, the grace-period arithmetic, and what \`SIGKILL\` skips. The trap is relying on \`@PreDestroy\` to flush important data.`,
    followUps: [
      { q: 'Why can a pod still receive requests after `SIGTERM`?', a: `Kubernetes sends \`SIGTERM\` and removes the pod from the Service endpoints in parallel, and kube-proxy, ingress controllers and load balancers learn about the removal a little later. Without a \`preStop\` delay, Tomcat can stop accepting while traffic is still routed to the pod, and those requests fail.` },
      { q: 'How do you make your own background worker stop cleanly?', a: `Implement \`SmartLifecycle\`: start the worker in \`start()\`, and in \`stop(Runnable callback)\` stop taking new work, finish or hand back what is in progress, then call the callback. Its phase decides the order, and Boot waits for it within the per-phase timeout, so long-running steps should check an interrupt or a stop flag.` },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'Comes up in production-readiness discussions for roles that deploy to Kubernetes',
    modules: ['m03', 'm02'],
  },
  {
    id: 'iq-spring-23',
    cat: 'spring',
    q: 'What changed from Spring Boot 3 to Boot 4, and what breaks first in a migration?',
    answer: `Boot 4 sits on Spring Framework 7 and Jakarta EE 11, with Java 17 as the baseline; Boot 4.2 supports Java 17 to 27. The changes I would name:

- **Modules and starters.** Auto-configuration moved into one module per technology, so a library without its starter is no longer configured, and starters were renamed, such as \`spring-boot-starter-webmvc\` and \`spring-boot-starter-aspectj\`, each with a matching test starter.
- **Jackson 3.** JSON uses Jackson 3 in \`tools.jackson\` packages, with different defaults: a missing \`int\` now fails with 400 instead of becoming 0, and properties of ordinary classes are sorted. \`spring.jackson.use-jackson2-defaults=true\` eases the move.
- **Null-safety.** Spring's APIs declare nullness with JSpecify, so NullAway or the IDE flags a dereference of a nullable return.
- **Testing.** \`@MockBean\` and \`@SpyBean\` are gone; \`@MockitoBean\` and \`@MockitoSpyBean\` from Spring Framework replace them, and \`RestTestClient\` is the new test client.
- **Removals.** Undertow support was dropped, and \`RestTemplate\` is deprecated for removal in Framework 7.1 in favour of \`RestClient\`.

What breaks first is the silent kind: a feature whose module is missing, a renamed property that is ignored without a warning, or a JSON contract changed by Jackson 3's defaults. So I upgrade with \`spring-boot-starter-classic\` as temporary scaffolding, the properties migrator with \`spring.properties.migrator.fail=on-error\` in CI, contract tests for public APIs, and the condition report to confirm that the auto-configurations I rely on are still there.`,
    why: `It checks whether you have upgraded a service or only read the headlines. A 3 lists Jackson 3 and Java 17. A 4 explains the modular auto-configuration and its silent failures, the changed Jackson defaults, JSpecify and the testing annotations, and gives a migration plan with tooling. The trap is claiming that Boot 4 needs Java 21, or that \`@MockBean\` still works.`,
    followUps: [
      { q: 'How does JSpecify change your code?', a: `Annotate packages with \`@NullMarked\` in \`package-info.java\`, so every type is non-null unless marked \`@Nullable\`, and run NullAway in CI, usually with \`OnlyNullMarked=true\` while you mark packages one at a time. Spring's own APIs are annotated, so using the \`@Nullable\` result of \`env.getProperty(...)\` without a check is flagged at build time.` },
      { q: 'Why move from `RestTemplate` to `RestClient` now?', a: `\`RestTemplate\` is deprecated for removal in Framework 7.1, with removal planned for 8.0. \`RestClient\` offers a fluent API on the same HTTP infrastructure, backs HTTP interface clients, and picks up Boot's customisers and observability. Migrating one client at a time is low risk, because both can live in one service during the change.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'A newer but frequent 2026 question for teams upgrading, in recent banks and interview write-ups',
    modules: ['m03', 'm04', 'm09'],
  },
  {
    id: 'iq-spring-24',
    cat: 'spring',
    q: 'How do you supply secrets and environment-specific configuration to a Spring Boot service on Kubernetes?',
    answer: `One immutable image, with the platform supplying everything that differs. Safe defaults live in the jar's \`application.yaml\`. Values that differ per environment, such as the PaySetu base URL or pool sizes, come from a ConfigMap, as environment variables or as a mounted file imported with \`spring.config.import\`. Secrets come from a Kubernetes Secret or a vault agent.

For secrets I prefer files to environment variables. With \`spring.config.import=configtree:/etc/rasoi/secrets/\`, Boot turns each mounted file into a property: the path \`rasoi/paysetu/webhook-secret\` becomes \`rasoi.paysetu.webhook-secret\`, with the file's content as the value, which is exactly how a mounted Secret is laid out. Environment variables leak more easily: child processes inherit them, they appear in process listings, crash reports and deployment tool output, and JFR's default settings record them.

Then I make mistakes fail early. The secret binds into a validated \`@ConfigurationProperties\` record with \`@NotBlank\`, so a missing mount stops the first pod of a rollout with a message naming the property, while Kubernetes keeps the old pods serving. The record overrides \`toString()\` so the secret never reaches a log, and Actuator's \`env\` and \`configprops\` mask values by default.

Two operational details. Boot reads configuration trees once, at start-up, so rotating a secret means a rolling restart, which belongs in the rotation runbook. And \`optional:\` on an import only stops a missing location from failing start-up; for a required secret, validation is what produces a clear error.`,
    why: `It checks whether you treat configuration as part of security and deployment. A 3 says "use Kubernetes Secrets". A 4 explains configuration trees, why files beat environment variables, validation that stops a bad rollout, masking and logging rules, and the restart that rotation needs. The trap is secrets in \`application.yaml\` or in \`SPRING_APPLICATION_JSON\`.`,
    followUps: [
      { q: 'What happens if the secret mount is missing?', a: `With \`configtree:\` and no \`optional:\` prefix, start-up fails with \`ConfigDataLocationNotFoundException\`. With \`optional:\`, the import is skipped and the property is absent, so only validation, such as \`@NotBlank\` on the record, turns that into a clear "Binding to target ... failed" error naming the property.` },
      { q: 'Can the service pick up a rotated secret without a restart?', a: `Not from configuration trees: Boot binds them once at start-up. The options are a rolling restart, which is the plain and auditable choice, or reading the credential at use time from a client that refreshes it, such as a vault client or a token provider with expiry. Keep the rotation runbook explicit either way.` },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'Comes up in production-oriented and security-minded rounds for cloud-native roles',
    modules: ['m03'],
  },
  {
    id: 'iq-spring-25',
    cat: 'spring',
    q: 'How would you build an internal Spring Boot starter, for example a PaySetu client, and how do you test it?',
    answer: `Two artefacts. \`paysetu-spring-boot-autoconfigure\` holds the code, and \`paysetu-spring-boot-starter\` is a POM that depends on it and on the client library; the \`spring-boot-\` prefix belongs to Boot's own artefacts. The auto-configuration class is annotated \`@AutoConfiguration\`, lives in its own package outside every component scan, and is listed in \`META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports\`.

\`\`\`java
@AutoConfiguration(after = RestClientAutoConfiguration.class)
@ConditionalOnClass(PaySetuClient.class)
@ConditionalOnBooleanProperty(name = "rasoi.paysetu.enabled",
        matchIfMissing = true)
@EnableConfigurationProperties(PaySetuProperties.class)
public class PaySetuAutoConfiguration {
    @Bean @ConditionalOnMissingBean(PaySetuClient.class)
    PaySetuClient paySetuClient(RestClient.Builder builder,
            PaySetuProperties props) {
        return PaySetuClient.create(builder, props);
    }
}
\`\`\`

The design rules: settings bind into a validated properties record; every bean backs off with \`@ConditionalOnMissingBean\` and an explicit type, so users can replace it; optional libraries are marked \`<optional>true</optional>\` and guarded by nested \`@ConditionalOnClass\` classes; there is a kill switch; and users customise through a customiser interface instead of replacing beans. The configuration processor and the auto-configure processor generate IDE metadata and the condition index.

I test every condition with \`ApplicationContextRunner\`, which starts a small context per test in milliseconds: with and without the property, with a user-defined client, and with \`FilteredClassLoader\` hiding optional classes. I treat the starter as a public library, with semantic versions and deprecation metadata when a property is renamed, because every Rasoi Rush service depends on it.`,
    why: `It checks whether you can package conventions for other teams. A 3 knows the imports file and the conditions. A 4 separates the auto-configure module from the starter, uses explicit types in bean conditions, guards optional classes, offers customisers and a kill switch, and tests conditions with \`ApplicationContextRunner\`. The trap is letting component scanning pick up the auto-configuration, which makes its conditions run too early.`,
    followUps: [
      { q: 'Why must auto-configuration classes stay out of component scanning?', a: `Scanned classes are parsed as user configuration, before auto-configuration, so their \`@ConditionalOnMissingBean\` checks can run before the user's own beans are all registered, and their ordering attributes are ignored. Listing the class only in the imports file guarantees that it is processed after user configuration and in the declared order.` },
      { q: 'How does `ApplicationContextRunner` test a missing optional library?', a: `Configure the runner with \`withConfiguration(AutoConfigurations.of(PaySetuAutoConfiguration.class))\` and \`withClassLoader(new FilteredClassLoader(PaySetuClient.class))\`, then assert \`doesNotHaveBean(PaySetuClient.class)\` in \`run(...)\`. The filtered class loader makes the class look absent, so the \`@ConditionalOnClass\` path is exercised without building a second project.` },
    ],
    difficulty: 'Hard',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'Asked in senior rounds at companies with platform teams, and as a deeper test of auto-configuration',
    modules: ['m03'],
  },
  {
    id: 'iq-spring-26',
    cat: 'spring',
    q: 'Your Spring Boot service starts too slowly when it scales out. What are your options, and what do they cost?',
    answer: `I measure first: time from process start to the first successful readiness probe, as a median of several starts, plus \`/actuator/startup\` with \`BufferingApplicationStartup\` to see which steps and beans take the time.

Then the cheap application fixes. Remove starters the service does not use, since each brings auto-configurations to evaluate. Keep component scanning to the service's root package. Move remote calls out of \`@PostConstruct\` and runners, or give them short timeouts. Initialise independent slow singletons in parallel with \`@Bean(bootstrap = Bootstrap.BACKGROUND)\`. \`spring.main.lazy-initialization=true\` shortens start-up too, but it moves wiring errors and first-call latency onto live traffic, so I keep it for local development.

Next, the JVM. On Java 25, Project Leyden's AOT cache stores classes already loaded and linked, plus method profiles from a training run: \`-XX:AOTCacheOutput=app.aot\` with \`-Dspring.context.exit=onRefresh\` during the image build, and \`-XX:AOTCache=app.aot\` at run time, built from the extracted jar with the same JRE. In the course run that took catalogue-service from 2.2 to about 1.1 seconds, and Spring AOT on the JVM brought it to 0.9, at the price of fixing profiles and conditions at build time.

A GraalVM native image started in 70 ms, but its builds take minutes and gigabytes, reflection needs hints, and peak throughput is lower. I keep it for scale-to-zero workloads; for a long-running order-service, the AOT cache is the better trade.`,
    why: `It tests whether you optimise with evidence and know the costs. A 3 suggests lazy initialisation or native images. A 4 measures to readiness, trims the application first, explains the AOT cache and its build-time requirements, and weighs native images against build cost, compatibility and peak throughput. The trap is enabling lazy initialisation in production.`,
    followUps: [
      { q: 'What does Spring AOT decide at build time, and what does that break?', a: `Spring AOT evaluates the context during the build and generates code for the bean definitions, so the run skips scanning and condition evaluation. The price is a fixed world: the class path, \`@Profile\` choices and \`@ConditionalOnProperty\` outcomes are decided at build time, so a property that would add or remove beans has no effect later.` },
      { q: 'Does start-up time matter if pods stay up for days?', a: `Less, but it still matters for rolling deploys, for autoscaling during a spike such as the IPL final, and for recovery after a node failure, when slow starts stretch the time spent at reduced capacity. Warm-up matters too: a fresh JVM is slower until the JIT has compiled the hot code, which the AOT cache's profiles shorten.` },
    ],
    difficulty: 'Hard',
    type: 'Trade-off',
    freq: 'Sometimes',
    freqNote: 'Comes up for teams that autoscale or consider native images, more often since Java 25\'s AOT cache',
    modules: ['m03', 'm12'],
  },
  {
    id: 'iq-spring-27',
    cat: 'spring',
    q: 'How does embedded Tomcat handle concurrent requests in Spring Boot, and what changes with virtual threads?',
    answer: `Tomcat's NIO connector separates connections from threads. An acceptor takes connections up to \`server.tomcat.max-connections\`, 8,192 by default, with \`server.tomcat.accept-count\`, 100, as the operating system's backlog beyond that. A poller watches idle keep-alive connections without using a worker. When a request arrives, Tomcat hands it to a worker from its pool, at most \`server.tomcat.threads.max\`, 200 by default, and that worker runs the whole request: filters, \`DispatcherServlet\`, the controller and every blocking call it makes, until the response is written.

So a service on platform threads runs at most 200 requests at once. When all 200 are busy, for example waiting on a slow PaySetu call, new requests wait in Tomcat's queue. That wait happens before Spring MVC sees the request, so the \`http.server.requests\` timer does not include it, and dashboards can look healthy while clients time out; the course's load test recorded seconds of queueing in front of Tomcat.

With \`spring.threads.virtual.enabled=true\`, Boot gives Tomcat a virtual-thread executor: each request gets a new virtual thread and the \`server.tomcat.threads.*\` properties no longer apply, while the connection limits still do. The 200-thread cap that used to protect the database disappears, so the limit has to move to the scarce resource: HikariCP sized with Little's law, a concurrency limit that rejects with 503, and timeouts on every client.

Either way I watch saturation where it really happens: busy Tomcat threads on platform threads, and pool pending counts with virtual threads.`,
    why: `It checks whether you know where concurrency is limited and where queueing hides. A 3 knows the 200-thread default. A 4 separates connections from worker threads, explains the unmeasured queue in front of Spring MVC, and describes how virtual threads remove the thread cap but not the connection limits. The trap is raising \`threads.max\` to work around a slow downstream call.`,
    followUps: [
      { q: 'Why did latency look fine in metrics while clients timed out?', a: `The \`http.server.requests\` timer starts when Spring MVC receives the request, so time spent waiting for a free Tomcat worker is invisible to it. Measure at the client or the gateway too, compare Tomcat's busy-thread gauge with \`threads.max\`, and load test with an open model, which exposes the queue that a closed model hides.` },
      { q: 'Would you move to WebFlux instead?', a: `Only for a reason beyond thread count, such as streaming, very many long-lived connections or an already reactive stack. With virtual threads, Spring MVC gets most of the scalability for blocking I/O while keeping simple code, readable stack traces and thread-bound features such as transactions and the security context. Boot 4 also dropped Undertow, so MVC means Tomcat or Jetty.` },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'Asked in performance-oriented rounds, often as "what limits your service\'s concurrency"',
    modules: ['m04', 'm12'],
  },
  {
    id: 'iq-spring-28',
    cat: 'spring',
    q: 'How do you change one setting of an auto-configured bean, such as Jackson or Tomcat, without losing Boot\'s configuration?',
    answer: `I go from the lightest tool to the heaviest, because replacing an auto-configured bean switches off far more than people expect.

First, properties. Most auto-configured beans read a property namespace: \`spring.jackson.*\`, \`spring.datasource.hikari.*\`, \`server.tomcat.*\`, \`spring.cache.redis.*\`. If the setting exists as a property, that is the whole change.

Second, customisers. Boot builds many beans from a builder and applies every customiser bean to it: \`JsonMapperBuilderCustomizer\` for Jackson 3, \`RestClientCustomizer\` for \`RestClient.Builder\`, \`WebServerFactoryCustomizer<TomcatServletWebServerFactory>\` for Tomcat, \`RedisCacheManagerBuilderCustomizer\` for the Redis cache manager. A customiser adds to Boot's configuration and keeps the property support.

Third, replacing the bean. Auto-configured beans are \`@ConditionalOnMissingBean\`, so my own bean makes Boot's back off completely, together with the properties it applied. In the course run, a hand-made \`JsonMapper\` meant only to switch on indentation also dropped the \`spring.jackson.*\` settings, including the snake-case naming, and the API changed from \`price_paise\` to \`pricePaise\`: a breaking change for every client. A custom \`DataSource\` likewise ignores every \`spring.datasource.hikari.*\` setting. When I do replace a bean, it is a decision: I own all its configuration and I test the contract.

To see which case I am in, the condition report shows which auto-configured beans backed off and why, and \`/actuator/configprops\` shows which properties were actually bound. Contract tests on the JSON catch this kind of change before release.`,
    why: `It checks whether you can work with auto-configuration instead of against it. A 3 knows that your own bean replaces Boot's. A 4 orders the options, names the customiser interfaces, explains that replacing a bean also drops its property binding, and shows how to confirm the outcome. The trap is defining a whole \`JsonMapper\` or \`DataSource\` to change one setting.`,
    followUps: [
      { q: 'How do you add a header to every outgoing `RestClient` call?', a: `Declare a \`RestClientCustomizer\` bean that adds a default header or a request interceptor, for example the correlation ID from the MDC. Boot applies it to the \`RestClient.Builder\` it provides, so every client built from that builder gets the header, and Boot's observability and message converters stay in place.` },
      { q: 'Why is the `RestClient.Builder` bean a prototype?', a: `Each injection point gets its own builder, so one client can add a base URL or interceptor without changing another client's configuration. Boot has already applied the customisers to every builder it hands out. Sharing one mutable builder between the PaySetu and catalogue clients would leak settings from one to the other.` },
    ],
    difficulty: 'Hard',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'A senior question about auto-configuration in practice; appears in deeper Spring rounds rather than screens',
    modules: ['m03', 'm04'],
  },
];
