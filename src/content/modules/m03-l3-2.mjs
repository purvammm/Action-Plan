// Lesson 3.2 · Auto-configuration
export default {
  id: 'l3-2',
  num: '3.2',
  title: 'Auto-configuration',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l3-1', 'l2-3'],
  simple:
    'Auto-configuration is a set of ordinary Spring configuration classes that Boot adds after your own. Each one is guarded by conditions such as "this class is on the classpath", "this property is set" or "the application has not defined this bean", so it creates the usual beans only when they make sense and steps aside when you define your own. When a bean is missing or behaves oddly, the condition report tells you exactly which condition decided.',
  analogy: {
    text:
      'A kirana store in Kothrud has a standing order with its dairy supplier: every morning, deliver twenty crates of toned milk, but only if the fridge is working, only on days the store opens, and not if the owner has already bought milk elsewhere. The driver checks each condition before unloading and leaves a delivery note that lists what was delivered and, for every item left on the truck, the reason. When the owner wonders why there is no milk, the note answers the question in one line.',
    limit:
      'The analogy breaks at timing: the driver checks every morning, but Boot evaluates conditions once, at start-up, so a bean added later never makes an auto-configuration back off.',
  },
  how: `#### Where auto-configuration comes from

\`@SpringBootApplication\` combines three annotations: \`@SpringBootConfiguration\` (a \`@Configuration\`), \`@ComponentScan\` from the main class's package, and \`@EnableAutoConfiguration\`. The last one imports \`AutoConfigurationImportSelector\`, which is a \`DeferredImportSelector\`: Spring runs it only after every one of your configuration classes has been parsed and its bean definitions registered. That ordering is the whole trick behind "backing off".

The selector reads \`META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports\` from every jar on the classpath (one class name per line, \`#\` for comments), then works through a short pipeline:

{{diagram:l3-2-pipeline}}

1. **Exclusions.** Classes named in \`@SpringBootApplication(exclude = ...)\`, \`excludeName\` or the \`spring.autoconfigure.exclude\` property are removed.
2. **Fast filter.** \`OnClassCondition\`, \`OnWebApplicationCondition\` and \`OnBeanCondition\` check each candidate against \`META-INF/spring-autoconfigure-metadata.properties\`, an index that \`spring-boot-autoconfigure-processor\` writes at build time, so most non-matching classes are discarded without being loaded.
3. **Sort.** Alphabetically first, then by \`@AutoConfigureOrder\`, then by \`@AutoConfiguration(before = ..., after = ...)\` and their \`...Name\` forms. Ordering decides when bean *definitions* are registered, not when beans are created.
4. **Evaluate.** Each remaining class is parsed like a normal \`@Configuration\` class; its conditions are evaluated first on the class, then on each nested configuration and each \`@Bean\` method.

Setting \`spring.boot.enableautoconfiguration=false\` switches the whole mechanism off.

#### The conditions you will meet

| Annotation | Matches when | Typical use |
|---|---|---|
| \`@ConditionalOnClass\`, \`@ConditionalOnMissingClass\` | a class is (not) on the classpath | "the technology is present" |
| \`@ConditionalOnBean\`, \`@ConditionalOnMissingBean\`, \`@ConditionalOnSingleCandidate\` | matching bean definitions are (not) registered so far | backing off when you define your own |
| \`@ConditionalOnProperty\`, \`@ConditionalOnBooleanProperty\` | a property exists or has a value; \`matchIfMissing\` sets the default | feature switches |
| \`@ConditionalOnWebApplication\`, \`@ConditionalOnNotWebApplication\` | the context is (not) a servlet or reactive web context | web-only beans |
| \`@ConditionalOnResource\`, \`@ConditionalOnExpression\`, \`@ConditionalOnThreading\`, \`@ConditionalOnCloudPlatform\` | a file exists, a SpEL expression is true, virtual threads are on, Kubernetes is detected | rarer cases |

Boot reads class-level annotations from the bytecode with ASM before it loads a class, so \`@ConditionalOnClass(MeterRegistry.class)\` is safe even when Micrometer is absent. A \`@Bean\` method is different: its return type is loaded with the class, so put class conditions for optional libraries on a nested \`@Configuration\` class, as the PaySetu starter does. Every condition produces a \`ConditionOutcome\` with a message, and \`ConditionEvaluationReport\` collects them all.

#### Backing off

\`@ConditionalOnMissingBean\` looks at the bean definitions registered *so far*. Your classes are always registered before auto-configuration, so your bean wins and Boot's is skipped. Without arguments on a \`@Bean\` method, it checks the method's return type. The recorded run shows the trap that follows. Adding a hand-made \`JsonMapper\` to switch on indentation made \`JacksonAutoConfiguration#jacksonJsonMapper\` back off, and every \`spring.jackson.*\` property went with Boot's mapper: the API changed from \`price_paise\` to \`pricePaise\`. \`jsonMapperBuilder\` still matched, so the fix keeps Boot's mapper and adds to it through a \`JsonMapperBuilderCustomizer\`. The same holds elsewhere: your own \`DataSource\` turns off every \`spring.datasource.hikari.*\` default. Because the result depends on what was registered first, never use bean conditions in your application's own \`@Configuration\` classes; they are reliable only in auto-configuration.

#### Reading the condition report

Start with \`--debug\` (or \`debug=true\`) and Boot logs the CONDITIONS EVALUATION REPORT with four sections: positive matches, negative matches, exclusions and unconditional classes. Each entry names a class or \`Class#beanMethod\`, the condition, its message and the condition class. The recorded web application had 52 positive matches, 40 negative matches and 7 unconditional classes. When start-up fails, Boot suggests re-running with \`debug\` enabled, and on a running service the \`conditions\` Actuator endpoint returns the same data as JSON. To debug a missing bean, search the report for its class:

- **Not listed at all:** the module is not on the classpath (lesson 3.1).
- **A negative match:** the message names the deciding condition, such as "found beans of type ... catalogueJsonMapper".
- **A positive match, but wrong behaviour:** check the bound values with the \`configprops\` and \`env\` endpoints (lesson 3.5).

#### A starter of your own

A custom starter packages a library with its auto-configuration. Name it \`paysetu-spring-boot-starter\`, because the \`spring-boot-\` prefix belongs to Boot's own artefacts. Annotate the class with \`@AutoConfiguration\` (which implies \`proxyBeanMethods = false\`), list it in the imports file, and keep it out of every component-scanned package. Bind settings into \`@ConfigurationProperties\`, give each bean \`@ConditionalOnMissingBean\` with an explicit type, and add a property switch for when things go wrong. Mark optional libraries \`<optional>true</optional>\`, add \`spring-boot-configuration-processor\` and \`spring-boot-autoconfigure-processor\`, and test the conditions with \`ApplicationContextRunner\`, which starts a tiny context per test in milliseconds.`,
  diagrams: [
    {
      id: 'l3-2-pipeline',
      type: 'flow',
      title: 'How auto-configuration candidates become beans',
      desc:
        'Top row, left to right: the AutoConfiguration.imports files in every jar list the candidate classes; exclusions are removed and a fast filter uses build-time metadata to drop classes whose required classes are missing; the survivors are sorted alphabetically, then by order and by before and after rules; finally the conditions of each class and each bean method are evaluated. Bottom row: your own configuration is parsed first and its bean definitions are already in the registry. When the conditions match, the auto-configuration adds its bean definitions to the registry; every outcome and its reason is recorded in the condition report.',
      cols: 4,
      rows: 2,
      cellW: 158,
      nodes: [
        { id: 'imports', label: 'AutoConfiguration .imports', sub: 'in every jar', kind: 'box', at: [0, 0] },
        { id: 'filter', label: 'Exclude, filter', sub: 'exclude=, metadata index', kind: 'box', at: [1, 0] },
        { id: 'sort', label: 'Sort', sub: 'A-Z, order, after', kind: 'box', at: [2, 0] },
        { id: 'eval', label: 'Evaluate', sub: 'class, then @Bean', kind: 'decision', at: [3, 0] },
        { id: 'mine', label: 'Your configuration', sub: 'parsed first', kind: 'service', at: [0, 1] },
        { id: 'registry', label: 'Bean definitions', sub: 'yours already here', kind: 'store', at: [1, 1] },
        { id: 'report', label: 'Condition report', sub: '--debug, /conditions', kind: 'note', at: [3, 1] },
      ],
      edges: [
        { from: 'imports', to: 'filter', style: 'call' },
        { from: 'filter', to: 'sort', style: 'call' },
        { from: 'sort', to: 'eval', style: 'call' },
        { from: 'mine', to: 'registry', style: 'call' },
        { from: 'eval', to: 'registry', label: 'match: add beans', style: 'call', fromSide: 'bottom', toSide: 'top' },
        { from: 'eval', to: 'report', label: 'outcome', style: 'event' },
      ],
    },
  ],
  widget: 'autoconfig-explorer',
  example: {
    intro:
      'Two recorded runs. The first starts `catalogue-service` three ways: with Boot\'s own `JsonMapper`, with a hand-made `JsonMapper` (plus the `--debug` report that explains the result), and with a customizer instead. The second is a two-module Maven build: a `paysetu-spring-boot-starter` with its auto-configuration, imports file and `ApplicationContextRunner` tests, and a `checkout-app` that uses it, started once normally, once with the `dev` profile that defines its own client, and once with the starter switched off.',
    tabs: [
      { label: 'Backing off, and the report that explains it', example: 'm03/l3-2/condition-report' },
      { label: 'A PaySetu starter of your own', example: 'm03/l3-2/custom-starter' },
    ],
    after:
      'In the first run, the only change between the first two starts was one `@Bean`, yet the field name changed from `price_paise` to `pricePaise`: the hand-made mapper made Boot\'s mapper back off and took the `spring.jackson.property-naming-strategy` setting with it. The report names the deciding bean, `catalogueJsonMapper`, and shows that `jsonMapperBuilder` still matched, which is why the customizer kept snake case and added indentation. In the starter build, the four context-runner tests ran in under a second without any server. The three starts then show one condition deciding each time: `@ConditionalOnMissingBean` found `fakePaySetuClient` in the `dev` profile, `@ConditionalOnBooleanProperty` stopped the whole class when `rasoi.paysetu.enabled=false`, and `MetricsConfiguration` never matched because `checkout-app` has no Micrometer. Use the simulator below to toggle classpath entries, properties and user beans, predict which auto-configurations apply, and compare your answer with the deciding condition.',
  },
  tryIt: [
    {
      id: 'l3-2-t1',
      type: 'predict',
      prompt:
        '`application.properties` sets `spring.jackson.property-naming-strategy=SNAKE_CASE`. The `own-mapper` profile adds `@Bean JsonMapper catalogueJsonMapper()` built with `JsonMapper.builder().enable(SerializationFeature.INDENT_OUTPUT).build()`. What does the runner print for `RR-SKU-0042` with that profile active?',
      code: 'record Product(String sku, String name, long pricePaise) {}',
      options: [
        { text: 'Indented JSON with the field `pricePaise`', correct: true, why: 'Right. Boot\'s `JsonMapper` backed off, so the naming strategy, which only Boot\'s builder applies, was lost, while the hand-made mapper still indented. The recorded run printed exactly this.' },
        { text: 'Indented JSON with the field `price_paise`', correct: false, why: 'That is the customizer profile\'s output: a `JsonMapperBuilderCustomizer` adds to Boot\'s builder, so the properties still apply.' },
        { text: 'One-line JSON with the field `price_paise`', correct: false, why: 'That is the default profile: Boot\'s mapper with snake case and no indentation.' },
        { text: 'Start-up fails with `NoUniqueBeanDefinitionException` for `JsonMapper`', correct: false, why: 'There is only one `JsonMapper`: `@ConditionalOnMissingBean` on Boot\'s `jacksonJsonMapper` method saw yours and skipped its own.' },
      ],
    },
    {
      id: 'l3-2-t2',
      type: 'fill',
      prompt: 'Complete the file name that registers the starter\'s auto-configuration, and the condition that gives it a kill switch which is on by default.',
      code: `# src/main/resources/META-INF/spring/___
in.rasoirush.paysetu.autoconfigure.PaySetuAutoConfiguration

// PaySetuAutoConfiguration.java
@AutoConfiguration
@___(name = "rasoi.paysetu.enabled", matchIfMissing = true)
public class PaySetuAutoConfiguration { ... }`,
      blanks: [
        ['org.springframework.boot.autoconfigure.AutoConfiguration.imports'],
        ['ConditionalOnBooleanProperty', '@ConditionalOnBooleanProperty', 'ConditionalOnProperty', '@ConditionalOnProperty'],
      ],
      why: 'Boot reads `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports` from every jar; a class listed anywhere else is never a candidate. `@ConditionalOnBooleanProperty` with `matchIfMissing = true` matches unless the property is set to `false`, which the recorded run reported as "found different value in property". `@ConditionalOnProperty(name = ..., havingValue = "true", matchIfMissing = true)` is the older, equivalent form.',
    },
    {
      id: 'l3-2-t3',
      type: 'fixbug',
      prompt:
        'An application defines its own `PaySetuClient` bean (an anonymous class), yet start-up fails with `NoUniqueBeanDefinitionException` wherever a `PaySetuClient` is injected. Click the line in the starter that causes it.',
      code: `@AutoConfiguration
@EnableConfigurationProperties(PaySetuProperties.class)
public class PaySetuAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean
    @ConditionalOnProperty(prefix = "rasoi.paysetu", name = "base-url")
    HttpPaySetuClient paySetuClient(PaySetuProperties properties) {
        return new HttpPaySetuClient(properties.baseUrl(), properties.merchantId(), properties.timeout());
    }
}`,
      bugLines: [6],
      fix: 'Name the type the application would replace: `@ConditionalOnMissingBean(PaySetuClient.class)`, as the recorded starter does. Returning the interface type from the method also works.',
      why: 'Without arguments, `@ConditionalOnMissingBean` on a `@Bean` method checks the method\'s return type, here `HttpPaySetuClient`. The application\'s anonymous client is a `PaySetuClient` but not an `HttpPaySetuClient`, so the condition matches, both beans exist, and every single-valued `PaySetuClient` injection point becomes ambiguous.',
    },
  ],
  mistakes: [
    {
      mistake: 'Defining your own `JsonMapper` (or `DataSource`, or `RestClient.Builder`) to change one setting.',
      fix: 'Your bean replaces Boot\'s completely, together with every related property. Use the customisation hook instead: `JsonMapperBuilderCustomizer`, `spring.datasource.hikari.*` properties, `RestClientCustomizer`.',
    },
    {
      mistake: 'Putting `@ConditionalOnMissingBean` or `@ConditionalOnBean` on beans in your application\'s own `@Configuration` classes.',
      fix: 'The outcome depends on the order in which your classes happen to be parsed. Use bean conditions only in auto-configuration, which Boot always processes after user configuration; in application code use profiles or property conditions.',
    },
    {
      mistake: 'Writing a bare `@ConditionalOnMissingBean` on a `@Bean` method that returns an implementation class.',
      fix: 'State the type users will replace, `@ConditionalOnMissingBean(PaySetuClient.class)`, or return the interface. Otherwise a user\'s bean of a different class does not count.',
    },
    {
      mistake: 'Letting component scanning pick up auto-configuration classes, or importing them with `@Import`.',
      fix: 'Keep them in their own package (`...autoconfigure`), outside the scanned packages, and list them only in `AutoConfiguration.imports`; otherwise they are parsed as user configuration and their conditions run too early.',
    },
    {
      mistake: 'Guessing why a bean is missing and adding configuration until it appears.',
      fix: 'Read the condition report (`--debug` or `/actuator/conditions`). It names the deciding condition in one line, and an absent entry means the module is not on the classpath.',
    },
  ],
  production:
    'In production the same report answers the 2 a.m. question "why is this bean not here?". On a running pod, read `/actuator/conditions` (secured, lesson 3.5); when start-up itself fails, Boot\'s `NoSuchBeanDefinitionFailureAnalyzer` prints the auto-configurations that could have created the missing bean and why each did not. Watch out for features that switch on because a jar arrived transitively. The classic case is an embedded database: when H2 is on the classpath and `spring.datasource.url` is missing, `DataSourceAutoConfiguration` creates an in-memory database instead of failing, and a misconfigured pod writes orders into memory. Set connection properties explicitly in every environment and review the dependency tree or SBOM when a feature appears unexpectedly. Platform teams publish internal starters for cross-cutting concerns such as correlation IDs, security defaults and the PaySetu client. Treat them as public libraries: semantic versions, `ApplicationContextRunner` tests for every condition, a kill-switch property, and deprecation entries in `additional-spring-configuration-metadata.json` when a property is renamed, so the properties migrator can guide users (lesson 3.3). Keep conditions cheap. Class conditions are filtered from the metadata index, but `@ConditionalOnExpression` evaluates SpEL for every start-up.',
  deeper:
    'Test slices reuse the mechanism: `@WebMvcTest` and friends are meta-annotated with `@ImportAutoConfiguration`, which reads its own list from `META-INF/spring/<annotation class>.imports`, so a slice loads only the auto-configurations it names. `AutoConfigurationExcludeFilter`, part of `@SpringBootApplication`\'s component scan, skips any class listed in an imports file, which protects you when an auto-configuration package happens to sit under your base package. When a library renames an auto-configuration class, it adds `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.replacements` so that old names in `exclude` and `after` still work; Boot 4 used this while moving classes into modules. `OnBeanCondition` runs in the `REGISTER_BEAN` configuration phase, matches on bean definitions including `FactoryBean` object types, and offers `SearchStrategy.CURRENT`, `ANCESTORS` and `ALL` for context hierarchies; it cannot tell apart generic types that erase to the same class (lesson 1.3). `@AutoConfigurationPackage` records the main class\'s package, which JPA entity scanning and Spring Data repositories use as their default. The report itself is a bean named `autoConfigurationReport` of type `ConditionEvaluationReport`, so a test can assert that an auto-configuration matched.',
  interview: {
    answer:
      'Auto-configuration is plain `@Configuration` classes listed in `AutoConfiguration.imports` files inside each Boot module. `@EnableAutoConfiguration` imports them through a deferred import selector, so they are processed after my own configuration. Boot drops exclusions, filters cheaply with a build-time metadata index, sorts the rest and evaluates each class\'s conditions: `@ConditionalOnClass` for the technology, `@ConditionalOnProperty` for switches, and `@ConditionalOnMissingBean`, so if I defined the bean myself, Boot backs off. To debug, I run with `--debug` or call `/actuator/conditions`. The report lists positive and negative matches with the exact reason, for example "found beans of type JsonMapper catalogueJsonMapper". If a class is not in the report at all, its module is not on the classpath.',
    followUps: [
      {
        q: 'Why did defining one `JsonMapper` bean change the API\'s field names?',
        a: 'Boot\'s `jacksonJsonMapper` is `@ConditionalOnMissingBean`, so it backed off, and only Boot\'s builder applies `spring.jackson.*` properties. The fix is a `JsonMapperBuilderCustomizer`, which adds to Boot\'s builder instead of replacing the mapper; the recorded run kept `price_paise` that way.',
      },
      {
        q: 'How would you build and test an internal starter?',
        a: 'An `@AutoConfiguration` class in its own package, listed in the imports file, with `@ConfigurationProperties`, `@ConditionalOnMissingBean` with explicit types, optional dependencies behind nested `@ConditionalOnClass` classes and a kill switch. I test every condition with `ApplicationContextRunner`, using `FilteredClassLoader` to hide optional classes.',
      },
    ],
  },
  recall: {
    line: 'imports files list candidates; exclude, filter (metadata), sort (A-Z, order, after), evaluate conditions after your config; @ConditionalOnMissingBean = you win; read --debug or /actuator/conditions.',
    cards: [
      { front: 'Why does `@ConditionalOnMissingBean` in auto-configuration see the beans you define?', back: '`@EnableAutoConfiguration` imports through a `DeferredImportSelector`, so Boot evaluates auto-configuration only after all user configuration classes have registered their bean definitions.' },
      { front: 'What does a bare `@ConditionalOnMissingBean` on a `@Bean` method check?', back: 'Whether a bean of the method\'s return type is already defined. If the method returns an implementation class, a user bean of another class does not count, so state the interface explicitly.' },
      { front: 'Name the four sections of the condition evaluation report.', back: 'Positive matches, negative matches, exclusions and unconditional classes. Each entry names the condition, its message and the condition class.' },
      { front: 'A bean is missing and its auto-configuration class does not appear in the report at all. What does that tell you?', back: 'The class was never a candidate: its module (and usually its starter) is not on the classpath, as with `flyway-core` alone in Boot 4.' },
    ],
  },
  quick: [
    {
      id: 'l3-2-q1',
      type: 'single',
      prompt: 'Your application defines `@Bean DataSource ordersDataSource()`. What happens to Boot\'s `DataSourceAutoConfiguration` pool and its `spring.datasource.hikari.*` settings?',
      options: [
        { text: 'Boot backs off: your `DataSource` is used and the Hikari properties no longer apply to it.', correct: true, why: 'The pool is guarded by `@ConditionalOnMissingBean`, and only Boot\'s pool binds those properties; you configure your own bean yourself.' },
        { text: 'Boot creates a second `DataSource` and marks it `@Primary`.', correct: false, why: 'Auto-configuration does not compete with your beans; it steps aside.' },
        { text: 'Start-up fails because two configurations define a `DataSource`.', correct: false, why: 'Bean-definition overriding is off by default, but no overriding happens here: Boot never registers its definition.' },
        { text: 'Boot copies the Hikari properties onto your bean.', correct: false, why: 'Properties bind only to the objects Boot creates (or to your own `@ConfigurationProperties` beans).' },
      ],
    },
    {
      id: 'l3-2-q2',
      type: 'multi',
      prompt: 'Which of these stop a specific auto-configuration class from being applied? Select all that apply.',
      options: [
        { text: '`@SpringBootApplication(exclude = DataSourceAutoConfiguration.class)`', correct: true, why: 'Excluded classes are removed before any condition is evaluated and appear under "Exclusions" in the report.' },
        { text: '`spring.autoconfigure.exclude=org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration`', correct: true, why: 'The property form works in any property source, for example per profile.' },
        { text: 'A false condition, such as a missing class or a switch property set to `false`', correct: true, why: 'That is how the recorded PaySetu run switched the whole class off with `rasoi.paysetu.enabled=false`.' },
        { text: 'Starting the application with `--debug`', correct: false, why: '`--debug` only prints the report; it changes nothing.' },
        { text: 'Removing the class from the main class\'s package', correct: false, why: 'Auto-configuration is found through imports files in jars, not through component scanning.' },
      ],
    },
    {
      id: 'l3-2-q3',
      type: 'short',
      prompt: 'Which Actuator endpoint returns the condition evaluation report of a running application as JSON?',
      accept: ['conditions', '/^(\\/actuator\\/)?conditions$/i'],
      answer: '`conditions`, at `/actuator/conditions` once it is exposed.',
      why: 'It contains the same positive and negative matches as the `--debug` log output, without restarting the service.',
    },
  ],
  refs: [
    { title: 'Spring Boot reference: Auto-configuration', url: 'https://docs.spring.io/spring-boot/reference/using/auto-configuration.html' },
    { title: 'Spring Boot reference: Creating your own auto-configuration', url: 'https://docs.spring.io/spring-boot/reference/features/developing-auto-configuration.html' },
    { title: 'Spring Boot Actuator API: Conditions evaluation report', url: 'https://docs.spring.io/spring-boot/api/rest/actuator/conditions.html' },
  ],
};
