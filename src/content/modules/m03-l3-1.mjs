// Lesson 3.1 · Boot 4's building blocks
export default {
  id: 'l3-1',
  num: '3.1',
  title: "Boot 4's building blocks",
  minutes: 60,
  label: 'High priority',
  prereqs: ['l1-8', 'l2-1'],
  simple:
    'Spring Boot is the Spring container from module 2 plus three things: starters that bring a tested set of libraries, auto-configuration that creates the usual beans for them, and `SpringApplication`, which starts everything in a fixed order. In Boot 4 every technology lives in its own small jar, so you add exactly the starters you use, and a missing starter means a missing feature. Knowing the start-up order tells you when your code runs and what it can rely on.',
  analogy: {
    text:
      'Opening the Rasoi Rush dark store in Baner follows the same checklist every morning: power on, load the day\'s price list, start the fridges, stock the shelves, and only then switch the store to "accepting orders" in the app. The equipment arrives as kits from the central warehouse: the dairy kit holds the fridge, the thermometers and the shelf labels, all in sizes known to fit together. Since the warehouse redesigned its catalogue, kits are smaller and more specific, so ordering milk crates alone no longer brings a fridge.',
    limit:
      'The analogy breaks at the edges: a shift manager can skip or reorder steps, but `SpringApplication` always runs the same sequence, and your build can still override any version inside a "kit".',
  },
  how: `#### Starters and the BOM

A *starter* is a POM with no code of its own: a dependency descriptor. \`spring-boot-starter-webmvc\` resolves, in the recorded tree, to \`spring-boot-starter\` (the core: \`spring-boot\`, \`spring-boot-autoconfigure\` and logging), \`spring-boot-starter-jackson\`, \`spring-boot-starter-tomcat\`, \`spring-boot-http-converter\` and \`spring-boot-webmvc\`. Every version comes from one *BOM* (bill of materials), \`spring-boot-dependencies\` 4.2.1. \`spring-boot-starter-parent\` inherits from that BOM and adds plugin defaults: the Java release from \`java.version\`, the \`-parameters\` compiler flag, UTF-8 sources, \`@..@\` resource filtering and a preconfigured CycloneDX SBOM plugin (lesson 3.5). Without the parent, import the BOM with \`<scope>import</scope>\` (lesson 1.8). The recorded \`dependency:list\` shows what one Boot version pins: Spring MVC 7.1.1, Tomcat 11.0.30, Jackson 3.1.9 (\`tools.jackson\` packages), Logback 1.6.8, Micrometer 1.18.1, and JUnit 6.1.3, Mockito 5.24.0 and AssertJ 3.27.7 for tests.

#### One module per technology

Boot 3 shipped nearly all auto-configuration in one large \`spring-boot-autoconfigure\` jar, so it was always on the classpath and waited for a library to appear. Boot 4 splits it up: each technology has a module named \`spring-boot-<technology>\` with the root package \`org.springframework.boot.<technology>\`, and its auto-configuration lives inside it, for example \`org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration\` in \`spring-boot-jdbc\`. In 4.2.1, \`spring-boot-autoconfigure\` keeps only 12 core classes such as \`TaskExecutionAutoConfiguration\` and \`SslAutoConfiguration\`. The rule that follows is short: **no module, no auto-configuration**. The recorded Flyway run proves it. With \`flyway-core\` alone, the Boot 3 habit, the library was present but \`FlywayAutoConfiguration\` was not, and the schema stayed empty without a warning. \`spring-boot-starter-flyway\` added the \`spring-boot-flyway\` module and the migration ran.

| You want | Boot 3 habit | Boot 4.2 |
|---|---|---|
| Spring MVC on Tomcat | \`spring-boot-starter-web\` | \`spring-boot-starter-webmvc\` (the old name is deprecated) |
| Flyway or Liquibase | \`flyway-core\` alone | \`spring-boot-starter-flyway\` plus \`flyway-database-postgresql\` |
| Resource server | \`spring-boot-starter-oauth2-resource-server\` | \`spring-boot-starter-security-oauth2-resource-server\` |
| AOP | \`spring-boot-starter-aop\` | \`spring-boot-starter-aspectj\` (the old name has no Boot 4 release) |
| Slice tests for MVC | \`spring-boot-starter-test\` | \`spring-boot-starter-webmvc-test\`, which brings \`spring-boot-starter-test\` |
| Everything, as before | (default) | \`spring-boot-starter-classic\` and \`spring-boot-starter-test-classic\`, for migration only |

Each technology starter has a test companion, \`spring-boot-starter-<technology>-test\`, so a module's test dependencies list the technologies under test. The *classic* starters put every Boot module on the classpath without the third-party libraries: the recorded classic jar held 100 \`spring-boot-*\` jars against 8 with the Flyway starter. Use them to get a Boot 3 codebase compiling, then remove them and add the starters that your failing imports point to.

#### \`SpringApplication.run\`, step by step

{{diagram:l3-1-startup}}

1. **Construct.** \`WebApplicationType.deduce()\` returns \`SERVLET\` when \`jakarta.servlet.Servlet\` and \`ConfigurableWebApplicationContext\` are on the classpath, and \`NONE\` otherwise. Boot loads \`BootstrapRegistryInitializer\`, \`ApplicationContextInitializer\` and \`ApplicationListener\` implementations from \`META-INF/spring.factories\`, and finds the main class with a \`StackWalker\`.
2. **Starting.** A \`Startup\` timer begins, the shutdown hook is registered, and \`EventPublishingRunListener\` publishes \`ApplicationStartingEvent\`.
3. **Environment.** Boot creates the \`Environment\`, adds command-line arguments and publishes \`ApplicationEnvironmentPreparedEvent\`. Listeners do the heavy work here: \`EnvironmentPostProcessorApplicationListener\` runs \`ConfigDataEnvironmentPostProcessor\`, which loads \`application.yaml\`, profiles and \`spring.config.import\` (lesson 3.3), and \`LoggingApplicationListener\` initialises Logback (lesson 3.4). Then \`spring.main.*\` is bound onto the \`SpringApplication\`.
4. **Context.** After the banner, \`ApplicationContextFactory\` creates an \`AnnotationConfigServletWebServerApplicationContext\` for a servlet application.
5. **Prepare.** Initializers run (\`ApplicationContextInitializedEvent\`), the active profiles are logged, \`allowCircularReferences\` and \`allowBeanDefinitionOverriding\` are set from \`spring.main.*\` (both \`false\` by default), and the main class is registered as a bean definition (\`ApplicationPreparedEvent\`; 6 definitions in the recorded run).
6. **Refresh.** This is Spring Framework's \`refresh()\` from lesson 2.2. \`ConfigurationClassPostProcessor\` parses \`@SpringBootApplication\`: component scanning first, auto-configuration last (lesson 3.2). \`onRefresh()\` creates the embedded Tomcat, every non-lazy singleton is instantiated, and \`finishRefresh()\` starts \`SmartLifecycle\` beans, including the web server, before \`ContextRefreshedEvent\` (150 definitions recorded).
7. **Started and ready.** Boot logs "Started ... in N seconds", publishes \`ApplicationStartedEvent\` and \`LivenessState.CORRECT\`, calls \`ApplicationRunner\` and \`CommandLineRunner\` beans in \`@Order\`, then publishes \`ApplicationReadyEvent\` and \`ReadinessState.ACCEPTING_TRAFFIC\`.

An exception in any later step publishes \`ApplicationFailedEvent\`, and the \`FailureAnalyzers\` print the "APPLICATION FAILED TO START" report. Closing reverses the end of the sequence: readiness becomes \`REFUSING_TRAFFIC\`, \`ContextClosedEvent\` follows, and the web server shuts down gracefully (lesson 3.5).`,
  diagrams: [
    {
      id: 'l3-1-startup',
      type: 'layers',
      title: 'What SpringApplication.run does, in order',
      desc:
        'A vertical pipeline from top to bottom. One: construct, deduce the web application type and load listeners from spring.factories. Two: ApplicationStartingEvent. Three: the environment is prepared, configuration files and profiles are loaded and logging starts. Four: the application context is created. Five: initializers run and the main class is registered, ApplicationPreparedEvent. Six: refresh, where configuration classes and auto-configuration are parsed, Tomcat is created, singletons are instantiated and Tomcat starts. Seven: ApplicationStartedEvent with liveness CORRECT. Eight: application and command-line runners. Nine: ApplicationReadyEvent with readiness ACCEPTING_TRAFFIC.',
      layers: [
        { label: 'new SpringApplication(...)', sub: 'deduce SERVLET or NONE; listeners from spring.factories', kind: 'muted' },
        { label: 'ApplicationStartingEvent', sub: 'nothing is loaded yet', kind: 'box' },
        { label: 'ApplicationEnvironmentPreparedEvent', sub: 'application.yaml, profiles, imports; logging starts', kind: 'box' },
        { label: 'Context created', sub: 'AnnotationConfigServletWebServerApplicationContext', kind: 'muted' },
        { label: 'ApplicationPreparedEvent', sub: 'initializers ran; main class registered', kind: 'box' },
        { label: 'refresh()', sub: 'scan, auto-configuration, Tomcat created, singletons, Tomcat started', kind: 'accent' },
        { label: 'ApplicationStartedEvent', sub: 'LivenessState.CORRECT', kind: 'box' },
        { label: 'Runners', sub: 'ApplicationRunner, CommandLineRunner', kind: 'muted' },
        { label: 'ApplicationReadyEvent', sub: 'ReadinessState.ACCEPTING_TRAFFIC', kind: 'accent' },
      ],
      caption: 'Listen to the first three events through addListeners(), not through a @Bean.',
    },
  ],
  example: {
    intro:
      'Three recorded runs. The first resolves the starters of a small `catalogue-service` and lists the Boot modules and library versions they bring. The second starts the same Flyway migration three ways against an empty PostgreSQL 19 schema: with the Boot 3 habit of adding only `flyway-core`, with `spring-boot-starter-flyway`, and with the classic starter. The third registers a listener before `run()` and prints every start-up and shutdown event in the order Boot publishes it.',
    tabs: [
      { label: 'What a starter brings', example: 'm03/l3-1/starter-tree' },
      { label: 'Flyway without its starter', example: 'm03/l3-1/flyway-module' },
      { label: 'Start-up, event by event', example: 'm03/l3-1/startup-steps' },
    ],
    after:
      'In the tree, two main starters and one test starter turned into 28 Boot artefacts, 17 of them modules with code, and not one `<version>` appears in the POM. In the Flyway runs, read the first two lines of each block: the first jar held 7 `spring-boot-*` jars and `flyway-core` but no `FlywayAutoConfiguration`, and the schema stayed empty without a single warning. The starter added one module, `spring-boot-flyway`, and V1 ran; the classic starter also worked, at the price of 100 Boot jars. (Flyway 12.11 warns that it has been verified up to PostgreSQL 18; the migration is still applied.) In the event trace, Tomcat was initialised before `ProductCatalogue` was created and started only afterwards, the runner ran between `ApplicationStartedEvent` and `ApplicationReadyEvent`, and readiness became `ACCEPTING_TRAFFIC` last. On `close()`, readiness turned to `REFUSING_TRAFFIC` before the context closed and Tomcat shut down gracefully.',
  },
  tryIt: [
    {
      id: 'l3-1-t1',
      type: 'predict',
      prompt:
        'A Boot 3.5 `inventory-service` declared only `org.flywaydb:flyway-core` and `flyway-database-postgresql` for migrations. You upgrade the parent to Boot 4.2.1 and change nothing else. What happens when it starts against an empty PostgreSQL schema?',
      options: [
        { text: 'It starts normally, but no migration runs and nothing is logged about Flyway.', correct: true, why: 'Right. `FlywayAutoConfiguration` now lives in `spring-boot-flyway`, which only the starter brings. The recorded run printed `FlywayAutoConfiguration on the classpath: false` and `tables in schema public: []`.' },
        { text: 'Start-up fails with `NoSuchBeanDefinitionException` for `Flyway`.', correct: false, why: 'Nothing asks for a `Flyway` bean, so nothing fails. The silence is what makes this upgrade bug dangerous: the first query against a missing table fails much later.' },
        { text: 'The migrations run exactly as in Boot 3.', correct: false, why: 'That needs the auto-configuration class, and in Boot 4 it is not in `spring-boot-autoconfigure` any more.' },
        { text: 'Boot logs a warning that suggests adding `spring-boot-starter-flyway`.', correct: false, why: 'Boot cannot warn about an auto-configuration class it never sees; the condition report does not mention Flyway at all.' },
      ],
    },
    {
      id: 'l3-1-t2',
      type: 'order',
      prompt: 'Put these steps of `SpringApplication.run` in the order they happen in a servlet application.',
      items: [
        '`ApplicationStartingEvent`',
        '`ApplicationEnvironmentPreparedEvent`: `application.yaml` loaded, logging initialised',
        '`ApplicationPreparedEvent`: the main class is registered as a bean definition',
        'Refresh: auto-configuration parsed, embedded Tomcat created',
        'Refresh: singletons instantiated, Tomcat started, `ContextRefreshedEvent`',
        '`ApplicationStartedEvent` and `LivenessState.CORRECT`',
        '`ApplicationRunner` and `CommandLineRunner` beans called',
        '`ApplicationReadyEvent` and `ReadinessState.ACCEPTING_TRAFFIC`',
      ],
      why: 'The environment must exist before the context, because conditions and `@Value` read it; Tomcat is created early in the refresh but started only once every singleton exists; runners sit between "started" and "ready", so a slow runner delays readiness. The recorded event trace shows exactly this order.',
    },
    {
      id: 'l3-1-t3',
      type: 'fixbug',
      prompt:
        'This listener should print the store code as soon as the configuration is loaded, but it never prints anything. Click the line that causes the bug.',
      code: `@SpringBootApplication
public class CatalogueApplication {

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApplication.class, args);
    }

    @Bean
    ApplicationListener<ApplicationEnvironmentPreparedEvent> printStore() {
        return event -> System.out.println("store: "
                + event.getEnvironment().getProperty("rasoirush.store"));
    }
}`,
      bugLines: [8],
      fix: 'Register the listener before `run()`: `SpringApplication app = new SpringApplication(CatalogueApplication.class); app.addListeners(new StoreListener()); app.run(args);`, or list it under `org.springframework.context.ApplicationListener` in `META-INF/spring.factories`.',
      why: '`ApplicationEnvironmentPreparedEvent` is published in step 3, long before the refresh creates any `@Bean`, so a listener defined as a bean does not exist yet. The recorded trace registered its listener with `addListeners` and caught all twelve events.',
    },
  ],
  mistakes: [
    {
      mistake: 'Adding only a third-party library, such as `flyway-core` or `liquibase-core`, and expecting Boot to configure it as in Boot 3.',
      fix: 'Add the technology starter (`spring-boot-starter-flyway`, `spring-boot-starter-liquibase`). After an upgrade, run with `--debug` or open `/actuator/conditions` and check that the auto-configurations you rely on appear at all.',
    },
    {
      mistake: 'Pinning versions of Boot-managed libraries (`<version>` on Jackson, Tomcat or the PostgreSQL driver) "to be safe".',
      fix: 'Let the BOM choose. For an urgent CVE fix, override one managed property such as `<tomcat.version>` in the POM, record why, and remove it after the next Boot patch release.',
    },
    {
      mistake: 'Leaving `spring-boot-starter-classic` in the build after the migration.',
      fix: 'Treat it as scaffolding: remove it, then add the starters that the compile errors and failing tests point to. The classic jar carried 100 Boot modules against 8.',
    },
    {
      mistake: 'Declaring a listener for an early event (`ApplicationStartingEvent`, `ApplicationEnvironmentPreparedEvent`) as a `@Bean`.',
      fix: 'Use `SpringApplication.addListeners(...)` or `META-INF/spring.factories`. Bean listeners only see events from the refresh onwards.',
    },
    {
      mistake: 'Calling slow or flaky remote services from an `ApplicationRunner` without a timeout.',
      fix: 'An exception in a runner fails start-up, and a slow runner delays readiness. Give such calls timeouts, and move work that is not needed to serve traffic to an `ApplicationReadyEvent` listener.',
    },
  ],
  production:
    'Most teams inherit `spring-boot-starter-parent` (or import the BOM) and upgrade by bumping one version, usually through Renovate or Dependabot, after reading the release notes and the migration guide. The Boot 4 split pays off in production: a service with only the starters it uses has a smaller classpath, fewer jars to scan for CVEs and less work at start-up, because Boot has fewer auto-configuration candidates to evaluate. It also creates a new class of upgrade bug, a feature that silently disappears, so make the important ones visible in tests: assert that a Flyway migration ran, that the `DataSource` bean exists, that `/actuator/health/readiness` is `UP`. Start-up time matters when the platform scales out during an IPL-final spike, and the step list tells you where it goes; Actuator\'s `startup` endpoint, fed by `BufferingApplicationStartup`, measures each step on a real pod. `spring.main.lazy-initialization=true` shortens start-up but moves bean creation, and its failures, to the first request, so keep it for local development. Keep `allow-bean-definition-overriding` and `allow-circular-references` at their default `false`: both protect you from beans that replace or depend on each other by accident.',
  deeper:
    'Two loading mechanisms meet in `SpringApplication`. `META-INF/spring.factories`, read by `SpringFactoriesLoader`, lists infrastructure: run listeners, `EnvironmentPostProcessor`s, failure analyzers and logging systems. Auto-configuration classes are listed in `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` instead (lesson 3.2). Boot 4.0 moved `EnvironmentPostProcessor` from `org.springframework.boot.env` to `org.springframework.boot` and deprecated the old type, and 4.2 removed it. The 4.2 release notes record one casualty: Spring Cloud Bindings, which the Paketo buildpack adds, fails at start-up because `org.springframework.boot.env.EnvironmentPostProcessor` cannot be found, so image builds set `BP_SPRING_CLOUD_BINDINGS_DISABLED=true` until it is updated. When an application was processed ahead of time (`AotDetector.useGeneratedArtifacts()`), `prepareContext` skips loading the sources and an AOT-generated initializer registers the bean definitions instead, which is part of why native images start so quickly (lesson 12.6). `SpringApplication.from(CatalogueApplication::main).with(DevServices.class).run(args)` starts the real `main` with extra configuration, the hook Boot uses to run an application against Testcontainers during development. In 4.2, Boot also looks up classes directly inside the nested jars of an executable jar instead of opening a URL connection per lookup, which cut start-up time and allocation.',
  interview: {
    answer:
      'When I call `SpringApplication.run`, Boot first works out the application type from the classpath, servlet if Tomcat and Spring MVC are there, and loads its listeners and initializers from `spring.factories`. Then it prepares the `Environment`: command-line arguments, environment variables, `application.yaml`, profiles and imports, and it initialises logging. It creates the right application context, applies the initializers and registers my main class. The refresh does the real work: component scanning, auto-configuration imported last so it can back off, post-processors, the embedded Tomcat, every singleton, and finally the web server starts. After that Boot publishes `ApplicationStartedEvent`, marks liveness correct, runs my `ApplicationRunner` beans, publishes `ApplicationReadyEvent` and only then reports readiness to accept traffic.',
    followUps: [
      {
        q: 'Why would a `@Bean` listener for `ApplicationEnvironmentPreparedEvent` never fire?',
        a: 'That event is published before the context exists, so no bean exists yet to receive it. Register the listener with `SpringApplication.addListeners` or in `META-INF/spring.factories`; the recorded trace used `addListeners` and saw all twelve events.',
      },
      {
        q: 'What changed in how Boot 4 packages auto-configuration?',
        a: 'Each technology moved into its own `spring-boot-<technology>` module, so its auto-configuration exists only when that module is on the classpath. A library alone, such as `flyway-core`, no longer triggers it; the starter does. The classic starters restore the old behaviour for a migration.',
      },
    ],
  },
  recall: {
    line: 'Starters are POMs, the BOM pins versions, each technology has a spring-boot-<tech> module (no module, no auto-configuration); run(): environment, context, refresh (Tomcat created, singletons, Tomcat started), started + liveness, runners, ready + readiness.',
    cards: [
      { front: 'What does a Boot starter contain?', back: 'No code. It is a POM that pulls in a tested set of dependencies, including the `spring-boot-<technology>` module that holds the auto-configuration. The `spring-boot-dependencies` BOM supplies every version.' },
      { front: 'Why did Flyway stop running after a Boot 3 to Boot 4 upgrade that kept only `flyway-core`?', back: '`FlywayAutoConfiguration` moved into the `spring-boot-flyway` module, which only `spring-boot-starter-flyway` brings. Without it nothing runs and nothing fails.' },
      { front: 'In what order do `ApplicationStartedEvent`, the runners and `ApplicationReadyEvent` happen?', back: '`ApplicationStartedEvent` (with `LivenessState.CORRECT`), then `ApplicationRunner` and `CommandLineRunner` beans, then `ApplicationReadyEvent` (with `ReadinessState.ACCEPTING_TRAFFIC`).' },
      { front: 'When is the embedded Tomcat created, and when does it start?', back: 'It is created in `onRefresh()`, before the singletons are instantiated, and started in `finishRefresh()` by a `SmartLifecycle` bean, after every singleton exists.' },
    ],
  },
  quick: [
    {
      id: 'l3-1-q1',
      type: 'single',
      prompt: 'Which dependency gives a Boot 4.2 service Spring MVC on Tomcat without deprecation warnings?',
      options: [
        { text: '`spring-boot-starter-webmvc`', correct: true, why: 'It is the Boot 4 name; it brings `spring-boot-webmvc`, Tomcat and Jackson 3.' },
        { text: '`spring-boot-starter-web`', correct: false, why: 'It still exists in 4.2 but is deprecated in favour of `spring-boot-starter-webmvc` and will be removed.' },
        { text: '`spring-webmvc` alone', correct: false, why: 'That is the Framework library; without the Boot module there is no auto-configured `DispatcherServlet` or embedded server.' },
        { text: '`spring-boot-starter-classic`', correct: false, why: 'It adds every Boot module but none of the third-party libraries, and it is meant only as a migration stop-gap.' },
      ],
    },
    {
      id: 'l3-1-q2',
      type: 'multi',
      prompt: 'Which statements about Boot 4 modules and starters are true? Select all that apply.',
      options: [
        { text: 'Each technology has a module named `spring-boot-<technology>` that holds its auto-configuration.', correct: true, why: 'For example `spring-boot-jdbc` holds `org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration`.' },
        { text: 'Every test starter, such as `spring-boot-starter-webmvc-test`, brings `spring-boot-starter-test`.', correct: true, why: 'So a module lists the test starters of the technologies it tests instead of one generic test starter.' },
        { text: '`spring-boot-autoconfigure` still contains the Jackson and Spring MVC auto-configuration.', correct: false, why: 'In 4.2.1 it holds 12 core classes; Jackson is in `spring-boot-jackson` and MVC in `spring-boot-webmvc`.' },
        { text: '`spring-boot-starter-parent` imports the `spring-boot-dependencies` BOM and adds plugin defaults.', correct: true, why: 'It sets the Java release, `-parameters`, UTF-8, resource filtering and a preconfigured CycloneDX plugin.' },
      ],
    },
    {
      id: 'l3-1-q3',
      type: 'short',
      prompt: 'Which Boot event is published after the runners have been called, immediately before readiness switches to `ACCEPTING_TRAFFIC`?',
      accept: ['ApplicationReadyEvent', '/^applicationreadyevent$/i'],
      answer: '`ApplicationReadyEvent`.',
      why: '`ApplicationStartedEvent` comes before the runners, `ApplicationReadyEvent` after them, and the readiness change follows immediately, as the recorded trace shows in lines 9 and 10.',
    },
  ],
  refs: [
    { title: 'Spring Boot reference: Build systems and starters', url: 'https://docs.spring.io/spring-boot/reference/using/build-systems.html' },
    { title: 'Spring Boot reference: SpringApplication', url: 'https://docs.spring.io/spring-boot/reference/features/spring-application.html' },
    { title: 'Spring Boot 4.0 migration guide (modules and starters)', url: 'https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide' },
  ],
};
