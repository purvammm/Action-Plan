// Lesson 2.3 · Configuration and profiles
export default {
  id: 'l2-3',
  num: '2.3',
  title: 'Configuration and profiles',
  minutes: 60,
  label: 'Core',
  prereqs: ['l2-1'],
  simple:
    'Configuration is the set of values that change between your laptop, test and production, such as the delivery fee or the PaySetu address, kept outside the code. Spring collects these values from several places, such as system properties, environment variables and files, and the first place that has a key wins. You read single values with `@Value` or, in Boot, bind a whole group into a checked record, and you use profiles and conditions to decide which beans exist at all.',
  analogy: {
    text:
      'The delivery fee at a Rasoi Rush store is decided on a notice board with layers of paper. Head office pins the standard rate card at the back, the city office can pin a sheet over one line, and the store manager can stick a note over that for a single evening; anyone reading the board sees the top-most sheet for each line. Profiles are the different boards the company keeps, one for the training store and one for the real stores, and each morning the shift decides which board to hang.',
    limit:
      'The analogy breaks at checking: a paper notice says whatever someone wrote, while a validated `@ConfigurationProperties` record refuses to start the service when a value is missing or negative.',
  },
  how: `#### The \`Environment\`: profiles plus property sources

Every Spring context has an \`Environment\`, which holds two things: the active profiles, and an ordered list of *property sources* (\`MutablePropertySources\`). \`getProperty(key)\` asks each source in turn and returns the first value it finds. A plain \`StandardEnvironment\` starts with two sources, JVM system properties (\`-D\`) and then operating-system environment variables; \`@PropertySource("classpath:rasoi.properties")\` adds a file at the end, with the lowest precedence. The recorded runs read \`rasoi.delivery.fee\` as 25.00 from the file, 35.00 once \`RASOI_DELIVERY_FEE\` was set, and 0.00 once \`-Drasoi.delivery.fee\` was added too. The environment-variable source finds a dotted key under its upper-case, underscore form, so \`rasoi.delivery.fee\` matches \`RASOI_DELIVERY_FEE\`.

Boot keeps this model and adds sources above and below it: command-line arguments on top, then system properties, then environment variables, then \`application-{profile}.properties\` and \`application.properties\`, and \`@PropertySource\` files near the bottom. The full order is in [lesson 3.3](#/learn/m03/l3-3).

{{diagram:l2-3-sources}}

#### \`@Value\`: one value at a time

\`@Value("\${rasoi.delivery.fee}")\` on a constructor parameter injects one resolved value; \`\${rasoi.delivery.promise-minutes:20}\` supplies a default after the colon, and a missing key without a default fails start-up with "Could not resolve placeholder". \`#{...}\` is a SpEL expression, evaluated when the bean is created. Conversion is the trap. Plain Spring converts with JavaBeans property editors unless a bean named \`conversionService\` exists: \`BigDecimal\` and \`String[]\` work, but \`List<String>\` receives *one* element holding the whole comma-separated string (the recorded \`1 entry\`), and \`Duration\` fails with "no matching editors or conversion strategy found". Boot registers \`ApplicationConversionService\`, which splits lists and reads \`20m\` or \`3s\` as durations; the same \`@Value\` gave 4 entries there.

#### \`@ConfigurationProperties\` records (Boot)

For a group of settings, Boot binds a prefix into one typed, immutable object:

\`\`\`java
@ConfigurationProperties("rasoi.delivery")
@Validated
public record DeliveryProperties(@NotNull @PositiveOrZero BigDecimal fee,
                                 @DefaultValue("20m") Duration promise,
                                 @NotEmpty List<String> stores) {}
\`\`\`

A record binds through its constructor (no \`@ConstructorBinding\` needed when it has one constructor), and \`@DefaultValue\` covers missing keys. Binding is *relaxed*: \`free-above\`, \`freeAbove\` and the environment variable \`RASOI_DELIVERY_FREEABOVE\` (dots become underscores, dashes are removed) all reach \`freeAbove\`. Register the record with \`@ConfigurationPropertiesScan\` or \`@EnableConfigurationProperties\`, and add \`spring-boot-configuration-processor\` to get completion in the IDE. With \`@Validated\`, Jakarta constraints and \`spring-boot-starter-validation\` (Hibernate Validator 9.1), a bad value stops start-up with a report that names the property, the value, its origin and the reason, before any bean has used it.

| | \`@Value\` | \`@ConfigurationProperties\` |
|---|---|---|
| Part of | Spring Framework | Spring Boot |
| Unit | one key | a whole prefix, as one object |
| Relaxed binding | limited | yes |
| Validation | no | yes, with \`@Validated\` |
| IDE metadata | no | yes, with the configuration processor |
| SpEL | yes | no |

#### Profiles and profile groups

\`@Profile("dev")\` registers a bean only when \`dev\` is active, and expressions combine names with \`!\`, \`&\` and \`|\` (parentheses are required when mixing \`&\` and \`|\`): the live PaySetu client is \`@Profile("!dev & !perf")\`. Activate profiles with \`spring.profiles.active\` as a system property or as the environment variable \`SPRING_PROFILES_ACTIVE\`; when none is active, the profile named \`default\` is. Boot adds profile-specific files (\`application-prod.properties\`) and *profile groups*: \`spring.profiles.group.prod=paysetu-live,pg-primary\` makes \`--spring.profiles.active=prod\` activate all three, as recorded.

#### Conditional beans

\`@Conditional(DronePilotEnabled.class)\` registers a bean only if the \`Condition\`'s \`matches(ConditionContext, AnnotatedTypeMetadata)\` returns \`true\`. Conditions run while configuration classes are parsed, before any bean exists, so they may read the \`Environment\`, the class loader and the definitions registered so far, but must not call beans. \`@Profile\` is itself \`@Conditional(ProfileCondition.class)\`, and Boot's \`@ConditionalOnProperty\`, \`@ConditionalOnClass\` and \`@ConditionalOnMissingBean\` are ready-made conditions ([lesson 3.2](#/learn/m03/l3-2)).

#### Null-safety with JSpecify

Spring Framework 7 declares the nullness of its own APIs with JSpecify annotations (\`org.jspecify.annotations\`) and deprecates its older \`org.springframework.lang.Nullable\`. A \`package-info.java\` with \`@NullMarked\` makes every type in the package non-null unless marked \`@Nullable\`, a type-use annotation written next to the type: \`private @Nullable LoyaltyClient loyalty\`. The annotations change nothing at run time by themselves; a checker enforces them at build time. NullAway, an Error Prone plugin, run with \`OnlyNullMarked=true\`, flagged both recorded bugs, including a dereference of Spring's own \`Environment.getProperty\`, which is declared \`@Nullable\`. Spring also reads the annotations: a \`@Nullable\` constructor parameter is an optional dependency, so the context started without a \`LoyaltyClient\` bean and passed \`null\`. In Kotlin, JSpecify types appear as nullable types.`,
  diagrams: [
    {
      id: 'l2-3-sources',
      type: 'layers',
      title: 'Who wins a property lookup',
      desc:
        'Property sources from highest to lowest precedence. Command-line arguments such as --rasoi.delivery.fee=20.00, in Boot only. JVM system properties such as -Drasoi.delivery.fee=0.00. Operating-system environment variables such as RASOI_DELIVERY_FEE=35.00. Boot config files, application-{profile}.properties before application.properties, in Boot only. @PropertySource files such as rasoi.properties with 25.00. Finally the default in a ${key:default} placeholder, used only when no source has the key. The first source that holds the key wins.',
      layers: [
        { label: 'Command-line arguments', sub: 'Boot only: --rasoi.delivery.fee=20.00', kind: 'muted' },
        { label: 'JVM system properties', sub: '-Drasoi.delivery.fee=0.00', kind: 'accent' },
        { label: 'OS environment variables', sub: 'RASOI_DELIVERY_FEE=35.00', kind: 'box' },
        { label: 'application-{profile}.properties, then application.properties', sub: 'Boot only', kind: 'muted' },
        { label: '@PropertySource files', sub: 'rasoi.properties: rasoi.delivery.fee=25.00', kind: 'box' },
        { label: 'Placeholder default', sub: '${key:default}, used only when no source has the key', kind: 'muted' },
      ],
      caption: 'The first source that holds the key wins; grey layers exist only in Boot.',
    },
  ],
  example: {
    intro:
      'Three examples. The first is plain Spring Framework 7.1.1: one program started three times with different environment variables and system properties, printing where `rasoi.delivery.fee` came from, which PaySetu client the active profile selected and whether the conditional drone bean exists. The second is a small Boot 4.2.1 application that binds the same settings into a validated record and uses a profile group; its last start fails on purpose. The third compiles a `@NullMarked` package with NullAway, then compiles it again with the check relaxed to a warning and runs it, to show what the check prevents.',
    tabs: [
      { label: 'Property sources and profiles', example: 'm02/l2-3/environment' },
      { label: '@ConfigurationProperties (Boot)', example: 'm02/l2-3/config-properties' },
      { label: 'JSpecify and NullAway', example: 'm02/l2-3/null-safety' },
    ],
    after:
      'In the plain runs the list of property sources never changed; only the first source holding the key did: the file in run 1, `systemEnvironment` in run 2, `systemProperties` in run 3. The same comma-separated value became 4 entries as `String[]` but 1 entry as `List<String>`. `@Profile("!dev & !perf")` chose the live client only when neither profile was active, and `DroneDispatch` existed only in run 3. In the Boot runs, activating `prod` switched on its whole group, `--rasoi.delivery.promise=15m` arrived as `PT15M`, and the failure report named the property, its value and its origin, an environment variable, before any bean used the bad fee. NullAway flagged both dereferences at build time; the relaxed build showed the two `NullPointerException`s they would have caused, next to the clear message from `getRequiredProperty`.',
  },
  tryIt: [
    {
      id: 'l2-3-t1',
      type: 'predict',
      prompt:
        'You start the recorded plain-Spring `ConfigApp` with the environment variables `RASOI_DELIVERY_FEE=35.00` and `SPRING_PROFILES_ACTIVE=dev`, plus the JVM option `-Drasoi.delivery.fee=10.00`. What does it print for the fee on a ₹30.00 basket, and which PaySetu client?',
      options: [
        { text: '₹10.00 and `FakePaySetuClient`', correct: true, why: 'Right. System properties come before environment variables, and the `dev` profile, activated through the environment, selects the fake client.' },
        { text: '₹35.00 and `FakePaySetuClient`', correct: false, why: 'The environment variable loses to the system property, as run 3 showed with 0.00.' },
        { text: '₹25.00 and `LivePaySetuClient`', correct: false, why: 'The file has the lowest precedence, and `dev` is active, so `!dev & !perf` does not match.' },
        { text: '₹10.00 and `LivePaySetuClient`', correct: false, why: 'The fee is right, but `SPRING_PROFILES_ACTIVE=dev` activates `dev` in the same way as `-Dspring.profiles.active=dev`.' },
      ],
    },
    {
      id: 'l2-3-t2',
      type: 'fill',
      prompt: 'Complete the Boot record so that start-up fails when `rasoi.paysetu.base-url` is missing, and the timeout defaults to 3 seconds.',
      code: `@ConfigurationProperties("rasoi.paysetu")
@___
public record PaySetuProperties(
        @NotNull URI baseUrl,
        @___("3s") Duration timeout,
        @NotBlank String merchantId) {}`,
      blanks: [['Validated', '@Validated'], ['DefaultValue', '@DefaultValue']],
      why: '`@Validated` makes Boot run the Jakarta constraints when it binds the record, so a missing URL produces the "Binding to target ... failed" report. `@DefaultValue("3s")` supplies a value when the key is absent, converted to a `Duration` by Boot\'s conversion service.',
    },
    {
      id: 'l2-3-t3',
      type: 'fixbug',
      prompt: 'This class sits in a `@NullMarked` package, and NullAway fails the build. Click the line that NullAway reports.',
      code: `@Service
public class RefundService {
    private final Environment env;

    RefundService(Environment env) { this.env = env; }

    Duration refundWindow() {
        String days = env.getProperty("rasoi.refund.window-days");
        return Duration.ofDays(Long.parseLong(days.strip()));
    }
}`,
      bugLines: [9],
      fix: 'Avoid the nullable value: `long days = env.getProperty("rasoi.refund.window-days", Long.class, 7L);` gives a default, and `env.getRequiredProperty(...)` fails fast with "Required key ... not found". Or bind the setting into a validated `@ConfigurationProperties` record.',
      why: '`Environment.getProperty(String)` is declared `@Nullable` in Spring 7, so `days` may be `null` and `days.strip()` is the dereference that NullAway reports, as it did for `env.getProperty(...).strip()` in the recorded build.',
    },
  ],
  mistakes: [
    {
      mistake: 'Reading the same keys with `@Value` in five different classes.',
      fix: 'Bind the group once into a `@ConfigurationProperties` record and inject the record: one place for defaults, validation and documentation.',
    },
    {
      mistake: 'Expecting `@Value("${rasoi.stores}") List<String>` to split the value in plain Spring.',
      fix: 'Use `String[]`, register a `DefaultFormattingConversionService` bean named `conversionService`, or use Boot, whose conversion service splits lists.',
    },
    {
      mistake: 'Committing secrets such as the PaySetu webhook secret to `application.properties`.',
      fix: 'Supply secrets through environment variables, Kubernetes secrets or a vault mounted as a config tree (lesson 3.3), and never log them.',
    },
    {
      mistake: 'Guarding a fake bean with `@Profile("!prod")`.',
      fix: 'A new environment such as `staging` would get the fake PaySetu client. Guard fakes with a positive profile, `@Profile("dev")`, and make the live client the default.',
    },
    {
      mistake: 'One huge profile per environment that overrides dozens of values.',
      fix: 'Use profiles to choose beans and capabilities, properties for values that differ, and profile groups to give each environment one name.',
    },
    {
      mistake: 'Marking a dependency `@Nullable`, then calling it without a check.',
      fix: 'Check for `null` or use `ObjectProvider.ifAvailable(...)`, and let NullAway enforce the rule in `@NullMarked` packages.',
    },
  ],
  production:
    'Configuration mistakes are a classic cause of outages, so make them fail at start-up. Bind each group of settings into a validated `@ConfigurationProperties` record: a negative fee or a missing PaySetu URL then stops the first pod of a rollout with a report that names the property and its origin, instead of producing wrong bills for an hour. Keep values that differ between environments in environment variables or Kubernetes config maps and secrets, not in profile files baked into the image, so one image moves unchanged from test to production. Use profiles to select beans (`paysetu-live` versus a fake) and profile groups to give an environment one name. Treat secrets separately: mount them as files or inject them from a vault, never commit them, and never print the `Environment`. Actuator\'s `env` and `configprops` endpoints mask values by default (`show-values=never`) for this reason (lesson 3.5). For null-safety, Spring 7 is annotated with JSpecify, so `@NullMarked` packages plus NullAway in CI catch a whole class of `NullPointerException`s before they reach a dark store at 9 p.m.; teams usually start with `OnlyNullMarked=true` and mark packages one at a time.',
  deeper:
    'Behind `@ConfigurationProperties` is Boot\'s `Binder`, which reads the `Environment` through `ConfigurationPropertySource` adapters that understand relaxed names. Plain Spring\'s `SystemEnvironmentPropertySource` is simpler: it tries the key as given, then with dots and hyphens replaced by underscores, then in upper case, so for `rasoi.delivery.free-above` it looks for `RASOI_DELIVERY_FREE_ABOVE`, while Boot\'s binder expects `RASOI_DELIVERY_FREEABOVE`. Values from `@DefaultValue` never appear in the `Environment`, so a `Condition` or an `@Value` that reads the same key needs its own default. In Boot, `@PropertySource` files are added while configuration classes are parsed, which is too late for `logging.*` and `spring.main.*`. SpEL in `@Value("#{...}")` can reference other beans with `@beanName`, but a typo there fails only at run time, so keep it rare. Profile expressions are parsed by `Profiles.of(...)`, the same parser `env.acceptsProfiles(...)` uses. Spring\'s run-time `Nullness` API recognises JSpecify, Kotlin nullability and any annotation named `Nullable`, which is why the constructor parameter became optional. Packages are not hierarchical for JSpecify: `@NullMarked` on `in.rasoirush.payment` does not cover `in.rasoirush.payment.paysetu`, which needs its own `package-info.java`. NullAway\'s `JSpecifyMode=true` extends checking to generics, arrays and varargs; the Spring reference recommends it only as a second step, and it needs JDK 22 or later.',
  interview: {
    answer:
      'Spring resolves every property through the `Environment`, an ordered list of property sources where the first one holding the key wins. In Boot a command-line argument beats a system property, which beats an environment variable, which beats `application.properties`, so one image can run everywhere with the differences injected from outside. For anything more than one value I bind a prefix into a `@ConfigurationProperties` record. It is typed, immutable and relaxed about naming, the IDE can complete it, and with `@Validated` a bad value stops start-up with a report naming its origin. `@Value` is fine for a one-off or a SpEL expression. Profiles choose beans, like a fake PaySetu client in dev, and profile groups give each environment one name.',
    followUps: [
      {
        q: 'Why can `@Value("${rasoi.stores}") List<String>` behave differently in plain Spring and in Boot?',
        a: 'Plain Spring converts with property editors unless a `conversionService` bean exists, so the list gets one element holding the whole string. Boot registers `ApplicationConversionService`, which splits on commas; the recorded runs printed 1 and 4 entries.',
      },
      {
        q: 'What does JSpecify give you in Spring 7?',
        a: 'Spring\'s APIs declare nullness with `@NullMarked` and `@Nullable`, so NullAway or the IDE flags a dereference such as `env.getProperty(...).strip()` at build time. At run time Spring treats a `@Nullable` injection point as optional, and Kotlin sees those types as nullable.',
      },
    ],
  },
  recall: {
    line: 'First property source holding the key wins (Boot: args > -D > env > application.properties > @PropertySource); groups of settings go into validated records; profiles choose beans; @NullMarked + NullAway catch nulls at build time.',
    cards: [
      { front: 'In plain Spring, which wins: a `-D` system property, an environment variable or a `@PropertySource` file?', back: 'The system property, then the environment variable, then the file. The recorded runs read 0.00, 35.00 and 25.00 from those three sources.' },
      { front: 'What does a Boot profile group do?', back: '`spring.profiles.group.prod=paysetu-live,pg-primary` makes activating `prod` also activate `paysetu-live` and `pg-primary`; the recorded run listed all three.' },
      { front: 'How do you make a `@ConfigurationProperties` record fail start-up on a bad value?', back: 'Annotate it with `@Validated`, put Jakarta constraints such as `@PositiveOrZero` on its components and add `spring-boot-starter-validation`. Boot then reports the property, value, origin and reason.' },
      { front: 'What does NullAway\'s `OnlyNullMarked=true` setting mean?', back: 'It checks only packages annotated `@NullMarked`, where types are non-null unless marked `@Nullable`, so a team can adopt null-safety one package at a time.' },
    ],
  },
  quick: [
    {
      id: 'l2-3-q1',
      type: 'single',
      prompt: 'In a Boot 4.2 service, `application.properties` sets `rasoi.delivery.fee=25.00`, the container sets `RASOI_DELIVERY_FEE=30.00`, and the pod starts with `--rasoi.delivery.fee=20.00`. Which value does the service use?',
      options: [
        { text: '20.00', correct: true, why: 'Command-line arguments have the highest precedence of the three.' },
        { text: '30.00', correct: false, why: 'Environment variables beat `application.properties` but lose to command-line arguments.' },
        { text: '25.00', correct: false, why: 'The packaged file is the lowest of the three sources.' },
        { text: 'Start-up fails because the key is defined three times', correct: false, why: 'Several definitions are normal; precedence decides, it never fails.' },
      ],
    },
    {
      id: 'l2-3-q2',
      type: 'multi',
      prompt: 'Which are advantages of a `@ConfigurationProperties` record over several `@Value` parameters? Select all that apply.',
      options: [
        { text: 'Relaxed binding of names such as `free-above`, `freeAbove` and `RASOI_DELIVERY_FREEABOVE`', correct: true, why: '`@Value` supports this only in a limited way.' },
        { text: 'Validation with `@Validated` and Jakarta constraints at start-up', correct: true, why: 'The recorded run failed with a report naming the property and its origin.' },
        { text: 'IDE completion through the configuration processor', correct: true, why: 'The processor generates metadata for every bound property.' },
        { text: 'SpEL expressions in the values', correct: false, why: 'SpEL is a `@Value` feature; `@ConfigurationProperties` does not evaluate it.' },
        { text: 'It works with plain Spring Framework, without Boot', correct: false, why: 'It is a Boot feature; plain Spring offers `@Value` and the `Environment`.' },
      ],
    },
    {
      id: 'l2-3-q3',
      type: 'short',
      prompt: 'Which JSpecify annotation, usually placed in `package-info.java`, makes every type in the package non-null unless it is marked `@Nullable`?',
      accept: ['@NullMarked', 'NullMarked', 'org.jspecify.annotations.NullMarked', '/^@?(org\\.jspecify\\.annotations\\.)?nullmarked$/i'],
      answer: '`@NullMarked` from `org.jspecify.annotations`.',
      why: 'Spring Framework 7 marks its own packages this way, and NullAway with `OnlyNullMarked=true` checks only such packages.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: Environment abstraction', url: 'https://docs.spring.io/spring-framework/reference/core/beans/environment.html' },
    { title: 'Spring Boot reference: Externalized configuration', url: 'https://docs.spring.io/spring-boot/reference/features/external-config.html' },
    { title: 'Spring Framework reference: Null-safety', url: 'https://docs.spring.io/spring-framework/reference/core/null-safety.html' },
  ],
};
