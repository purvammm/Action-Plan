// Lesson 12.6 · Start-up time
export default {
  id: 'l12-6',
  num: '12.6',
  title: 'Start-up time: AOT cache, Spring AOT and native images',
  minutes: 60,
  label: 'Core',
  prereqs: ['l12-2', 'l3-2'],
  simple:
    'Before a Spring Boot service can answer its first request, the JVM loads thousands of classes and Spring works out and builds every bean, which takes seconds. You can do part of that work ahead of time: the JDK can cache the loaded classes from a training run, Spring can generate its bean set at build time, and GraalVM can compile the whole service into a native program that starts in milliseconds. Each step trades flexibility or build time for speed.',
  analogy: {
    text:
      'A Hyderabad wedding caterer has three ways to feed 500 guests on time. Cook everything on the day: the plain JVM. Do the prep the evening before, chopping and marinating according to last week\'s menu: the AOT cache built from a training run. Or bring meals cooked and sealed in a central kitchen: a native image, instant to serve, but the menu was fixed weeks ago, and any dish not on the list cannot be made at the venue.',
    limit:
      'The analogy breaks at warm-up: a JVM keeps getting faster as its JIT compiler learns the real traffic, while a native image\'s code is fixed at build time, so the sealed meals never improve however many guests arrive.',
  },
  how: `#### Where the seconds go

The recorded catalogue-service needed 2.2 seconds from \`java -jar\` to its first HTTP 200 on the readiness probe. That time goes into four kinds of work. The JVM starts and loads 8,807 classes, opening jars, parsing, verifying and linking each one. Spring scans for components, parses \`@Configuration\` classes and evaluates auto-configuration conditions (lesson 3.2) to decide the bean set. It creates the beans and their proxies. And Tomcat starts. Even then the service is slower than it will be later, because the JIT compiles hot methods only after observing them. Start-up time matters when Kubernetes scales out during a spike, when a rolling deploy replaces dozens of pods, and on platforms that scale to zero.

#### CDS and the AOT cache

*Class data sharing* (CDS) stores parsed class metadata in an archive that later JVMs map into memory. The JDK ships an archive for its own core classes; *AppCDS* extends it to yours: run once with \`-XX:ArchiveClassesAtExit=app.jsa\`, then start with \`-XX:SharedArchiveFile=app.jsa\`. Project Leyden builds on CDS. JEP 483 (JDK 24) added the *AOT cache*, which stores classes already loaded and linked, not only parsed. JEP 514 (JDK 25) made creating it one step, \`-XX:AOTCacheOutput=app.aot\`, which runs your application as a training run and then creates the cache in a second JVM; JEP 515 (JDK 25) adds the method profiles from the training run, so the JIT can compile hot methods sooner. Start with \`-XX:AOTCache=app.aot\`.

The *training run* should start the application the way production does. Boot supports it with \`-Dspring.context.exit=onRefresh\`: the context starts, refreshes and exits, so the run loads the classes of start-up without serving traffic. If start-up would connect to a database or a broker, configure the training run so that it does not need them. The recorded runs measured the median of five starts:

| Start | First 200 on readiness | Notes |
|---|---|---|
| uber jar | 2.22 s | nested jars through Boot's loader |
| extracted jar | 2.10 s | \`jarmode=tools extract\` |
| + CDS archive | 1.47 s | \`app.jsa\`, 38 MB |
| + AOT cache | 1.06 s | \`app.aot\`, 59 MB; 8,497 of 8,807 classes from the cache |
| + AOT cache and Spring AOT | 0.89 s | see below |
| GraalVM native image | 0.07 s | 79 MB RSS against 224 MB for the jar |

The cache is strict about its inputs, which is why Boot's documentation requires the extracted layout. The JDK release, the operating system and CPU architecture, and the class path must match the training run, and the class path may contain jar files only; classes inside an uber jar are loaded by Boot's own class loader, which the cache does not cover. The garbage collector may differ. When something does not match, the JVM warns and starts *without* the cache: the recorded start from the parent directory printed \`Required classpath entry does not exist: app.jar\` and exited with status 0, only slower. Add \`-XX:AOTMode=on\` (renamed \`required\` in JDK 27) to a smoke test in CI, so a cache that no longer matches fails the build instead of silently costing a second per start; the recorded strict run exited with status 1. Build the cache inside the image build, with the same JRE that will run it, or let Buildpacks do it with \`BP_JVM_AOTCACHE_ENABLED=true\`.

{{diagram:l12-6-paths}}

#### Spring AOT on the JVM

*Spring AOT* moves Spring's own start-up decisions to the build. With Maven's \`-Pnative\` profile from the starter parent, the \`process-aot\` goal starts the application context at build time, evaluates the conditions and writes Java source for the result: \`CatalogueApplication__BeanDefinitions\`, \`__BeanFactoryRegistrations\` and \`__ApplicationContextInitializer\` in the recorded build. At run time, \`-Dspring.aot.enabled=true\` registers those generated definitions instead of scanning and parsing, which is where the last JVM row saved another 0.17 s. The price is a fixed world: the class path is fixed at build time, \`@Profile\` and \`@ConditionalOnProperty\` are decided at build time, and a property that would add or remove beans has no effect at run time.

#### GraalVM Native Image

*Native Image* compiles the application, its libraries and the parts of the JDK it uses into one executable, ahead of time. It rests on a *closed-world assumption*: all code that can ever run is known at build time. A static analysis from \`main\` found 22,716 reachable types in the recorded build, and everything else is left out. Code reached only dynamically, through reflection, resources, JDK proxies or serialisation, must be declared as *reachability metadata*, which Spring AOT writes to \`META-INF/native-image/<group>/<artifact>/reachability-metadata.json\`. It comes from three sources: the GraalVM Reachability Metadata Repository for popular libraries (Native Build Tools' \`add-reachability-metadata\` goal), Spring AOT for everything Spring configures, and your own *runtime hints*: \`RuntimeHintsRegistrar\` classes imported with \`@ImportRuntimeHints\`, or \`@RegisterReflectionForBinding\` for types that Jackson binds. The tracing agent (\`-agentlib:native-image-agent\`) records what a JVM run actually used, as a starting point.

The recorded build took 2 minutes 17 seconds, peaked at 3.72 GiB of RAM, and produced a 72 MB binary that passed its readiness probe after 0.07 s with 79 MB RSS; the same jar on the JVM needed 2.22 s and 224 MB. The same build shows the cost of the closed world. \`PromoHints\` registered the \`IplFinal\` promotion for reflection but not \`Diwali\`, so on the JVM both promotions worked, while the native binary answered \`promo unavailable\` and logged \`ClassNotFoundException: in.rasoirush.catalogue.promo.Diwali\`. A missing hint is a run-time failure on exactly the code path that needed it, so native images need tests of their own (\`./mvnw -PnativeTest test\`).

#### Trade-offs

| | JVM | JVM + AOT cache + Spring AOT | Native image |
|---|---|---|---|
| Start-up (recorded) | 2.2 s | 0.9 s | 0.07 s |
| Memory at ready (recorded) | about 225 MB | about 215 MB | 79 MB |
| Peak throughput | JIT-optimised after warm-up | the same; profiles shorten warm-up | lower without profile-guided optimisation |
| Build | seconds | plus one training run | minutes and several GB of RAM |
| Compatibility | everything | everything, if the inputs match | dynamic features need metadata; no class-rewriting agents |
| Java version | any JDK | the JDK that built the cache | GraalVM's Java 25 baseline |

#### GraalVM's changed roadmap

In September 2025 Oracle detached GraalVM from the Java SE release train. Releases are no longer named "GraalVM for JDK N"; since 25.1 (June 2026) GraalVM ships monthly feature releases on a Java 25 baseline, the major version number naming the Java level (25.6.5.1 from November 2026 is used here), and Oracle has shifted more of the project's focus to its other languages. Spring Boot 4.2 supports GraalVM Community 25 with Native Build Tools 1.1.18 or later (the starter parent manages 1.1.21). For start-up on newer JDKs, OpenJDK's path is Project Leyden: after the AOT cache of JDK 24 and 25, JEP 516 (JDK 26) made cached objects work with every collector, and JEP 544, AOT code compilation, is targeted at JDK 28. So for long-running services the AOT cache is the default choice, and native images are for workloads where milliseconds and memory dominate: scale-to-zero functions, command-line tools and small sidecars.`,
  diagrams: [
    {
      id: 'l12-6-paths',
      type: 'flow',
      title: 'Two ahead-of-time paths from one jar',
      desc:
        'Top row, the JVM path: the jar built with the native profile is extracted with jarmode=tools into app.jar and lib, a training run with spring.context.exit=onRefresh writes the AOT cache app.aot, and production starts java with -XX:AOTCache=app.aot and spring.aot.enabled=true, ready in 0.9 seconds in the recorded run. Bottom row, the native path: process-aot generates bean definition source and reachability metadata including the runtime hints, native-image performs a closed-world analysis and compilation that took over two minutes and 3.7 GB of RAM, and the resulting 72 MB executable was ready in 0.07 seconds.',
      cols: 4,
      rows: 2,
      cellW: 160,
      nodes: [
        { id: 'jar', label: 'app.jar', sub: 'built with -Pnative', kind: 'box', at: [0, 0] },
        { id: 'ext', label: 'Extract', sub: 'app.jar + lib/', kind: 'box', at: [1, 0] },
        { id: 'train', label: 'Training run', sub: 'writes app.aot', kind: 'state', at: [2, 0] },
        { id: 'run', label: 'Production JVM', sub: 'AOT cache: 0.9 s', kind: 'service', at: [3, 0] },
        { id: 'aot', label: 'process-aot', sub: 'beans + metadata', kind: 'box', at: [0, 1] },
        { id: 'hints', label: 'RuntimeHints', sub: 'reflection, resources', kind: 'note', at: [1, 1] },
        { id: 'ni', label: 'native-image', sub: 'closed world', kind: 'state', at: [2, 1] },
        { id: 'bin', label: 'Executable', sub: 'ready in 0.07 s', kind: 'service', at: [3, 1] },
      ],
      edges: [
        { from: 'jar', to: 'ext', style: 'call' },
        { from: 'ext', to: 'train', style: 'call' },
        { from: 'train', to: 'run', style: 'call' },
        { from: 'aot', to: 'hints', style: 'call' },
        { from: 'hints', to: 'ni', style: 'call' },
        { from: 'ni', to: 'bin', style: 'call' },
      ],
    },
  ],
  example: {
    intro:
      'Two recorded runs of the same catalogue-service, which has a validated product endpoint and promotions loaded by name through reflection. The first measures the JVM paths on JDK 25: the uber jar, the extracted jar, a CDS archive, the AOT cache, and the AOT cache with Spring AOT, then shows what happens when the cache does not match. The second builds a GraalVM native image with GraalVM Community 25 in the build sandbox, compares it with the jar, and calls both promotions on both. Two illustrative tabs show the AOT cache in a Dockerfile and with Buildpacks.',
    tabs: [
      { label: 'JVM: CDS and the AOT cache', example: 'm12/l12-6/aot-cache' },
      { label: 'GraalVM native image', example: 'm12/l12-6/native-image' },
      {
        label: 'AOT cache in a Dockerfile',
        illustrative: true,
        code: {
          lang: 'dockerfile',
          code: `FROM eclipse-temurin:25-jre AS extract
WORKDIR /build
COPY target/app.jar app.jar
RUN java -Djarmode=tools -jar app.jar extract --layers --destination extracted

FROM eclipse-temurin:25-jre
RUN groupadd --system --gid 10001 rasoi && useradd --system --uid 10001 --gid rasoi rasoi
WORKDIR /app
COPY --from=extract /build/extracted/dependencies/ ./
COPY --from=extract /build/extracted/spring-boot-loader/ ./
COPY --from=extract /build/extracted/snapshot-dependencies/ ./
COPY --from=extract /build/extracted/application/ ./
# Training run inside the image: same JRE, same path, same class path as production
RUN java -XX:AOTCacheOutput=app.aot -Dspring.aot.enabled=true -Dspring.context.exit=onRefresh -jar app.jar
# Fail the image build if the cache would be ignored
RUN java -XX:AOTCache=app.aot -XX:AOTMode=on -Dspring.aot.enabled=true -Dspring.context.exit=onRefresh -jar app.jar
USER 10001:10001
ENTRYPOINT ["java", "-XX:AOTCache=app.aot", "-Dspring.aot.enabled=true", "-jar", "app.jar"]`,
        },
        why: 'Needs a Docker daemon; containers cannot run in the build sandbox. The jar must be built with -Pnative for spring.aot.enabled to find generated code.',
      },
      {
        label: 'Buildpacks with the AOT cache',
        illustrative: true,
        code: {
          lang: 'xml',
          code: `<!-- ./mvnw -Pnative spring-boot:build-image would build a native image instead -->
<plugin>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-maven-plugin</artifactId>
  <configuration>
    <image>
      <name>rasoirush/catalogue-service:1.6.0-aot</name>
      <env>
        <BP_JVM_VERSION>25</BP_JVM_VERSION>
        <BP_JVM_AOTCACHE_ENABLED>true</BP_JVM_AOTCACHE_ENABLED>   <!-- training run during the build -->
        <BP_SPRING_CLOUD_BINDINGS_DISABLED>true</BP_SPRING_CLOUD_BINDINGS_DISABLED>
      </env>
    </image>
  </configuration>
</plugin>`,
        },
        why: 'Buildpacks need a Docker daemon to run the builder, which this sandbox does not have.',
      },
    ],
    after:
      'In the JVM run, each row removes one kind of start-up work: extracting saves Boot\'s nested-jar lookups (0.12 s), CDS saves parsing (0.63 s more), the AOT cache also saves loading and linking (0.41 s more), and Spring AOT saves the bean-definition work (0.17 s more), 60% in total. The class-load line explains the AOT cache row: 8,497 of 8,807 classes came from the cache; the rest, such as classes that could not be linked ahead of time, loaded as usual. The two last commands are the trap: the same cache started from another directory was ignored with a warning and a zero exit status, and only `-XX:AOTMode=on` turned that into a failure. In the native run, compare the two `curl` pairs: the jar applied both promotions (2,700 and 2,500 paise), while the native binary had no `Diwali` class at all, because no hint mentioned it. The `jq` line shows the one hint that did make it into `reachability-metadata.json`.',
  },
  tryIt: [
    {
      id: 'l12-6-t1',
      type: 'design',
      prompt:
        'During the IPL final, order-service must scale from 6 to 30 pods within minutes of the innings break starting. It takes 9 s to pass readiness on the JVM, uses Hibernate, Kafka and a reflection-heavy PaySetu SDK, and runs for days once started. What do you do?',
      options: [
        { text: 'Build an AOT cache with Spring AOT in the image build, verify it with `-XX:AOTMode=on` in CI, and give the startup probe headroom', correct: true, why: 'Right. It keeps the JIT\'s peak throughput for a long-running service, needs no reflection metadata for the PaySetu SDK, and in the recorded run cut start-up by 60%; the CI check stops a mismatched cache from silently costing seconds.' },
        { text: 'Compile order-service to a native image', correct: false, why: 'Start-up would drop furthest, but every reflective path in the SDK, Hibernate and Kafka needs metadata or fails at run time, builds take minutes and gigabytes, and peak throughput is lower for a service that runs for days.' },
        { text: 'Lower `initialDelaySeconds` on the readiness probe', correct: false, why: 'Probing earlier does not make the JVM start faster; it only produces more failed probes.' },
        { text: 'Run 30 pods all the time', correct: false, why: 'It works, at five times the cost for 23 hours a day; faster starts plus earlier scaling are cheaper.' },
      ],
    },
    {
      id: 'l12-6-t2',
      type: 'fixbug',
      prompt:
        'In the native image, `GET /products/RR-SKU-0042/price?promo=Diwali` answers `promo unavailable`, while the JVM build returns 2,500 paise. Click the line that has to change.',
      code: `class PromoHints implements RuntimeHintsRegistrar {
    @Override
    public void registerHints(RuntimeHints hints, ClassLoader classLoader) {
        hints.reflection().registerType(IplFinal.class, MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS);
    }
}`,
      bugLines: [4],
      fix: 'Register every promotion that can be named at run time, for example `for (Class<?> promo : List.of(IplFinal.class, Diwali.class)) hints.reflection().registerType(promo, MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS);`. Better still, make each promotion a Spring bean and look it up in a `Map<String, PromoRule>`, which needs no reflection at all.',
      why: 'Under the closed-world assumption, a class reached only through `Class.forName` with a run-time name is not in the image unless metadata names it; the recorded native run logged `ClassNotFoundException: in.rasoirush.catalogue.promo.Diwali`.',
    },
    {
      id: 'l12-6-t3',
      type: 'command',
      prompt:
        'In the extracted `app/` directory, write the single JDK 25 command that does a Spring Boot training run and writes the AOT cache `app.aot` for `app.jar`.',
      accept: [
        '/^java\\s+(?=.*-XX:AOTCacheOutput=app\\.aot)(?=.*-Dspring\\.context\\.exit=onRefresh)(-\\S+\\s+)+-jar\\s+app\\.jar$/i',
      ],
      answer: '`java -XX:AOTCacheOutput=app.aot -Dspring.context.exit=onRefresh -jar app.jar`',
      why: 'JEP 514 made this one step: the JVM runs the training run, then creates the cache in a second JVM. `spring.context.exit=onRefresh` ends the run after the context refresh, so it loads start-up classes without serving traffic. Start production with `java -XX:AOTCache=app.aot -jar app.jar` from the same directory.',
    },
  ],
  mistakes: [
    {
      mistake: 'Training on the uber jar, or starting production from another directory or class path, and assuming the cache is used.',
      fix: 'Train and run the extracted layout with the same path and JDK, and check with `-XX:AOTMode=on` (JDK 27: `required`) in CI; by default a mismatch only warns, as the recorded run showed.',
    },
    {
      mistake: 'Creating the cache with the CI runner\'s JDK and running it on a different JRE in the image.',
      fix: 'The JDK release must match. Do the training run inside the image build, with the runtime JRE, as the Dockerfile tab does, or let Buildpacks do it.',
    },
    {
      mistake: 'A training run that connects to the production database, or fails because no database is reachable during the build.',
      fix: 'Give the training run its own configuration with no migrations and no eager connections, use `-Dspring.context.exit=onRefresh`, and never bake secrets into the image during it.',
    },
    {
      mistake: 'Expecting a native image to be faster at everything.',
      fix: 'It starts faster and uses less memory, but peak throughput is lower without profile-guided optimisation and builds cost minutes. Measure p99 and throughput after warm-up before choosing.',
    },
    {
      mistake: 'Reflection by name in a native image without hints, discovered in production.',
      fix: 'Declare `RuntimeHints` or `@RegisterReflectionForBinding`, prefer bean lookups over `Class.forName`, and run the test suite as a native image (`-PnativeTest`).',
    },
    {
      mistake: 'Using Spring AOT for a service whose beans depend on run-time properties such as `@ConditionalOnProperty` feature flags.',
      fix: 'Under AOT those conditions are decided at build time. Build one artefact per variant, move the switch into the code path, or leave that service on plain JVM start-up.',
    },
  ],
  production:
    'On IPL-final night, the Horizontal Pod Autoscaler asked for 24 more order-service pods at the start of the innings break; each needed about 9 seconds to pass readiness, plus image pulls on new nodes, and checkout p99 spiked while they started. Since then every Rasoi Rush service image is built with an AOT cache and Spring AOT from a training run inside the image build, and the image smoke test starts once with `-XX:AOTMode=on`, so a cache that no longer matches fails the pipeline instead of quietly giving the seconds back. The recorded catalogue-service went from 2.2 to 0.9 s; measure your own service, because the gain depends on how much of its start-up is class loading and bean definition. The training run gets its own profile with no Flyway migrations and no eager connections, and it must never see production secrets, because whatever it loads can end up in the cache file inside the image. The cache adds about 60 MB to the image and must be rebuilt for every JDK update, which the image build does anyway. One workload uses a native image: a small, stateless webhook receiver for PaySetu callbacks that scales to zero between payment bursts and starts in tens of milliseconds. Its native build takes minutes and several gigabytes on CI runners, so it runs on merge to main, with native tests, rather than on every commit. Remember the version policy: the AOT cache follows whatever JDK you run, Java 25 today and 29 later, while Native Image stays on GraalVM\'s Java 25 baseline for now.',
  deeper:
    'The AOT cache is the CDS archive format extended: classes pre-parsed and pre-linked (constant-pool entries resolved, lambda call sites linked), some heap objects such as interned strings and class mirrors, and since JDK 25 method profiles (JEP 515). Classes loaded by user-defined class loaders are not cached, which is the deeper reason for the extracted layout. The one-step `-XX:AOTCacheOutput` runs two JVMs, and the second uses a heap as large as the first, so the workflow needs twice the memory; on small CI runners use the two-step form, `-XX:AOTMode=record -XX:AOTConfiguration=app.aotconf` and then `-XX:AOTMode=create`. `JDK_AOT_VM_OPTIONS` passes options to the cache-creation step only. Spring AOT also works without native images, and the two combine as the recorded run did; with Gradle, the `org.springframework.boot.aot` plugin replaces the Maven profile. In a native image, parts of the JDK are initialised at build time and their objects stored in the image heap, which is one reason it starts so fast; a class that you force to initialise at build time and that reads the environment captures the build machine\'s values, a classic native-image bug. A third approach, checkpoint and restore (CRaC), snapshots a warmed-up process and restores it in milliseconds; Boot supports it on JDKs that ship it, at the price of handling open connections, secrets and randomness across the snapshot.',
  interview: {
    answer:
      'I measure first: time to the first successful readiness probe, as a median of several starts. On JDK 25 the cheapest big win is Project Leyden\'s AOT cache: run the extracted jar once with `-XX:AOTCacheOutput` and `spring.context.exit=onRefresh`, ship the cache in the image built with the same JRE, and start with `-XX:AOTCache`. In our run that took catalogue-service from 2.2 seconds to 1.1, and Spring AOT on the JVM brought it to 0.9. A GraalVM native image started in 70 milliseconds with a third of the memory, but builds take minutes, reflection needs hints, peak throughput is lower, and GraalVM now stays on a Java 25 baseline. So I use AOT caches for long-running services and native images for scale-to-zero workloads.',
    followUps: [
      {
        q: 'Why must the cache be built from the extracted jar?',
        a: 'The AOT cache covers only classes loaded from the class path by the JDK\'s built-in loaders, and the class path must match the training run exactly, with jar files only. Inside an uber jar, Boot\'s own class loader loads the nested jars, so they would not be cached.',
      },
      {
        q: 'What breaks first when you move a service to a native image?',
        a: 'Anything dynamic that the build could not see: reflection by name, resources, proxies, serialisation, and libraries without reachability metadata. They fail at run time, as the unregistered `Diwali` promotion did, so native tests are mandatory.',
      },
    ],
  },
  recall: {
    line: 'Start-up = class loading + Spring\'s bean work + server start; CDS stores parsed classes; the JDK 25 AOT cache (JEP 483, 514, 515) stores loaded, linked classes and profiles from a training run on the extracted jar; Spring AOT fixes the bean set at build time; native images start in milliseconds but need reachability metadata.',
    cards: [
      { front: 'Which flags create and then use a JDK 25 AOT cache?', back: '`-XX:AOTCacheOutput=app.aot` on a training run (one step since JEP 514), then `-XX:AOTCache=app.aot`. With Boot, train with `-Dspring.context.exit=onRefresh` on the extracted jar.' },
      { front: 'What happens when the AOT cache does not match the class path?', back: 'By default the JVM warns and starts without it (recorded: exit status 0, slower). `-XX:AOTMode=on`, renamed `required` in JDK 27, makes it fail instead.' },
      { front: 'What is GraalVM Native Image\'s closed-world assumption?', back: 'All code that can run is known at build time. Dynamic access (reflection, resources, proxies, serialisation) must be declared as reachability metadata, for example through Spring `RuntimeHints`.' },
      { front: 'What does `-Dspring.aot.enabled=true` do?', back: 'It uses the bean definitions that `process-aot` generated at build time instead of scanning and evaluating conditions at start-up. The bean set and profile decisions are then fixed at build time.' },
    ],
  },
  quick: [
    {
      id: 'l12-6-q1',
      type: 'single',
      prompt: 'Which JEP made creating an AOT cache a single step in JDK 25?',
      options: [
        { text: 'JEP 514, Ahead-of-Time Command-Line Ergonomics', correct: true, why: 'It added `-XX:AOTCacheOutput`, which runs the training run and creates the cache in one command.' },
        { text: 'JEP 483, Ahead-of-Time Class Loading & Linking', correct: false, why: 'That JEP (JDK 24) introduced the cache with a two-step record-and-create workflow.' },
        { text: 'JEP 515, Ahead-of-Time Method Profiling', correct: false, why: 'It adds method profiles to the cache; it does not change how you create it.' },
        { text: 'JEP 519, Compact Object Headers', correct: false, why: 'Unrelated: it shrinks object headers (lesson 12.3).' },
      ],
    },
    {
      id: 'l12-6-q2',
      type: 'multi',
      prompt: 'Which must match between the training run and production for the AOT cache to be used? Select all that apply.',
      options: [
        { text: 'The JDK release', correct: true, why: 'A cache from one JDK build is unusable on another.' },
        { text: 'The class path, with jar files only', correct: true, why: 'Production may append entries but must otherwise match; directories are not supported.' },
        { text: 'The operating system and CPU architecture', correct: true, why: 'An x64 Linux cache cannot be used on aarch64 or another OS.' },
        { text: 'The garbage collector', correct: false, why: 'JEP 483 allows a different collector in production.' },
      ],
    },
    {
      id: 'l12-6-q3',
      type: 'short',
      prompt: 'Which Spring interface do you implement to register reflection hints for a native image?',
      accept: ['RuntimeHintsRegistrar', 'org.springframework.aot.hint.RuntimeHintsRegistrar', '/^(org\\.springframework\\.aot\\.hint\\.)?runtimehintsregistrar$/i'],
      answer: '`RuntimeHintsRegistrar`, imported with `@ImportRuntimeHints` on a configuration class.',
      why: 'Spring AOT collects the hints at build time and writes them into `reachability-metadata.json`; the recorded `PromoHints` registered `IplFinal` this way.',
    },
  ],
  refs: [
    { title: 'Spring Boot reference: AOT cache', url: 'https://docs.spring.io/spring-boot/reference/packaging/aot-cache.html' },
    { title: 'JEP 514: Ahead-of-Time Command-Line Ergonomics', url: 'https://openjdk.org/jeps/514' },
    { title: 'Spring Boot reference: introducing GraalVM native images', url: 'https://docs.spring.io/spring-boot/reference/packaging/native-image/introducing-graalvm-native-images.html' },
  ],
};
