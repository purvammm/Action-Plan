// Lesson 3.3 · Externalised configuration
export default {
  id: 'l3-3',
  num: '3.3',
  title: 'Externalised configuration',
  minutes: 60,
  label: 'Core',
  prereqs: ['l2-3', 'l3-1'],
  simple:
    'A Boot service reads its settings from many places: files inside the jar, files next to it, environment variables, mounted secrets and command-line arguments. Boot stacks these sources in a fixed order, so one jar can run everywhere while each environment overrides only what differs. Bind the settings into typed, validated records, and the service refuses to start with a bad value instead of misbehaving for hours.',
  analogy: {
    text:
      'Think of the final reservation chart of an Indian Railways train. The season\'s timetable sets the defaults, the zonal office issues revisions, the station master pins a notice for today, and the guard can still make a handwritten change at departure; for each seat, the most recent and most specific instruction wins. Confidential items, such as the guard\'s wireless code, travel in sealed envelopes labelled with what they are for, not on the public notice board.',
    limit:
      'On a railway, people notice conflicting instructions, but Boot silently shadows the lower values, so you need the origin (the `env` endpoint or the `Origin` API) to know which source won.',
  },
  how: `#### One \`Environment\`, many sources

Lesson 2.3 showed that the \`Environment\` is an ordered list of property sources and the first one holding a key wins. Boot fills that list in a documented order. From the highest precedence down:

1. Test-only sources: \`@TestPropertySource\`, \`@DynamicPropertySource\` and the \`properties\` attribute of \`@SpringBootTest\` (and DevTools global settings during development).
2. Command-line arguments such as \`--rasoi.catalogue.page-size=10\`.
3. \`SPRING_APPLICATION_JSON\`, inline JSON in an environment variable or system property.
4. Servlet init parameters and JNDI attributes (rare outside application servers).
5. Java system properties (\`-D\`).
6. Operating-system environment variables.
7. \`random.*\` values, such as \`\${random.uuid}\`.
8. *Config data*: \`application.properties\` and \`application.yaml\` files and their imports, described next.
9. \`@PropertySource\` files on your configuration classes, added too late for \`logging.*\` and \`spring.main.*\`.
10. Defaults from \`SpringApplication.setDefaultProperties\`.

{{diagram:l3-3-precedence}}

#### Config data files and profiles

Boot searches the classpath root, the classpath \`/config\` package, the current directory, \`./config/\` and its immediate subdirectories \`./config/*/\`; a later location overrides an earlier one. Within config data, four groups apply in this order, each overriding the one before: files packaged in the jar, profile-specific files in the jar (\`application-prod.yaml\`), files outside the jar, and profile-specific files outside the jar. In the recorded run, \`./config/application.properties\` with 30 beat the jar's \`prod\` document with 50. That is by design: operations can override a packaged value without rebuilding. When \`.properties\` and \`.yaml\` sit in the same location, \`.properties\` wins, so stick to one format.

One file can hold several *documents*, separated by \`---\` in YAML or \`#---\` in properties files, and later documents override earlier ones. A document with \`spring.config.activate.on-profile: prod\` applies only when the profile expression matches (\`prod | staging\` works too); \`on-cloud-platform: kubernetes\` applies only on that platform. \`spring.profiles.active\`, \`include\` and \`group\` may appear only in documents that are not profile-specific. \`spring.config.location\` replaces the search locations, \`spring.config.additional-location\` adds to them, and both must be set as environment variables, system properties or arguments, because they are read before any file.

#### Imports and configuration trees

\`spring.config.import\` pulls more config data into the document that declares it, and the imported values take precedence over that document. \`optional:file:./dev.properties\` is skipped when the file is missing; without \`optional:\`, start-up fails with \`ConfigDataLocationNotFoundException\`. Two import types matter in containers. \`configtree:/etc/rasoi/secrets/\` turns a directory into properties: the path \`rasoi/paysetu/webhook-secret\` becomes the key \`rasoi.paysetu.webhook-secret\`, and the file's content becomes the value, which is exactly how Kubernetes mounts a Secret. \`env:RASOI_CONFIG\` imports a whole properties or YAML document stored in one environment variable. Prefer config trees for secrets: environment variables are inherited by child processes and show up in process listings, crash reports and deployment tool output. Boot reads the files once at start-up, so a rotated secret takes effect after a restart.

#### Relaxed binding and the canonical form

Every key has a *canonical form*: lower-case, dot-separated, kebab-case, such as \`rasoi.catalogue.page-size\`. In files, \`pageSize\` and \`page_size\` bind to it as well. For environment variables, replace dots with underscores, remove dashes and use upper case: \`RASOI_CATALOGUE_PAGESIZE\`, as the recorded run did; list indexes go between underscores, so \`RASOI_STORES_0=PNQ-BANER\` sets \`rasoi.stores[0]\`. (Boot also accepts the older \`RASOI_CATALOGUE_PAGE_SIZE\` form for simple keys, but write the canonical one.) Use canonical names in \`@ConfigurationProperties\` prefixes and in \`\${...}\` placeholders, so that relaxed binding works from every source.

#### Defaults, placeholders and validation

On a \`@ConfigurationProperties\` record, \`@DefaultValue\` supplies a value for a missing key, converted to the component's type: \`3s\` becomes a \`Duration\`, \`10MB\` a \`DataSize\`. **New in Boot 4.2**, placeholders inside \`@DefaultValue\` are resolved during binding, so \`@DefaultValue("\${rasoi.defaults.http-timeout:3s}")\` lets an environment change one shared default: the recorded run printed \`PT3S\`, then \`PT5S\` with \`--rasoi.defaults.http-timeout=5s\`, and \`PT2S\` once \`rasoi.paysetu.timeout\` was set explicitly. Add \`@Validated\` with Jakarta constraints, and a missing secret stops start-up with "Binding to target ... failed", naming the property and the reason, as the first recorded start shows.

#### Renamed keys and the properties migrator

Each Boot generation renames some keys, and an old key is silently ignored: the recorded Boot 3.5 file left \`spring.web.error.include-message\` at \`null\`. Add \`spring-boot-properties-migrator\` (runtime scope) while you upgrade. It compares your sources with the deprecation data in every \`META-INF/spring-configuration-metadata.json\`, logs renamed keys as a warning with file and line, maps them to their replacements for the current run, and logs keys that are no longer supported as an error. Boot 4.2 adds \`spring.properties.migrator.fail\` (\`never\`, \`on-error\`, \`on-warning\`), so CI can fail an upgrade branch. Remove the migrator once its report is empty.`,
  diagrams: [
    {
      id: 'l3-3-precedence',
      type: 'layers',
      title: 'Which source wins for rasoi.catalogue.page-size',
      desc:
        'A stack of property sources, highest precedence at the top, with the values from the recorded runs. Command-line argument: 10. SPRING_APPLICATION_JSON. Java system property: 45. Environment variable RASOI_CATALOGUE_PAGESIZE: 40. External profile-specific file such as config/application-prod.yaml. External file config/application.properties: 30. Packaged profile-specific values, here the prod document in application.yaml: 50. Packaged application.yaml default document: 20. Last, @PropertySource files and SpringApplication default properties.',
      layers: [
        { label: 'Command-line arguments', sub: '--rasoi.catalogue.page-size=10', kind: 'accent' },
        { label: 'SPRING_APPLICATION_JSON', sub: 'inline JSON', kind: 'muted' },
        { label: 'Java system properties', sub: '-Drasoi.catalogue.page-size=45', kind: 'box' },
        { label: 'OS environment variables', sub: 'RASOI_CATALOGUE_PAGESIZE=40', kind: 'box' },
        { label: 'External profile-specific files', sub: './config/application-prod.yaml', kind: 'muted' },
        { label: 'External files', sub: './config/application.properties: 30', kind: 'box' },
        { label: 'Packaged profile-specific values', sub: 'the prod document in application.yaml: 50', kind: 'box' },
        { label: 'Packaged application.yaml', sub: 'default document: 20', kind: 'box' },
        { label: '@PropertySource, default properties', sub: 'lowest', kind: 'muted' },
      ],
      caption: 'Each start added one layer; the highest layer that had the key won.',
    },
  ],
  example: {
    intro:
      'Three recorded runs and one illustrative manifest. The first starts one `catalogue-service` jar six times, adding a higher-precedence source each time, and prints the bound value together with Boot\'s record of where it came from, down to the line and column. The second gives `payment-service` its PaySetu webhook secret through a configuration tree and shows the Boot 4.2 `@DefaultValue` placeholder and validation at work. The third starts a Boot 3.5 properties file on Boot 4.2, first without and then with the properties migrator.',
    tabs: [
      { label: 'Who wins: six starts', example: 'm03/l3-3/precedence' },
      { label: 'Config tree, defaults, validation', example: 'm03/l3-3/config-tree' },
      { label: 'Old keys and the migrator', example: 'm03/l3-3/properties-migrator' },
      {
        label: 'Kubernetes: the same tree from a Secret',
        illustrative: true,
        why: 'Needs a Kubernetes cluster, which the build sandbox does not have; the folder layout matches the recorded config-tree run.',
        code: {
          lang: 'yaml',
          title: 'payment-service.yaml (excerpt)',
          code: `apiVersion: v1
kind: Secret
metadata:
  name: payment-service-paysetu
type: Opaque
stringData:
  webhook-secret: "whsec_PNQ_7f3a9c21"   # in real clusters, synced from a vault, never committed
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: payment-service
spec:
  template:
    spec:
      containers:
        - name: payment-service
          image: rasoirush/payment-service:1.4.0
          volumeMounts:
            - name: paysetu
              mountPath: /etc/rasoi/secrets/rasoi/paysetu   # matches spring.config.import=configtree:/etc/rasoi/secrets/
              readOnly: true
      volumes:
        - name: paysetu
          secret:
            secretName: payment-service-paysetu`,
        },
      },
    ],
    after:
      'In the precedence run, each start added one source and the printed origin moved with it: `application.yaml` line 8, the `prod` document at line 22, the external file, then `System Environment Property "RASOI_CATALOGUE_PAGESIZE"`, `systemProperties` and `commandLineArgs`. Notice the third start: the external `config/application.properties` (30) beat the packaged `prod` document (50). In the config-tree run, the first start failed before any bean used the missing secret, and the report names `rasoi.paysetu.webhookSecret`; once the file existed, its origin was the file itself, and the timeout followed the placeholder default until an explicit value replaced it. In the migrator run, Boot 4.2 ignored the two renamed keys without a word; the migrator listed them with line numbers, mapped them for that run, flagged `spring.mvc.pathmatch.matching-strategy` as no longer supported, and `spring.properties.migrator.fail=on-error` turned that into a failed start.',
  },
  tryIt: [
    {
      id: 'l3-3-t1',
      type: 'predict',
      prompt:
        'The jar\'s `application.yaml` sets `rasoi.catalogue.page-size: 20` and, in a `prod` document, `50`. The pod mounts `./config/application-prod.properties` containing `rasoi.catalogue.page-size=35` and starts with `--spring.profiles.active=prod`. No environment variable or system property sets the key. Which value is bound?',
      options: [
        { text: '35', correct: true, why: 'Right. External profile-specific files are the highest group of config data. The recorded run showed the same rule one layer down: an external non-profile file (30) already beat the packaged `prod` document (50).' },
        { text: '50', correct: false, why: 'Packaged values, profile-specific or not, lose to files outside the jar.' },
        { text: '20', correct: false, why: 'The default document is the lowest of the three; both the `prod` document and the external file override it.' },
        { text: 'Start-up fails because the key is defined three times', correct: false, why: 'Several definitions are normal; precedence picks one and never fails.' },
      ],
    },
    {
      id: 'l3-3-t2',
      type: 'fill',
      prompt: 'Write the environment variables that set `rasoi.catalogue.page-size` to 40 and the first entry of the list `rasoi.stores` to `PNQ-BANER`.',
      code: `___=40
___=PNQ-BANER`,
      blanks: [['RASOI_CATALOGUE_PAGESIZE', 'RASOI_CATALOGUE_PAGE_SIZE'], ['RASOI_STORES_0']],
      why: 'Dots become underscores, dashes are removed and everything is upper case, which gives the canonical `RASOI_CATALOGUE_PAGESIZE` (Boot also accepts the older `PAGE_SIZE` form for simple keys). A list index sits between underscores, so `rasoi.stores[0]` becomes `RASOI_STORES_0`.',
    },
    {
      id: 'l3-3-t3',
      type: 'fixbug',
      prompt:
        'The jar\'s `application-prod.yaml` sets `rasoi.catalogue.page-size: 50`, yet product pages in production hold 20 items. Here is the container spec. Click the line responsible.',
      code: `containers:
  - name: catalogue-service
    image: rasoirush/catalogue-service:1.4.0
    args: ["--spring.profiles.active=prod"]
    env:
      - name: SPRING_DATASOURCE_URL
        value: jdbc:postgresql://catalogue-db:5432/catalogue
      - name: RASOI_CATALOGUE_PAGESIZE
        value: "20"`,
      bugLines: [8],
      fix: 'Remove the leftover `RASOI_CATALOGUE_PAGESIZE` variable, or set it deliberately. Then confirm with `curl localhost:8081/actuator/env/rasoi.catalogue.page-size`, which lists the value per property source and shows which one won.',
      why: 'Environment variables rank above every config file, packaged or external, so a variable left over from a load test silently overrides the profile file. The recorded run showed the same jump: 40 from `System Environment Property "RASOI_CATALOGUE_PAGESIZE"` over every file.',
    },
  ],
  mistakes: [
    {
      mistake: 'Baking environment-specific values (URLs, pool sizes, fees) into profile files inside the image.',
      fix: 'Keep the jar\'s files for safe defaults and let the platform supply the differences: ConfigMaps or environment variables for values, config trees for secrets. One image then moves unchanged from test to production.',
    },
    {
      mistake: 'Putting secrets in `application.yaml`, in `SPRING_APPLICATION_JSON` or in plain environment variables that tooling prints.',
      fix: 'Mount them as a configuration tree from a Kubernetes Secret or a vault agent, mark them `@NotBlank` so a missing one fails start-up, and never log the bound object (override `toString`, as the recorded record does).',
    },
    {
      mistake: 'Using non-canonical names such as `@ConfigurationProperties("rasoi.payseTu")` or `${rasoi.catalogue.pageSize}`.',
      fix: 'Write kebab-case in prefixes and placeholders (`rasoi.paysetu`, `${rasoi.catalogue.page-size}`); only then do the relaxed forms from files and environment variables all match.',
    },
    {
      mistake: 'Keeping both `application.properties` and `application.yaml` in the same location.',
      fix: 'The `.properties` file wins silently for every key it shares with the YAML file. Pick one format for the whole service.',
    },
    {
      mistake: 'Upgrading Boot without checking for renamed keys.',
      fix: 'Old keys are ignored without a warning, as the recorded `null` shows. Add the properties migrator for the upgrade, run CI with `spring.properties.migrator.fail=on-error`, rename the keys it lists, then remove it.',
    },
    {
      mistake: 'Marking a required import `optional:` and assuming the values will be there.',
      fix: '`optional:` only stops the missing location from failing start-up. Validate the bound properties so a missing secret fails with a clear message, as the first recorded start does.',
    },
  ],
  production:
    'In production the pattern is one immutable image plus configuration from the platform. Non-secret values come from a ConfigMap, mounted as files and imported, or passed as environment variables; secrets come from a Secret or a vault agent, mounted as a configuration tree; a few emergency switches stay as environment variables because they are quick to change. The precedence order is what makes this safe: operations can override one key without rebuilding, and nothing in the jar needs to know about the cluster. When a value looks wrong, ask the running service rather than guessing: `GET /actuator/env/rasoi.catalogue.page-size` lists the value per source and marks the winner, and `/actuator/configprops` shows what was bound into each `@ConfigurationProperties` bean. Both mask values by default (lesson 3.5). Validation pays for itself at rollout time: a pod with a bad or missing value fails at start-up, never becomes ready, and Kubernetes keeps the old pods serving. Plan secret rotation around restarts, because Boot reads configuration trees once. Tax rates and delivery fees for Rasoi Rush stores are configuration too, kept illustrative and validated, never hard-coded.',
  deeper:
    'Config data is loaded by `ConfigDataEnvironmentPostProcessor` before the context exists, so beans cannot contribute to it. It works in passes: it processes the initial locations and their imports, then works out the active profiles, then processes profile-specific locations and documents, which is why a profile-specific document cannot change `spring.profiles.active`. Location types are pluggable through `ConfigDataLocationResolver` and `ConfigDataLoader` (the `configtree:` and `env:` prefixes are two of the built-in implementations), and Spring Cloud uses the same SPI for Vault and Consul. Values loaded from files are `OriginTrackedValue`s, which is how the recorded run printed `application.yaml ... - 8:16`; the binder hands that origin to failure analyzers and to the `env` endpoint. `spring.config.on-not-found=ignore` turns every missing location into a warning, which is rarely what you want outside tests. Import paths without a prefix or leading slash are relative to the importing file. A properties file is read as ISO-8859-1 unless the import says `[encoding=utf-8]`, which matters for a rupee sign in a message. Binding of `@ConfigurationProperties` goes through Boot\'s `Binder`, whose bind handlers apply validation, report unknown fields and resolve `@DefaultValue`.',
  interview: {
    answer:
      'Boot builds one `Environment` from many property sources, and the first source that holds a key wins. From the top: command-line arguments, `SPRING_APPLICATION_JSON`, system properties, environment variables, then the config files, where files outside the jar beat packaged ones and profile-specific files beat generic ones, then `@PropertySource` and defaults. So we ship one image and the platform overrides only what differs. For secrets, I mount a Kubernetes Secret as a configuration tree with `spring.config.import=configtree:`, so each file becomes a property. I bind groups of settings into validated `@ConfigurationProperties` records, so a bad value stops the rollout at start-up. During upgrades, I add the properties migrator, which reports and remaps renamed keys.',
    followUps: [
      {
        q: 'How do you find out where a property\'s value came from in a running service?',
        a: 'Call `/actuator/env/<key>`: it lists the value in each property source, in precedence order, with origins, and masks values by default. Programmatically, `ConfigurationPropertySources` and `ConfigurationProperty.getOrigin()` give the same answer, which is how the recorded run printed file, line and column.',
      },
      {
        q: 'What does `optional:` change in `spring.config.import`?',
        a: 'Without it, a missing location fails start-up with `ConfigDataLocationNotFoundException`. With it, the import is skipped. Use it for local overrides, but for required secrets add validation so the failure names the missing property, as the recorded binding failure did.',
      },
    ],
  },
  recall: {
    line: 'args > JSON > -D > env > config files (external beats packaged, profile beats generic) > @PropertySource; configtree: for secrets; canonical kebab-case; @DefaultValue placeholders (4.2); migrator for renamed keys.',
    cards: [
      { front: 'Rank these for one key: a `-D` system property, an environment variable and `./config/application.properties`.', back: 'System property, then environment variable, then the external file. The recorded starts printed 45, 40 and 30 in that order of precedence.' },
      { front: 'Does an external `config/application.properties` override a `prod` document inside the jar\'s `application.yaml`?', back: 'Yes. Every file outside the jar beats every file inside it; the recorded run bound 30 from the external file, not 50 from the packaged `prod` document.' },
      { front: 'What does `spring.config.import=optional:configtree:/etc/rasoi/secrets/` do with the file `rasoi/paysetu/webhook-secret`?', back: 'It adds the property `rasoi.paysetu.webhook-secret`, whose value is the file\'s content, read once at start-up.' },
      { front: 'What did Boot 4.2 add to `@DefaultValue`?', back: 'Placeholder resolution: `@DefaultValue("${rasoi.defaults.http-timeout:3s}")` is resolved during binding, so environments can change a shared default.' },
    ],
  },
  quick: [
    {
      id: 'l3-3-q1',
      type: 'single',
      prompt: 'Why should `spring.config.location` not be set inside `application.properties`?',
      options: [
        { text: 'It is read before any config file is loaded, so it must come from an environment variable, a system property or an argument.', correct: true, why: '`spring.config.name`, `location` and `additional-location` decide which files to load, so they cannot live in those files.' },
        { text: 'It is deprecated in Boot 4.', correct: false, why: 'It is still supported; only where you set it matters.' },
        { text: 'It only works for YAML files.', correct: false, why: 'It accepts properties and YAML files and directories.' },
        { text: 'It disables profile-specific files.', correct: false, why: 'Profile-specific variants of the given locations are still considered.' },
      ],
    },
    {
      id: 'l3-3-q2',
      type: 'multi',
      prompt: 'Which statements about `spring-boot-properties-migrator` are true? Select all that apply.',
      options: [
        { text: 'It logs renamed keys with their file and line number and maps them to the new names for the current run.', correct: true, why: 'The recorded report listed lines 8 and 9 and printed the new keys\' values.' },
        { text: 'It reports keys with no replacement as no longer supported.', correct: true, why: 'The recorded run flagged `spring.mvc.pathmatch.matching-strategy` with the reason "Path matching is no longer configurable".' },
        { text: 'With `spring.properties.migrator.fail=on-error` (new in 4.2), unsupported keys fail start-up.', correct: true, why: 'The recorded third start ended with "Found configuration keys that need to be migrated".' },
        { text: 'It rewrites `application.properties` with the new keys.', correct: false, why: 'It changes nothing on disk; you rename the keys yourself.' },
        { text: 'It should stay in production builds as a safety net.', correct: false, why: 'Remove it when the report is empty; it costs start-up time and hides problems you should fix.' },
      ],
    },
    {
      id: 'l3-3-q3',
      type: 'short',
      prompt: 'Write the canonical environment variable name for the property `rasoi.paysetu.base-url`.',
      accept: ['RASOI_PAYSETU_BASEURL', 'RASOI_PAYSETU_BASE_URL', '/^rasoi_paysetu_base_?url$/i'],
      answer: '`RASOI_PAYSETU_BASEURL` (Boot also accepts the older `RASOI_PAYSETU_BASE_URL`).',
      why: 'Replace dots with underscores, remove dashes and use upper case; that is the form the reference documentation prescribes.',
    },
  ],
  refs: [
    { title: 'Spring Boot reference: Externalized configuration', url: 'https://docs.spring.io/spring-boot/reference/features/external-config.html' },
    { title: 'Spring Boot reference: Profiles', url: 'https://docs.spring.io/spring-boot/reference/features/profiles.html' },
    { title: 'Spring Boot 4.2 release notes (@DefaultValue placeholders, migrator fail property)', url: 'https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.2-Release-Notes' },
  ],
};
