// Lesson 1.9 · Gradle and dependency hygiene
export default {
  id: 'l1-9',
  num: '1.9',
  title: 'Gradle and dependency hygiene',
  minutes: 60,
  label: 'Core',
  prereqs: ['l1-8'],
  simple:
    'Gradle is the other common Java build tool: you describe the build in Kotlin code instead of XML, and it skips any work whose inputs have not changed. Dependency hygiene means knowing exactly which libraries end up in what you ship, keeping their versions deliberate, and checking them against published vulnerabilities. A software bill of materials (SBOM), a machine-readable list of every component, is how you prove it.',
  analogy: {
    text:
      'Dependency hygiene is the batch register at the Rasoi Rush dark store in Kothrud. Every crate that arrives is logged with its supplier and batch number, so when a dairy recalls one batch of toned milk, the manager searches the register and pulls exactly those crates instead of opening every fridge. The register only helps if it lists what is on the shelves for sale: the tea and biscuits in the staff kitchen, like test libraries, belong in a different book. Gradle\'s caches are the store\'s habit of not recounting a shelf that nobody has touched since the last count.',
    limit:
      'A recall means the milk is unsafe; a vulnerability advisory only says that flawed code exists in a component, and you still judge whether your service ever runs it.',
  },
  how: `#### A Gradle build in five files

\`settings.gradle.kts\` names the build and includes its projects (\`include("order-rules", "order-cli")\`). Each project has a \`build.gradle.kts\`, \`gradle.properties\` holds switches such as the caches, \`gradle/libs.versions.toml\` is the version catalogue, and \`gradlew\` with \`gradle/wrapper/gradle-wrapper.properties\` pins Gradle 9.9.4 the way \`mvnw\` pins Maven. The Kotlin DSL has been the default for \`gradle init\` since Gradle 8.2. Gradle 9.9.4 itself runs on a JVM from 17 to 27, and the *toolchain* line (\`languageVersion = JavaLanguageVersion.of(25)\`) compiles and tests with JDK 25 whatever JVM runs Gradle.

A build has three phases. *Initialisation* reads the settings and creates the projects, *configuration* runs every build script and builds a graph of tasks, and *execution* runs the tasks that are not up to date. \`build\` depends on \`assemble\` (the jar) and \`check\` (the tests). The example configures both projects from the root with \`subprojects { }\`; because \`java\` is applied from outside, the project scripts get no type-safe accessors and must write \`"implementation"(...)\`. Larger builds move shared logic into *convention plugins* (precompiled script plugins in \`buildSrc\` or an included \`build-logic\` build) that each project applies with \`plugins { id("rasoi.java-conventions") }\`.

#### Configurations: declared buckets, resolved classpaths

You declare dependencies into buckets, and Gradle resolves classpaths from them.

| Declare in | Ends up on | Closest Maven scope |
|---|---|---|
| \`implementation\` | own compile and runtime classpaths; consumers' runtime only | \`compile\`, without leaking into consumers' compile classpath |
| \`api\` (\`java-library\` plugin) | own and consumers' compile and runtime classpaths | \`compile\` |
| \`compileOnly\` | compile classpath only | \`provided\` |
| \`runtimeOnly\` | runtime classpath only | \`runtime\` |
| \`testImplementation\`, \`testRuntimeOnly\` | test classpaths only | \`test\` |

The resolvable configurations, \`compileClasspath\`, \`runtimeClasspath\`, \`testCompileClasspath\` and \`testRuntimeClasspath\`, are each resolved on their own. The recorded run shows why that matters. \`order-rules\` declares commons-lang3 3.18.0 with \`implementation\`, so it reaches \`order-cli\`'s runtime classpath but not its compile classpath. \`order-cli\` therefore compiles against its own stale 3.12.0 pin and runs with 3.18.0.

{{diagram:l1-9-classpaths}}

#### Conflict resolution: the highest version wins

For the same declarations that gave Maven 3.12.0 in lesson 1.8, Gradle's runtime classpath shows \`3.12.0 -> 3.18.0\`, and \`dependencyInsight\` names the reason: \`By conflict resolution: between versions 3.18.0 and 3.12.0\`. Gradle considers every version requested anywhere in the graph and selects the highest. That avoids Maven's silent downgrades, but it can lift a library above the version its other users were tested with. You steer it with *rich versions* (\`strictly\`, \`require\`, \`prefer\`, \`reject\`), dependency constraints, and *platforms*: \`platform(libs.junit.bom)\` turns a Maven BOM's managed versions into constraints that can still be raised, while \`enforcedPlatform\` forbids that. \`resolutionStrategy.failOnVersionConflict()\` fails the build on any conflict, and *dependency locking* (\`gradle.lockfile\`, written with \`--write-locks\`) makes every build resolve the same versions.

#### The version catalogue

\`gradle/libs.versions.toml\` has \`[versions]\`, \`[libraries]\`, \`[bundles]\` and \`[plugins]\` sections. Each alias becomes a type-safe accessor with dashes turned into dots, so \`commons-lang3\` is \`libs.commons.lang3\` and the plugin is \`alias(libs.plugins.cyclonedx)\`. The catalogue gives you one file to change and review. It does not enforce anything: a catalogue version is only a requested version and still loses to a higher request. When a version must hold, use a platform, a constraint or \`strictly\`.

#### Three ways Gradle avoids work

| Mechanism | What it skips | Where it lives | Recorded evidence |
|---|---|---|---|
| Up-to-date checks | tasks whose inputs and outputs have not changed | \`build/\` and \`.gradle/\` | \`6 actionable tasks: 6 up-to-date\` |
| Build cache (\`org.gradle.caching=true\`) | rerunning a task whose outputs were stored for the same inputs, even after \`clean\` | \`~/.gradle/caches/build-cache-1\`, or a shared remote cache | \`8 actionable tasks: 4 executed, 4 from cache\` |
| Configuration cache (\`org.gradle.configuration-cache=true\`) | the configuration phase: no build script runs | \`.gradle/configuration-cache\` | \`Configuration cache entry reused.\` |

The configuration cache is off by default in Gradle 9.9.4. Once on, Gradle stores the task graph and reuses it until a build script, a property or an environment variable read during configuration changes. Every plugin must support it; the CycloneDX plugin 3.x does.

#### SBOMs: list exactly what ships

An SBOM records each component of an artefact (group, name, version, a *package URL* such as \`pkg:maven/org.apache.commons/commons-lang3@3.18.0\`, hashes, licences and the dependency graph) in a standard format, CycloneDX (an OWASP project) or SPDX. The CycloneDX Gradle plugin 3.6.1 (\`org.cyclonedx.bom\`) registers \`cyclonedxDirectBom\` in every project and the aggregate \`cyclonedxBom\` in the project that applies it. By default a Direct SBOM scans every resolvable configuration. In this build that produced 15 components: the two projects, both commons-lang3 versions (3.12.0 comes only from \`order-cli\`'s compile classpath) and 11 JUnit artefacts labelled \`cdx:maven:package:test\`. Setting \`includeConfigs = listOf("runtimeClasspath")\` on each \`cyclonedxDirectBom\` cut it to the 3 components that ship.

The Maven plugin, \`cyclonedx-maven-plugin\` 2.9.3, leaves test scope out by default, but its aggregate is the union of all modules. It listed 3.12.0 and 3.18.0, while \`app/target/bom.json\`, the SBOM of the deployable, listed only the 3.12.0 that \`app\` really runs. The rule is the same in both tools: pair each artefact with the SBOM of exactly that artefact. Boot's parent preconfigures the Maven plugin, so declaring it writes \`META-INF/sbom/application.cdx.json\` into the jar, which Actuator's \`sbom\` endpoint serves (lesson 3.5).

#### CVE scanning

A scanner takes each component's package URL and version and looks it up in vulnerability databases: OSV, which includes the GitHub Advisory Database, and the US National Vulnerability Database (NVD), which publishes CVE records with CVSS scores. In the recorded scan, OSV-Scanner 2.8.1 matched commons-lang3 3.12.0 to GHSA-j288-q9x7-2f5v, the advisory for CVE-2025-48924 (uncontrolled recursion in \`ClassUtils.getClass\`, fixed in 3.18.0), and after the fix it printed \`No issues found\`. A scanner matches versions, not code paths: it cannot tell whether your service calls the flawed method, and a clean result only means nothing has been published yet.

{{diagram:l1-9-sbom}}

#### Maven or Gradle

| | Maven 3.10 | Gradle 9.9 |
|---|---|---|
| Build file | declarative XML, the same shape in every project | Kotlin code: flexible, and easy to over-engineer |
| Version conflicts | nearest wins | highest wins |
| Avoiding work | per module, no task cache | up-to-date checks, build cache, configuration cache |
| Spring Boot support | starter parent or BOM | Boot Gradle plugin and platforms |
| Fits best | uniform service builds, simple CI | large multi-project builds, custom build logic |

The labs in this course use Maven, with Gradle where a lab asks for both. At work, use the team's tool: every idea in this lesson has an equivalent in the other.`,
  diagrams: [
    {
      id: 'l1-9-classpaths',
      type: 'flow',
      title: 'One build, two classpaths, two versions of commons-lang3',
      desc:
        'order-cli pins commons-lang3 3.12.0 and depends on order-rules, which declares commons-lang3 3.18.0 with implementation. order-cli\'s compile classpath receives only its own pin, 3.12.0, because the implementation dependencies of order-rules are not exposed to its consumers\' compile classpath. order-cli\'s runtime classpath receives both requests, and conflict resolution picks the highest, 3.18.0. The SBOM, restricted with includeConfigs to the runtime classpath, lists 3.18.0.',
      cols: 3,
      rows: 3,
      cellW: 180,
      nodes: [
        { id: 'cli', label: 'order-cli', sub: 'pins commons-lang3 3.12.0', kind: 'service', at: [0, 0] },
        { id: 'cc', label: 'compileClasspath', sub: 'commons-lang3 3.12.0', kind: 'box', at: [2, 0] },
        { id: 'rc', label: 'runtimeClasspath', sub: '3.18.0: highest wins', kind: 'state', at: [2, 1] },
        { id: 'rules', label: 'order-rules', sub: 'implementation: commons-lang3 3.18.0', kind: 'service', at: [0, 2] },
        { id: 'sbom', label: 'Runtime SBOM', sub: 'commons-lang3 3.18.0', kind: 'store', at: [2, 2] },
      ],
      edges: [
        { from: 'cli', to: 'cc', label: 'compile', style: 'call' },
        { from: 'cli', to: 'rc', label: 'runtime', style: 'call' },
        { from: 'rules', to: 'rc', label: 'runtime only', style: 'call' },
        { from: 'rc', to: 'sbom', label: 'includeConfigs', style: 'call' },
      ],
    },
    {
      id: 'l1-9-sbom',
      type: 'flow',
      title: 'From build to SBOM to a scan result',
      desc:
        'The Maven or Gradle build resolves the dependency graph and writes a CycloneDX SBOM, bom.json, with a package URL for each component. A scanner such as OSV-Scanner or Dependency-Check reads the SBOM and checks each component against advisory databases: OSV, the GitHub Advisory Database and the NVD. Its findings go to a CI gate that fails the build, prompts a fix or records an exception. A note marks the blind spots: the scanner matches versions, not code paths, and knows only published flaws.',
      cols: 3,
      rows: 3,
      cellW: 180,
      nodes: [
        { id: 'build', label: 'Maven or Gradle', sub: 'resolves the graph', kind: 'service', at: [0, 0] },
        { id: 'bom', label: 'bom.json', sub: 'CycloneDX SBOM', kind: 'store', at: [2, 0] },
        { id: 'db', label: 'Advisory databases', sub: 'OSV, GitHub, NVD', kind: 'external', at: [0, 1] },
        { id: 'scan', label: 'Scanner', sub: 'OSV-Scanner or Dependency-Check', kind: 'service', at: [2, 1] },
        { id: 'limits', label: 'Blind spots', sub: 'code paths, unpublished flaws', kind: 'note', at: [0, 2] },
        { id: 'gate', label: 'CI gate', sub: 'fail, fix or record an exception', kind: 'box', at: [2, 2] },
      ],
      edges: [
        { from: 'build', to: 'bom', label: 'writes', style: 'call' },
        { from: 'bom', to: 'scan', label: 'reads', style: 'call' },
        { from: 'db', to: 'scan', label: 'advisories', style: 'call' },
        { from: 'scan', to: 'gate', label: 'findings', style: 'call' },
      ],
    },
  ],
  example: {
    intro:
      'Three recorded runs. A Kotlin DSL build with a version catalogue, the build cache, the configuration cache, Gradle\'s conflict resolution and a runtime-only SBOM; the same build with the CycloneDX plugin left at its defaults; and the Maven build from lesson 1.8, turned into an SBOM and scanned with OSV-Scanner before and after the fix. A fourth tab shows OWASP Dependency-Check, the scanner many enterprise Java teams run.',
    tabs: [
      { label: 'Kotlin DSL build', example: 'm01/l1-9/gradle-build' },
      { label: 'SBOM with plugin defaults', example: 'm01/l1-9/sbom-defaults' },
      { label: 'Maven SBOM and CVE scan', example: 'm01/l1-9/cve-scan' },
      {
        label: 'OWASP Dependency-Check',
        illustrative: true,
        why: 'Not run here: on its first run Dependency-Check downloads the NVD data into a local database, which needs a free NVD API key and a long first run. The OSV-Scanner tab shows a real scan of the same kind.',
        code: {
          lang: 'bash',
          title: 'Dependency-Check 13.1.0 from the command line',
          code: `# Keep the NVD API key out of the POM, the shell history and the build log
read -rs NVD_API_KEY && export NVD_API_KEY
./mvnw org.owasp:dependency-check-maven:13.1.0:check \\
    -DnvdApiKeyEnvironmentVariable=NVD_API_KEY -DfailBuildOnCVSS=7
# Report: target/dependency-check-report.html`,
        },
      },
    ],
    after:
      'In the first run, the second build reused the configuration cache and every task was up to date, and after `clean` four tasks came back from the build cache instead of running. The dependency reports show the two classpaths disagreeing: the runtime classpath upgraded 3.12.0 to 3.18.0 by conflict resolution, while the compile classpath still holds 3.12.0. The runtime-only SBOM lists exactly the three components that ship; with the plugin defaults the same build produced 15, eleven of them test-only. In the Maven scan, the aggregate SBOM listed both commons-lang3 versions, but the SBOM of `app`, the artefact you deploy, held only 3.12.0, which OSV-Scanner flagged as GHSA-j288-q9x7-2f5v with 3.18.0 as the fixed version.',
  },
  tryIt: [
    {
      id: 'l1-9-t1',
      type: 'predict',
      prompt:
        '`order-rules` declares commons-lang3 3.18.0 with `implementation`. `order-cli` depends on `order-rules` and still declares commons-lang3 3.12.0. Which commons-lang3 version does the compiler see when it compiles `order-cli`?',
      code: `// order-rules/build.gradle.kts
dependencies { "implementation"(libs.commons.lang3) }          // 3.18.0
// order-cli/build.gradle.kts
dependencies {
    "implementation"(project(":order-rules"))
    "implementation"("org.apache.commons:commons-lang3:3.12.0")
}`,
      options: [
        { text: '3.18.0, because Gradle picks the highest version', correct: false, why: 'Highest wins applies inside one resolved classpath, and 3.18.0 is not on `order-cli`\'s compile classpath at all: `implementation` dependencies do not leak into consumers\' compile classpaths.' },
        { text: '3.12.0', correct: true, why: 'Right. The recorded `compileClasspath` lists only `commons-lang3:3.12.0`; the runtime classpath, resolved separately, gets 3.18.0.' },
        { text: 'Both, so compilation fails with duplicate classes', correct: false, why: 'Each resolved classpath holds one version of a module.' },
        { text: 'Neither: `order-cli` cannot use commons-lang3', correct: false, why: 'Its own declaration puts 3.12.0 on its compile classpath.' },
      ],
    },
    {
      id: 'l1-9-t2',
      type: 'fill',
      prompt: 'Complete the root build script so that every project\'s Direct SBOM covers only what ships.',
      code: `subprojects {
    tasks.named<CyclonedxDirectTask>("___") {
        includeConfigs = listOf("___")
    }
}`,
      blanks: [['cyclonedxDirectBom'], ['runtimeClasspath']],
      why: 'Configuration selection belongs to each project\'s `cyclonedxDirectBom`; the aggregate `cyclonedxBom` has no such property and is built from the Direct SBOMs. `runtimeClasspath` is what the artefact needs at run time, so it is what ships.',
    },
    {
      id: 'l1-9-t3',
      type: 'fixbug',
      prompt:
        '`order-rules` uses AssertJ only in its tests, yet the runtime-only SBOM lists `assertj-core`, and every consumer of the library gets it on its runtime classpath. Click the faulty line.',
      code: `dependencies {
    implementation(libs.commons.lang3)
    implementation(libs.assertj.core)
    testImplementation(platform(libs.junit.bom))
    testImplementation(libs.junit.jupiter)
    testRuntimeOnly(libs.junit.launcher)
}`,
      bugLines: [3],
      fix: 'Declare it as `testImplementation(libs.assertj.core)`. Test libraries belong on the test classpaths only.',
      why: '`implementation` puts AssertJ on the main compile and runtime classpaths, so it ships with the jar, reaches consumers\' runtime classpaths, and the SBOM correctly reports it as a real component.',
    },
  ],
  mistakes: [
    {
      mistake: 'Declaring test-only libraries with `implementation`.',
      fix: 'Use `testImplementation` and `testRuntimeOnly`. Otherwise the library ships, reaches consumers and appears in the runtime SBOM.',
    },
    {
      mistake: 'Assuming the version in `libs.versions.toml` is the version that runs.',
      fix: 'Ask Gradle: `./gradlew :order-cli:dependencyInsight --dependency commons-lang3 --configuration runtimeClasspath`. Enforce versions with a platform, a constraint or `strictly`, and lock them when builds must be reproducible.',
    },
    {
      mistake: 'Publishing the plugin\'s default SBOM, or the aggregate, as the SBOM of one deployable.',
      fix: 'Set `includeConfigs = listOf("runtimeClasspath")` on every `cyclonedxDirectBom` and attach each artefact\'s own SBOM; with Maven, use the module\'s `target/bom.json`.',
    },
    {
      mistake: 'Leaving a stale pin in a Gradle build because highest-wins "fixes it at run time".',
      fix: 'The pin still decides the compile classpath (3.12.0 in the recording) and turns into a real downgrade as soon as someone adds `strictly` or consistent resolution. Delete it.',
    },
    {
      mistake: 'Scanning once before a release and treating a clean result as permanent.',
      fix: 'Scan in every CI build and keep the SBOMs of deployed versions in a tool such as Dependency-Track, which rechecks them as new advisories appear.',
    },
    {
      mistake: 'Muting a finding with a blanket suppression.',
      fix: 'Record each exception with the advisory ID, the reason (for example, the flawed method is unreachable), an owner and an expiry date, and remove it once a fixed version is adopted.',
    },
  ],
  production:
    'In CI, Gradle builds run through the wrapper with `distributionSha256Sum` set in `gradle-wrapper.properties` (the official checksums are published at gradle.org), so that a tampered distribution refuses to run. Teams keep the configuration cache on, share a remote build cache so a CI agent reuses outputs that another agent built, and lock dependencies in services where an unreviewed upgrade is unacceptable. The SBOM belongs to the release, not to a laptop: CI generates it for each artefact, attaches it to the release or the image registry, and uploads it to a tool such as Dependency-Track, so that the question "where do we run this version?" takes minutes. That question was real in December 2021, when Log4Shell (CVE-2021-44228) forced Java teams to find every copy of `log4j-core` 2.x across their services, and teams without an inventory searched by hand. A sensible gate fails the build for a High or Critical finding that has a fixed version, reports the rest, and never suppresses without an owner and an expiry date. Container images get the same treatment with an image scanner in lesson 12.2. Europe adds a legal reason: under the EU Cyber Resilience Act (Regulation (EU) 2024/2847), whose main obligations apply from 11 December 2027, manufacturers of products with digital elements, software included, must draw up an SBOM as part of vulnerability handling (Annex I, Part II).',
  deeper:
    'Gradle 6.8 added *consistent resolution*, `java { consistentResolution { useCompileClasspathVersions() } }` (still incubating), which makes the runtime classpath reuse the versions the compile classpath resolved. Gradle\'s documentation recommends that direction, but in this build it would add a `strictly 3.12.0` constraint and ship the vulnerable version; `useRuntimeClasspathVersions()` would align compilation on 3.18.0 instead. Removing the stale pin makes the question disappear. The SBOM plugin\'s `testConfigs` does not remove anything: it only sets the `cdx:maven:package:test` label, and a component counts as test-only when every configuration that contributed it is a test configuration. The plugin also supports CycloneDX 1.7 through `schemaVersion = Version.VERSION_17`, and `failOnUnresolvedDependencies = true` makes a missing dependency fail the task instead of being silently left out of the document. Applying the plugin from an init script (`--init-script`) generates SBOMs for builds you do not own. For licences, the same SBOM feeds a licence check: commons-lang3 is Apache-2.0, but a copyleft licence arriving transitively is a legal question as well as a technical one.',
  interview: {
    answer:
      'Gradle and Maven solve the same problem with different rules. Gradle picks the highest requested version, Maven the nearest declaration, so the same dependencies can resolve differently; I check with `dependencyInsight` or `dependency:tree` rather than guess. In Gradle I keep versions in the version catalogue, use platforms or constraints when a version must hold, and turn on the build and configuration caches. For hygiene, I generate a CycloneDX SBOM for each artefact from its runtime classpath only, because the plugin defaults also list test libraries, and I scan it in CI with something like OSV-Scanner or Dependency-Check. For example, a stale pin can keep a Maven app on commons-lang3 3.12.0, which has CVE-2025-48924, and an SBOM scan in CI catches that before release.',
    followUps: [
      {
        q: 'What is the difference between `api` and `implementation`?',
        a: 'Both are on the library\'s own compile and runtime classpaths. `api` also puts the dependency on consumers\' compile classpaths, so use it only when the type appears in your public API; `implementation` keeps it off them, which limits recompilation and accidental use.',
      },
      {
        q: 'A scanner reports a CVE in a library you never call. What do you do?',
        a: 'Check whether the vulnerable code path is reachable and whether a fixed version exists. If a fix exists, upgrade anyway, because reachability changes as code changes; if not, record a time-limited exception with the reasoning and an owner.',
      },
    ],
  },
  recall: {
    line: 'Gradle: highest version wins, each classpath resolves separately, the catalogue requests but does not enforce, three caches skip work; SBOM = runtime classpath of each artefact; scan it in every build.',
    cards: [
      { front: 'How does Gradle resolve a version conflict by default?', back: 'It considers every requested version in the graph and selects the highest. `dependencyInsight` shows the reason, for example `By conflict resolution: between versions 3.18.0 and 3.12.0`.' },
      { front: 'What does the CycloneDX Gradle plugin 3.6.1 scan by default, and how do you limit it?', back: 'Every resolvable configuration, test classpaths included. Set `includeConfigs = listOf("runtimeClasspath")` on each `cyclonedxDirectBom` task.' },
      { front: 'What does the configuration cache skip, and is it on by default in Gradle 9.9.4?', back: 'It skips the configuration phase by reusing the stored task graph until a build input changes. It is off by default; enable it with `org.gradle.configuration-cache=true`.' },
      { front: 'What can a CVE scan of an SBOM not tell you?', back: 'Whether your code reaches the vulnerable method, and anything about flaws not yet published. It matches component versions against known advisories.' },
    ],
  },
  quick: [
    {
      id: 'l1-9-q1',
      type: 'single',
      prompt: 'With no task configuration, which configurations does a `cyclonedxDirectBom` task of the CycloneDX Gradle plugin 3.6.1 scan?',
      options: [
        { text: 'Every resolvable configuration of the project, test classpaths included', correct: true, why: 'That is the documented default, and why the defaults run listed 15 components, 11 of them test-only.' },
        { text: 'Only `runtimeClasspath`', correct: false, why: 'Only after you set `includeConfigs = listOf("runtimeClasspath")`.' },
        { text: '`compileClasspath` and `runtimeClasspath`', correct: false, why: 'That list appears in the plugin\'s publishing example, but you have to set it yourself.' },
        { text: 'Every configuration whose name does not start with `test`', correct: false, why: '`testConfigs` only labels components as test-only; it does not exclude anything.' },
      ],
    },
    {
      id: 'l1-9-q2',
      type: 'multi',
      prompt: 'Which statements about Gradle\'s version catalogue are true? Select all that apply.',
      options: [
        { text: 'The alias `commons-lang3` in `[libraries]` becomes the accessor `libs.commons.lang3`.', correct: true, why: 'Dashes in aliases become dots in the generated accessors.' },
        { text: 'A catalogue version is a requested version and can still lose to a higher one.', correct: true, why: 'Catalogues do not enforce versions during conflict resolution; platforms, constraints and `strictly` do.' },
        { text: 'Plugins can be declared there and applied with `alias(...)`.', correct: true, why: 'The example applies `alias(libs.plugins.cyclonedx)` from the `[plugins]` section.' },
        { text: 'It locks transitive versions the way `gradle.lockfile` does.', correct: false, why: 'Locking is a separate feature, written with `--write-locks`.' },
        { text: 'It replaces the Gradle wrapper.', correct: false, why: 'The wrapper pins Gradle itself; the catalogue lists your dependencies.' },
      ],
    },
    {
      id: 'l1-9-q3',
      type: 'short',
      prompt: 'The recorded scan flagged CVE-2025-48924 in commons-lang3 3.12.0. Which commons-lang3 version is the first fixed one?',
      accept: ['3.18.0', '3.18', '/^v?3\\.18(\\.0)?$/'],
      answer: '3.18.0, as the OSV advisory GHSA-j288-q9x7-2f5v states.',
      why: 'The scanner reported 3.18.0 as the fixed version, and the rescan after `-Dcommons-lang3.version=3.18.0` printed `No issues found`.',
    },
  ],
  refs: [
    { title: 'Gradle User Manual: Dependency Configurations', url: 'https://docs.gradle.org/current/userguide/dependency_configurations.html' },
    { title: 'CycloneDX Gradle plugin 3.6.1 README', url: 'https://github.com/CycloneDX/cyclonedx-gradle-plugin/blob/cyclonedx-gradle-plugin-3.6.1/README.md' },
    { title: 'OWASP CycloneDX specification overview', url: 'https://cyclonedx.org/specification/overview/' },
  ],
};
