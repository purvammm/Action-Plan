// Lesson 1.8 · Maven in depth
export default {
  id: 'l1-8',
  num: '1.8',
  title: 'Maven in depth',
  minutes: 60,
  label: 'Core',
  prereqs: ['l1-1'],
  simple:
    'Maven builds a Java project by walking through a fixed list of steps called phases, and plugins do the real work at each step. Your `pom.xml` names the libraries you need, and Maven fetches them together with the libraries they need in turn. When two paths ask for different versions of one library, Maven keeps the one declared closest to your project, which is not always the newest.',
  analogy: {
    text:
      'A Maven build is the packing line at the Rasoi Rush dark store in Baner: check the slip, pick, pack, seal, label, dispatch. Asking for "dispatch" means every earlier station runs first, in order, and each station is staffed by a specialist with one job, the way a plugin goal is bound to a phase. The `pom.xml` is the order slip. You list what you want; the store adds what those items need, such as the batteries for a torch. When two slips disagree about which pack size to send, the packer follows the slip pinned closest to the customer, even if it is the older one.',
    limit:
      'A real packer would phone the customer about the clash; Maven applies its rule silently, and only an enforcer rule makes it stop the line.',
  },
  how: `#### The lifecycle: phases run in order, plugins do the work

Maven has three built-in lifecycles: \`clean\`, \`default\` (the build) and \`site\`. The default lifecycle is an ordered list of 23 phases, from \`validate\` to \`deploy\`; the first recorded run prints all of them. A phase does nothing by itself. The work is done by plugin *goals* bound to phases. The \`jar\` packaging binds eight goals by default, and in the recorded run on Maven 3.10.3 they are \`resources:resources\`, \`compiler:compile\` (3.16.0), \`resources:testResources\`, \`compiler:testCompile\`, \`surefire:test\` (3.6.1), \`jar:jar\` (3.5.1), \`install:install\` and \`deploy:deploy\`. Plugins you declare in the POM add their own executions, such as Failsafe's \`integration-test\` and \`verify\` goals or the enforcer's \`enforce\` goal, which binds to \`validate\`. Note that \`help:describe\` lists only the packaging's default bindings; the build log is the full record.

Asking for a phase runs every earlier phase first, so \`./mvnw verify\` validates, compiles, tests, packages, runs integration tests and checks their results. Asking for a goal directly, as in \`./mvnw dependency:tree\`, runs only that goal. In a multi-module build the *reactor* sorts the modules by their dependencies on each other and runs the requested phases module by module; \`-pl app -am\` builds \`app\` plus the modules it needs.

{{diagram:l1-8-lifecycle}}

#### Scopes decide which classpath a dependency joins

A dependency is identified by its coordinates (\`groupId:artifactId:version\`, plus a type and an optional classifier) and lives in \`~/.m2/repository\` once downloaded. Its *scope* decides where it is visible:

| Scope | Compile and test | Runtime (shipped) | Passed to consumers |
|---|---|---|---|
| \`compile\` (default) | yes | yes | yes |
| \`provided\` | yes | no | no |
| \`runtime\` | test only | yes | yes, as \`runtime\` |
| \`test\` | test only | no | no |

The sixth scope, \`import\`, is allowed only on a \`pom\` dependency inside \`<dependencyManagement>\`, and the fifth, \`system\`, points at a jar on one machine's disk: avoid it. \`./mvnw dependency:tree\` prints the resolved graph; with \`-Dverbose\` it also prints what it dropped and why.

#### Mediation: nearest wins

Maven puts exactly one version of each artefact on a classpath. When several paths ask for different versions, *dependency mediation* keeps the nearest definition, the one fewest hops from your project; at equal depth the first declaration wins. In the recorded run, \`app\` still carried an old direct pin to commons-lang3 3.12.0 (depth 1), while \`pricing-lib\` asked for 3.18.0 (depth 2). Maven chose 3.12.0 and reported the other as \`omitted for conflict with 3.12.0\`. Nothing failed, yet the library now runs against an older version than the one it was built and tested with, and lesson 1.9 shows that 3.12.0 carries a published vulnerability.

{{diagram:l1-8-nearest}}

Three tools beat mediation. \`<dependencyManagement>\` fixes the version of an artefact wherever it appears, including transitively, and supplies the version when a dependency leaves it out: the BOM run shows \`3.21.0:compile (version managed from 3.18.0)\`. An explicit \`<version>\` in a module's own \`<dependencies>\` beats managed versions for that module, which is why \`pricing-lib\` itself kept 3.18.0, and why a stale pin defeats even a good BOM. And \`<exclusions>\` cut one transitive path.

#### Parent POM or BOM

A *parent POM* is inherited: properties, \`<dependencyManagement>\`, \`<pluginManagement>\` and plugin executions all flow into the child, and a project has exactly one parent. A *BOM* (bill of materials) is a POM whose managed versions you import with \`<type>pom</type>\` and \`<scope>import</scope>\`. You get versions only, you may import several, and when two imports manage the same artefact the first one declared wins.

| | \`spring-boot-starter-parent\` 4.2.1 | \`spring-boot-dependencies\` 4.2.1 imported |
|---|---|---|
| Managed versions | yes | yes |
| Plugin versions and defaults (\`-parameters\`, Failsafe goals, resource filtering, CycloneDX) | yes | no, configure them yourself |
| Override one version | set its property, for example \`<commons-lang3.version>\` | add your own \`<dependencyManagement>\` entry |
| Choose it when | the service can inherit from Boot | the company already has its own parent |

The parent's \`java.version\` defaults to 17, so Boot services on Java 25 set \`<java.version>25</java.version>\`.

#### Surefire and Failsafe

Surefire runs unit tests in the \`test\` phase: by default the classes matching \`**/Test*.java\`, \`**/*Test.java\`, \`**/*Tests.java\` and \`**/*TestCase.java\`. Failsafe runs integration tests (\`**/IT*.java\`, \`**/*IT.java\`, \`**/*ITCase.java\`) in \`integration-test\` and only records failures, so that \`post-integration-test\` can still stop servers or containers. Its \`verify\` goal then fails the build. That is why CI runs \`./mvnw verify\`: \`./mvnw integration-test\` stops before the check and passes with failing tests. Without Boot's parent, Failsafe does nothing until you bind both goals, as the example POM does. \`-DskipITs\` skips Failsafe only; \`-DskipTests\` skips both.

#### The wrapper, the enforcer and Maven 4

\`./mvnw\` reads \`.mvn/wrapper/maven-wrapper.properties\`, downloads the pinned distribution once into \`~/.m2/wrapper/dists/apache-maven-3.10.3/<hash>\` and runs it. Every laptop and CI runner therefore uses Maven 3.10.3, even when, as in the recording, the machine's own \`mvn\` is 3.9.16. Commit \`mvnw\`, \`mvnw.cmd\` and the properties file, add \`distributionSha256Sum\` so that a tampered download fails, and upgrade with \`./mvnw wrapper:wrapper -Dmaven=<version>\`.

The enforcer plugin (3.6.3, managed by Boot) turns conventions into build failures at \`validate\`: \`requireJavaVersion\`, \`requireMavenVersion\`, \`dependencyConvergence\` (every path must agree on one version) and \`bannedDependencies\`. The recorded run failed on a commons-text clash (1.13.0 against 1.13.1) and on \`commons-logging\` arriving through commons-configuration2.

Maven 4 is at 4.0.0-rc-7: a release candidate, not GA. It needs Java 17 to run, publishes a *consumer POM* for the projects that depend on yours separately from the build POM, adds model version 4.1.0 with \`<subprojects>\` and a \`bom\` packaging, and still builds today's 4.0.0-model POMs. Stay on 3.10.x for work and try 4 on a branch.`,
  diagrams: [
    {
      id: 'l1-8-lifecycle',
      type: 'layers',
      title: 'The default lifecycle for jar packaging (recorded bindings, simplified)',
      desc:
        'Eight of the 23 phases of the default lifecycle, top to bottom; the phases in between, such as process-resources and test-compile, are left out. validate runs the enforcer when you bind it. compile runs the compiler plugin 3.16.0 after the resources plugin. test runs Surefire 3.6.1 on classes named like OrderIdTest, after the test sources are compiled. package runs the jar plugin 3.5.1. integration-test runs Failsafe on classes named like OrderFlowIT without failing the build. verify runs the Failsafe verify goal, which fails the build if an integration test failed. install copies the jar into the local repository under ~/.m2, and deploy uploads it to a remote repository. Asking for any phase runs every phase above it.',
      layers: [
        { label: 'validate', sub: 'enforcer:enforce, when you bind it', kind: 'muted' },
        { label: 'compile', sub: 'resources:resources, then compiler:compile (3.16.0)', kind: 'box' },
        { label: 'test', sub: 'compiler:testCompile, then surefire:test (3.6.1) on *Test classes', kind: 'box' },
        { label: 'package', sub: 'jar:jar (3.5.1) writes target/*.jar', kind: 'box' },
        { label: 'integration-test', sub: 'failsafe:integration-test runs *IT classes, records failures', kind: 'accent' },
        { label: 'verify', sub: 'failsafe:verify fails the build if an IT failed', kind: 'accent' },
        { label: 'install', sub: 'install:install copies the jar into ~/.m2/repository', kind: 'muted' },
        { label: 'deploy', sub: 'deploy:deploy uploads to a remote repository', kind: 'muted' },
      ],
      caption: 'Asking for a phase runs every phase above it. Simplified: 8 of the 23 phases are shown.',
    },
    {
      id: 'l1-8-nearest',
      type: 'flow',
      title: 'Nearest wins: how app ended up with commons-lang3 3.12.0',
      desc:
        'The app module depends on pricing-lib, which asks for commons-lang3 3.18.0, two hops from app. The app module also declares commons-lang3 3.12.0 directly, one hop from app. Maven keeps the nearer definition, 3.12.0, and omits 3.18.0 for conflict. A managed version from dependencyManagement or an imported BOM beats nearest wins for transitive dependencies, but an explicit version declared in app itself would still win for app.',
      cols: 3,
      rows: 3,
      cellW: 180,
      nodes: [
        { id: 'app', label: 'app', sub: 'your module', kind: 'service', at: [1, 0] },
        { id: 'lib', label: 'pricing-lib', sub: 'depth 1', kind: 'box', at: [0, 1] },
        { id: 'l312', label: 'commons-lang3', sub: '3.12.0 at depth 1: selected', kind: 'state', at: [2, 1] },
        { id: 'l318', label: 'commons-lang3', sub: '3.18.0 at depth 2: omitted for conflict', kind: 'box', at: [0, 2] },
        { id: 'dm', label: 'Managed version', sub: 'set by a BOM', kind: 'note', at: [2, 2] },
      ],
      edges: [
        { from: 'app', to: 'lib', label: 'depends on', style: 'call', fromSide: 'bottom', toSide: 'top' },
        { from: 'app', to: 'l312', label: 'old direct pin', style: 'call', fromSide: 'bottom', toSide: 'top' },
        { from: 'lib', to: 'l318', label: 'asks for', style: 'call' },
        { from: 'dm', to: 'l318', label: 'beats nearest wins', style: 'line' },
      ],
    },
  ],
  example: {
    intro:
      'Five real Maven 3.10.3 runs on JDK 25, filtered to the lines that matter. The wrapper pins Maven and the lifecycle lists its bindings; a stale pin loses to nothing; a BOM manages a transitive version; Surefire and Failsafe split fast and slow tests; and the enforcer turns two dependency problems into a failed build.',
    tabs: [
      { label: 'Wrapper and lifecycle', example: 'm01/l1-8/wrapper-lifecycle' },
      { label: 'Nearest wins', example: 'm01/l1-8/nearest-wins' },
      { label: 'Managed by a BOM', example: 'm01/l1-8/bom-import' },
      { label: 'Surefire and Failsafe', example: 'm01/l1-8/surefire-failsafe' },
      { label: 'Enforcer rules', example: 'm01/l1-8/enforcer' },
    ],
    after:
      'Compare the second and third runs. With the stale pin, `app` kept 3.12.0 and the 3.18.0 that `pricing-lib` asked for was `omitted for conflict`. Without the pin and with Boot\'s BOM imported, `app` got 3.21.0 through `pricing-lib` (`version managed from 3.18.0`), while `pricing-lib`\'s own build kept its explicit 3.18.0. In the Surefire and Failsafe run, the unit tests ran in `test`, the slow `OrderFlowIT` ran in `integration-test`, and its result was checked only by `failsafe:verify`. The enforcer run failed in `validate`, the first phase, so in a full `verify` build nothing would have been compiled.',
  },
  tryIt: [
    {
      id: 'l1-8-t1',
      type: 'predict',
      prompt:
        '`app` declares two libraries, in this order, and has no `<dependencyManagement>`. `pricing-lib` depends on commons-text 1.13.0 and `promo-lib` depends on commons-text 1.13.1. Which commons-text version ends up on `app`\'s classpath?',
      code: `<dependencies>
  <dependency><groupId>in.rasoirush</groupId><artifactId>pricing-lib</artifactId><version>0.1.0</version></dependency>
  <dependency><groupId>in.rasoirush</groupId><artifactId>promo-lib</artifactId><version>0.1.0</version></dependency>
</dependencies>`,
      options: [
        { text: '1.13.1, because Maven picks the highest version', correct: false, why: 'Highest-wins is Gradle\'s rule (lesson 1.9). Maven mediates by distance, then by declaration order.' },
        { text: '1.13.0, because both are at depth 2 and `pricing-lib` is declared first', correct: true, why: 'Right. At equal depth the first declaration wins. `dependency:tree -Dverbose` would show 1.13.1 as omitted for conflict.' },
        { text: 'Both versions, one from each library', correct: false, why: 'Maven keeps exactly one version of an artefact on a classpath.' },
        { text: 'The build fails with a convergence error', correct: false, why: 'Only if you add the enforcer\'s `dependencyConvergence` rule, as the enforcer run does.' },
      ],
    },
    {
      id: 'l1-8-t2',
      type: 'fixbug',
      prompt:
        'This POM has no parent. CI runs `./mvnw verify` and stays green even when `OrderFlowIT` fails, although the log shows the integration test running. Click the faulty line.',
      code: `<plugin>
  <groupId>org.apache.maven.plugins</groupId>
  <artifactId>maven-failsafe-plugin</artifactId>
  <version>3.6.1</version>
  <executions><execution><goals><goal>integration-test</goal></goals></execution></executions>
</plugin>`,
      bugLines: [5],
      fix: 'Bind both goals: `<goals><goal>integration-test</goal><goal>verify</goal></goals>`. Boot\'s parent does this for you in `<pluginManagement>`.',
      why: 'Failsafe\'s `integration-test` goal records failures without failing, so teardown can run in `post-integration-test`. Only its `verify` goal reads the results and fails the build; without it, a red test leaves the build green.',
    },
    {
      id: 'l1-8-t3',
      type: 'fill',
      prompt: 'Complete the entry that imports Spring Boot\'s managed versions without using Boot as the parent.',
      code: `<dependencyManagement>
  <dependencies>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-dependencies</artifactId>
      <version>4.2.1</version>
      <type>___</type>
      <scope>___</scope>
    </dependency>
  </dependencies>
</dependencyManagement>`,
      blanks: [['pom'], ['import']],
      why: 'A BOM is a POM, so the type is `pom`, and the `import` scope copies its `<dependencyManagement>` into yours. You get versions only, not Boot\'s plugin configuration.',
    },
  ],
  mistakes: [
    {
      mistake: 'Leaving an old `<version>` on a direct dependency "to be safe", which silently downgrades what other libraries asked for.',
      fix: 'Delete pins you do not need, manage versions in one `<dependencyManagement>` or a BOM, and read `./mvnw dependency:tree -Dverbose` for `omitted for conflict` lines after every upgrade.',
    },
    {
      mistake: 'Naming integration tests `*Test`, or running `./mvnw integration-test` in CI.',
      fix: 'Name them `*IT`, bind Failsafe\'s `integration-test` and `verify` goals, and run `./mvnw verify`. `*Test` classes run in Surefire\'s fast `test` phase with no teardown phase after them.',
    },
    {
      mistake: 'Typing `mvn` instead of `./mvnw`, so the laptop, the IDE and CI each build with a different Maven.',
      fix: 'Always use the wrapper, commit `mvnw`, `mvnw.cmd` and `.mvn/wrapper/maven-wrapper.properties`, and add a `requireMavenVersion` enforcer rule.',
    },
    {
      mistake: 'Running `mvn clean install` by habit.',
      fix: '`./mvnw verify` builds and tests the whole reactor. `install` only copies artefacts into `~/.m2`, where stale snapshots later confuse other builds; use `-pl <module> -am` to build part of a reactor.',
    },
    {
      mistake: 'Overriding a Boot-managed version with an explicit `<version>` on one dependency.',
      fix: 'With Boot as the parent, set the version property (`<commons-lang3.version>3.22.0</commons-lang3.version>`) so every use agrees; with an imported BOM, add your own `<dependencyManagement>` entry.',
    },
    {
      mistake: 'Speeding up builds with `-Dmaven.test.skip=true`.',
      fix: 'That flag also skips compiling the tests, so broken test code goes unnoticed. Fix or quarantine slow tests, and use `-DskipITs` only for quick local loops.',
    },
  ],
  production:
    'In CI, product teams run one command, `./mvnw -B -ntp verify` (batch mode, no download progress), and cache `~/.m2/repository` between runs, keyed on a hash of the POMs. Builds go through a repository manager such as Nexus or Artifactory, configured as a mirror in `settings.xml`, so that a Maven Central outage does not stop releases and a banned artefact can be blocked for every team at once. A shared corporate parent or BOM carries the rules: enforcer checks for the Java version (`[25,)`), dependency convergence and banned libraries such as Log4j 1.x, plus pinned plugin versions so that a plugin release cannot change the build overnight. Do not copy the worked example\'s ban on `commons-logging` into a Spring project: `spring-core` 7.1.1 depends on `commons-logging` 1.3.5 (Boot 4.2.1 manages 1.4.0), which hands logging to SLF4J by itself, so that rule would fail every Boot 4 build. Version upgrades arrive as small pull requests from Renovate or Dependabot, each with its own green build, instead of one risky upgrade a year. The 2 a.m. failure this prevents is real: a transitive dependency moves because someone added an unrelated library, behaviour changes in production, and nobody can say when. Comparing `dependency:tree` output between two releases answers that in minutes, which is why some teams archive it with every build, or archive the SBOM from lesson 1.9, which records the same facts.',
  deeper:
    '`./mvnw help:effective-pom` prints the POM after inheritance, profiles and interpolation, which is the fastest way to see what Boot\'s parent really adds. `./mvnw dependency:analyze` reports dependencies you use without declaring (you rely on a transitive path that can vanish) and dependencies you declare without using. Several executions bound to one phase run in POM order, inherited ones first. `-rf :app` resumes a failed reactor build from a module, and `-T 1C` builds independent modules in parallel, one thread per core. Per-project flags belong in `.mvn/maven.config` (for example `-ntp`) and JVM options for Maven itself in `.mvn/jvm.config`, both committed. Version ranges such as `[3.12,4)` on dependencies make the build depend on the day you run it; keep ranges for rules such as `requireJavaVersion`. Maven 4\'s consumer POM matters for library authors: with flattening switched on (`maven.consumer.pom.flatten=true`) the POM that consumers download becomes self-contained and lists only compile and runtime dependencies, and the `bom` packaging separates "versions for others" from "parent for my modules".',
  interview: {
    answer:
      'Maven builds through a fixed lifecycle: phases such as compile, test, package and verify run in order, and plugin goals bound to them do the work, so `./mvnw verify` runs everything up to verify. For versions, Maven keeps one per artefact using nearest wins: the declaration closest to my project wins, and at equal depth the first one declared. That can silently downgrade a library, so I avoid stale pins, manage versions centrally with dependencyManagement or Spring Boot\'s BOM, which also covers transitive dependencies, and I read `dependency:tree -Dverbose` after upgrades. In CI I use the wrapper, enforcer rules for the Java version and dependency convergence, and Failsafe for integration tests, so they fail the build at verify.',
    followUps: [
      {
        q: 'Parent POM or BOM import: which do you choose?',
        a: 'The Boot parent when the service can inherit from it, because it brings plugin defaults as well as versions. A BOM import when the company already has its own parent, since a project has only one; then I configure the plugins myself.',
      },
      {
        q: 'Why does Failsafe not fail the build in the integration-test phase?',
        a: 'So that `post-integration-test` can still stop the servers or containers that `pre-integration-test` started. The `verify` goal reads the results afterwards and fails the build, which is why CI runs `./mvnw verify`.',
      },
    ],
  },
  recall: {
    line: 'Phases run in order and goals do the work; nearest wins unless dependencyManagement or an explicit version decides; Surefire at test, Failsafe fails at verify; always ./mvnw; the enforcer turns rules into failures; Maven 4 is still a release candidate.',
    cards: [
      { front: 'How does Maven choose between two versions of the same dependency?', back: 'Nearest definition wins: the version declared fewest hops from your project, and at equal depth the first declaration. `<dependencyManagement>` overrides this for transitive dependencies.' },
      { front: 'Which classpaths does a `provided` dependency join, and is it passed to consumers?', back: 'The compile and test classpaths, not the runtime one, and it is not transitive. It suits an API that the runtime environment supplies.' },
      { front: 'Why run `./mvnw verify` rather than `./mvnw integration-test`?', back: 'Failsafe only records failures in `integration-test` so teardown can run; its `verify` goal is the one that fails the build.' },
      { front: 'What does `distributionType=only-script` mean in `maven-wrapper.properties`?', back: 'The `mvnw` script downloads the Maven distribution itself (curl or wget, PowerShell on Windows); no `maven-wrapper.jar` is committed.' },
    ],
  },
  quick: [
    {
      id: 'l1-8-q1',
      type: 'single',
      prompt: 'Which command compiles, runs unit and integration tests, and fails on any test failure, without copying anything into `~/.m2`?',
      options: [
        { text: '`./mvnw verify`', correct: true, why: '`verify` comes after `integration-test` and is where Failsafe fails the build; `install` is the phase after it.' },
        { text: '`./mvnw install`', correct: false, why: 'It runs the same checks but also copies the jar into the local repository.' },
        { text: '`./mvnw integration-test`', correct: false, why: 'It stops before `verify`, so failing integration tests do not fail the build.' },
        { text: '`./mvnw package`', correct: false, why: 'It stops before the integration-test phases.' },
      ],
    },
    {
      id: 'l1-8-q2',
      type: 'multi',
      prompt: '`app` gets commons-lang3 3.12.0 through a direct pin, and `pricing-lib` asks for 3.18.0. Which changes stop `app` from running 3.12.0? Select all that apply.',
      options: [
        { text: 'Delete the direct pin in `app`', correct: true, why: 'Then the nearest definition is `pricing-lib`\'s 3.18.0.' },
        { text: 'Change the pin in `app` to 3.18.0', correct: true, why: 'The direct declaration still wins, now with the right version.' },
        { text: 'Keep the pin and add commons-lang3 3.18.0 to the parent\'s `<dependencyManagement>`', correct: false, why: 'An explicit version in `app`\'s own `<dependencies>` beats managed versions for `app`.' },
        { text: 'Delete the pin and import a BOM that manages commons-lang3', correct: true, why: 'The managed version then applies to the transitive dependency, as the BOM run shows with 3.21.0.' },
        { text: 'Run `./mvnw -U verify`', correct: false, why: '`-U` refreshes snapshots and missing metadata; it does not change mediation.' },
      ],
    },
    {
      id: 'l1-8-q3',
      type: 'short',
      prompt: 'Which Maven scope puts a dependency on the compile and test classpaths but leaves it out of the runtime classpath?',
      accept: ['provided', '/^provided( scope)?$/i'],
      answer: '`provided`: compile and test classpaths only, and not passed on to consumers.',
      why: 'Use it for APIs the runtime environment supplies; `runtime` is the opposite (runtime and test, not compile).',
    },
  ],
  refs: [
    { title: 'Maven: Introduction to the Build Lifecycle', url: 'https://maven.apache.org/guides/introduction/introduction-to-the-lifecycle.html' },
    { title: 'Maven: Introduction to the Dependency Mechanism', url: 'https://maven.apache.org/guides/introduction/introduction-to-dependency-mechanism.html' },
    { title: 'Maven Failsafe Plugin', url: 'https://maven.apache.org/surefire/maven-failsafe-plugin/' },
  ],
};
