# Lab: One build, two tools

Module 1 lab, after lesson 1.9 · 60 minutes · folder `labs/m01-two-builds`

This README and the lab page in the course app have the same content.

## Goal

Rasoi Rush builds its services with Maven, and some teams prefer Gradle. In this lab you build the same two-module project with both, from one folder: `order-rules` (the pricing part of your first lab's library, plain Java) and `order-cli`, which prints a bill as JSON with Jackson 3. The Java code and the tests are complete; you write the builds.

- **Maven 3.10.3:** a parent POM that imports the Jackson and JUnit BOMs, five enforcer rules (Java 25, Maven 3.9 or later, dependency convergence, upper bounds, banned dependencies) and a CycloneDX SBOM per module.
- **Gradle 9.9.4:** the Kotlin DSL, a multi-project `settings.gradle.kts`, the version catalogue `gradle/libs.versions.toml`, the configuration cache and the build cache, and the CycloneDX Gradle plugin 3.6.1 (the current release on the Gradle Plugin Portal), limited to the runtime classpath.

At the end both tools run the same 8 tests and both SBOMs list the same three Jackson jars, which is the evidence a release review asks for.

**Done when:** `./verify.sh` ends with `PASS`: in a fresh copy with no `target/`, `build/` or `.gradle/` folders, `./mvnw verify` and `./gradlew build cyclonedxBom` both succeed and run the same 8 tests, all five enforcer rules pass, the second Gradle run reuses the configuration cache, the build scripts hard-code no version, and both SBOMs list `order-rules` and the same three Jackson jars with no test library.

## Setup

You need JDK 25 and a terminal. On Windows 11, work inside WSL 2 (lesson 1.1); on macOS and Linux, any terminal works. No containers are needed. The two wrappers download their tools the first time they run: Maven 3.10.3 is a 9.4 MB archive, Gradle 9.9.4 a 135 MB archive (148 MB unpacked under `~/.gradle/wrapper`).

Clone the course repository and open `labs/m01-two-builds/starter`, or download `m01-two-builds.zip` from the lab page in the course app and unzip it into `~/rasoi-rush`. Check both wrappers:

```console
$ cd ~/rasoi-rush/m01-two-builds/starter
$ ./mvnw -v | head -n 1
Apache Maven 3.10.3 (4234abdc589185140e07bdddc1df8641e20288df)
$ ./gradlew -v | grep -E '^(Gradle|Launcher JVM)'
Gradle 9.9.4
Launcher JVM:  25.0.5.1 (Amazon.com Inc. 25.0.5.1+2-LTS)
```

Gradle runs on the JDK it finds, and the build compiles with a JDK 25 *toolchain*, which Gradle finds in `JAVA_HOME` or the usual install folders. The `// STEP n` and `<!-- STEP n -->` comments in the build files match the steps below:

| Step | Tool | File |
|---|---|---|
| 2, 3, 4 | Maven | `pom.xml` (the parent) |
| 5 | Gradle | `gradle/libs.versions.toml` |
| 6 | Gradle | `settings.gradle.kts` and `build.gradle.kts` |
| 7 | Gradle | `order-rules/build.gradle.kts` and `order-cli/build.gradle.kts` |
| 8 | Gradle | `gradle.properties` |

The module POMs are complete and declare no versions: those must come from the parent.

> [!NOTE]
> In PowerShell on Windows outside WSL, use `.\mvnw.cmd`, `.\gradlew.bat` and `pwsh .\verify.ps1`. Every other command is the same.

## Steps

### Step 1. Watch both builds fail

Run each tool once before you change anything:

```console
$ ./mvnw -B verify | grep 'is missing' | head -n 3
[ERROR] 'dependencies.dependency.version' for org.junit.jupiter:junit-jupiter:jar is missing. @ line 16, column 17
[ERROR] 'dependencies.dependency.version' for org.assertj:assertj-core:jar is missing. @ line 21, column 17
[ERROR] 'dependencies.dependency.version' for tools.jackson.core:jackson-databind:jar is missing. @ line 20, column 17
$ ./gradlew -q projects | grep -E -- '--- Project|No sub-projects'
No sub-projects
```

Maven cannot even build its project model: the modules ask for libraries without versions, and the parent supplies none. Gradle sees only the root project, because `settings.gradle.kts` includes nothing yet. Keep both outputs in mind; each step below removes one cause.

### Step 2. Maven: import the BOMs (STEP 2)

A *BOM* is a POM whose `<dependencyManagement>` you import to get versions only (lesson 1.8). In the parent's `<dependencyManagement>`, below the `order-rules` entry, import the Jackson BOM and the JUnit BOM, and manage AssertJ, using the version properties at the top of the POM:

```xml title="pom.xml (one of the two imports)"
<dependency>
  <groupId>tools.jackson</groupId>
  <artifactId>jackson-bom</artifactId>
  <version>${jackson.version}</version>
  <type>pom</type>
  <scope>import</scope>
</dependency>
```

The JUnit import has the same shape with `org.junit:junit-bom` and `${junit.version}`. For AssertJ, a single artefact, a plain managed dependency is enough: `org.assertj:assertj-core` with `${assertj.version}` and no scope. (AssertJ publishes a BOM too, but it would manage one jar.)

```console
$ ./mvnw verify | grep -E 'Tests run: [0-9]+, F.*[0-9]$|BUILD'
[INFO] Tests run: 6, Failures: 0, Errors: 0, Skipped: 0
[INFO] Tests run: 2, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
$ ./mvnw dependency:tree -pl order-cli -am | grep ':compile'
[INFO] +- in.rasoirush:order-rules:jar:0.1.0-SNAPSHOT:compile
[INFO] +- tools.jackson.core:jackson-databind:jar:3.1.9:compile
[INFO] |  +- com.fasterxml.jackson.core:jackson-annotations:jar:2.21:compile
[INFO] |  \- tools.jackson.core:jackson-core:jar:3.1.9:compile
```

The tree shows 3.1.9 for `jackson-databind` and `jackson-core` and 2.21 for `jackson-annotations`, which keeps its Jackson 2 group ID: all three versions come from the imported BOM.

### Step 3. Maven: the enforcer rules (STEP 3)

Add `maven-enforcer-plugin` 3.6.3 to the parent's `<build><plugins>` with one execution of the `enforce` goal, which binds to `validate`, the first phase. Configure five rules:

```xml title="pom.xml (the rules)"
<rules>
  <requireJavaVersion><version>[25,)</version></requireJavaVersion>
  <requireMavenVersion><version>[3.9,)</version></requireMavenVersion>
  <dependencyConvergence/>
  <requireUpperBoundDeps/>
  <bannedDependencies>
    <excludes>
      <exclude>commons-logging:commons-logging</exclude>
      <exclude>log4j:log4j</exclude>
      <exclude>junit:junit</exclude>
    </excludes>
  </bannedDependencies>
</rules>
```

`dependencyConvergence` fails when two paths ask for different versions of one artefact; `requireUpperBoundDeps` fails when nearest-wins picks a version lower than some path asked for. The parent inherits its plugins into both modules, so the rules run three times:

```console
$ ./mvnw validate | grep 'Rule'
[INFO] Rule 0: org.apache.maven.enforcer.rules.version.RequireJavaVersion passed
[INFO] Rule 1: org.apache.maven.enforcer.rules.version.RequireMavenVersion passed
[INFO] Rule 2: org.apache.maven.enforcer.rules.dependency.DependencyConvergence passed
[INFO] Rule 3: org.apache.maven.enforcer.rules.dependency.RequireUpperBoundDeps passed
[INFO] Rule 4: org.apache.maven.enforcer.rules.dependency.BannedDependencies passed
[INFO] Rule 2: org.apache.maven.enforcer.rules.dependency.DependencyConvergence passed
[INFO] Rule 3: org.apache.maven.enforcer.rules.dependency.RequireUpperBoundDeps passed
[INFO] Rule 4: org.apache.maven.enforcer.rules.dependency.BannedDependencies passed
[INFO] Rule 2: org.apache.maven.enforcer.rules.dependency.DependencyConvergence passed
[INFO] Rule 3: org.apache.maven.enforcer.rules.dependency.RequireUpperBoundDeps passed
[INFO] Rule 4: org.apache.maven.enforcer.rules.dependency.BannedDependencies passed
```

The Java and Maven version rules print only once: the enforcer caches the result of rules that cannot change during one build. Now break a rule on purpose: add `org.apache.commons:commons-configuration2` 2.12.0 to `order-cli/pom.xml` and validate again.

```console
$ ./mvnw validate | grep -E '^\[ERROR\] (Rule|in\.|  )' | head -n 4
[ERROR] Rule 4: org.apache.maven.enforcer.rules.dependency.BannedDependencies failed with message:
[ERROR] in.rasoirush:order-cli:jar:0.1.0-SNAPSHOT
[ERROR]    org.apache.commons:commons-configuration2:jar:2.12.0
[ERROR]       commons-logging:commons-logging:jar:1.3.5 <--- banned via the exclude/include list
```

You never asked for `commons-logging`; it arrived through commons-configuration2, and the rule stopped the build before anything compiled. Remove the dependency again.

### Step 4. Maven: the SBOM (STEP 4)

Add `org.cyclonedx:cyclonedx-maven-plugin` 2.9.3 with one execution of `makeAggregateBom` bound to `package`, and `<outputFormat>json</outputFormat>` in its configuration (lesson 1.9). The plugin leaves test scope out by default.

```console
$ ./mvnw verify | grep -E 'CycloneDX: Writing|BUILD' | sed "s#$PWD/##"
[INFO] CycloneDX: Writing and validating BOM (JSON): target/bom.json
[INFO] CycloneDX: Writing and validating BOM (JSON): order-rules/target/bom.json
[INFO] CycloneDX: Writing and validating BOM (JSON): order-cli/target/bom.json
[INFO] BUILD SUCCESS
$ grep -o '"purl" : "[^"]*"' order-cli/target/bom.json
"purl" : "pkg:maven/in.rasoirush/order-cli@0.1.0-SNAPSHOT?type=jar"
"purl" : "pkg:maven/in.rasoirush/order-rules@0.1.0-SNAPSHOT?type=jar"
"purl" : "pkg:maven/tools.jackson.core/jackson-databind@3.1.9?type=jar"
"purl" : "pkg:maven/com.fasterxml.jackson.core/jackson-annotations@2.21?type=jar"
"purl" : "pkg:maven/tools.jackson.core/jackson-core@3.1.9?type=jar"
```

`order-cli/target/bom.json` is the SBOM of the artefact you would ship: `order-cli` itself as the subject, then `order-rules` and the three Jackson jars. No JUnit, AssertJ or Byte Buddy appears. `target/bom.json` is the aggregate of the whole build.

### Step 5. Gradle: the version catalogue (STEP 5)

`gradle/libs.versions.toml` already has `[versions]` (the same versions as the POM's properties) and the CycloneDX plugin under `[plugins]`. Add six aliases under `[libraries]`. A dash in an alias becomes a dot in the accessor, so `jackson-databind` is `libs.jackson.databind`:

```toml title="gradle/libs.versions.toml (two of the six)"
jackson-bom = { module = "tools.jackson:jackson-bom", version.ref = "jackson" }
jackson-databind = { module = "tools.jackson.core:jackson-databind" }
```

`jackson-databind` has no version: the BOM, used as a platform in step 7, supplies it. Add `junit-bom` (with `version.ref = "junit"`), `junit-jupiter`, `junit-platform-launcher` (both without versions) and `assertj-core` (with `version.ref = "assertj"`). The catalogue requests versions; it does not enforce them (lesson 1.9).

### Step 6. Gradle: settings and the root script (STEP 6)

In `settings.gradle.kts`, add `include("order-rules", "order-cli")`. The repositories are already declared once there, with `RepositoriesMode.FAIL_ON_PROJECT_REPOS`, so a project script that adds its own fails the build.

In `build.gradle.kts`, apply the plugin from the catalogue and configure both projects:

```kotlin title="build.gradle.kts"
import org.cyclonedx.gradle.CyclonedxDirectTask

plugins {
    alias(libs.plugins.cyclonedx)
}

allprojects {
    group = "in.rasoirush"
    version = "0.1.0-SNAPSHOT"
}

subprojects {
    plugins.withType<JavaPlugin> {
        extensions.configure<JavaPluginExtension> {
            toolchain { languageVersion = JavaLanguageVersion.of(25) }
        }
        tasks.withType<Test>().configureEach { useJUnitPlatform() }
    }
    // two more lines of configuration for every project: see below
}
```

`plugins.withType<JavaPlugin>` waits until a project applies a Java plugin, which each project script does in step 7. Complete the `subprojects` block with two settings. First, `configurations.configureEach { resolutionStrategy.failOnVersionConflict() }`, Gradle's counterpart of `dependencyConvergence`. Second, `includeConfigs = listOf("runtimeClasspath")` on every task of type `CyclonedxDirectTask`, configured lazily with `tasks.withType<CyclonedxDirectTask>().configureEach { ... }`: the plugin's default also scans the test classpaths, and the SBOM must list only what ships.

```console
$ ./gradlew -q projects | grep -E -- '--- Project|No sub-projects'
+--- Project ':order-cli'
\--- Project ':order-rules'
```

### Step 7. Gradle: the two project scripts (STEP 7)

Each project applies its own plugin, so its script gets type-safe accessors such as `testImplementation(...)`. `order-rules` applies `java-library` and needs only test libraries:

```kotlin title="order-rules/build.gradle.kts"
dependencies {
    testImplementation(platform(libs.junit.bom))
    testImplementation(libs.junit.jupiter)
    testImplementation(libs.assertj.core)
    testRuntimeOnly(libs.junit.platform.launcher)
}
```

In `order-cli`, which applies `application`, add `implementation(project(":order-rules"))`, `implementation(platform(libs.jackson.bom))` and `implementation(libs.jackson.databind)`, then the same four test lines. `platform(...)` turns the Jackson BOM into version constraints, the Gradle side of step 2.

```console
$ ./gradlew build | tail -n 4

BUILD SUCCESSFUL in 4s
12 actionable tasks: 12 executed
Consider enabling configuration cache to speed up this build: https://docs.gradle.org/9.9.4/userguide/configuration_cache_enabling.html
```

Gradle suggests the configuration cache itself; that is the next step.

### Step 8. Gradle: the configuration cache, twice (STEP 8)

Put two switches in `gradle.properties`: `org.gradle.configuration-cache=true`, which stores the task graph so the next build skips configuration, and `org.gradle.caching=true`, which reuses task outputs even after `clean`. Build twice:

```console
$ ./gradlew build | tail -n 3
BUILD SUCCESSFUL in 1s
12 actionable tasks: 12 up-to-date
Configuration cache entry stored.
$ ./gradlew build | tail -n 3
BUILD SUCCESSFUL in 577ms
12 actionable tasks: 12 up-to-date
Configuration cache entry reused.
```

The first build stored a cache entry and the second reused it, so no build script ran. Run the command-line tool, inspect the runtime classpath, and write the aggregate SBOM:

```console
$ ./gradlew -q :order-cli:run --args='RR-SKU-0042=2 RR-SKU-0107=1'
{"lines":[{"sku":"RR-SKU-0042","name":"Toned milk 500 ml","quantity":2,"amount":"60.00"},{"sku":"RR-SKU-0107","name":"Paneer 200 g","quantity":1,"amount":"95.00"}],"subtotal":"155.00","gst":"7.75","delivery":"25.00","total":"187.75"}
$ ./gradlew -q cyclonedxBom && grep -o '"purl" : "[^"]*"' build/reports/cyclonedx/bom.json
"purl" : "pkg:maven/in.rasoirush/rasoi-rules@0.1.0-SNAPSHOT?project_path=%3A"
"purl" : "pkg:maven/com.fasterxml.jackson.core/jackson-annotations@2.21?type=jar"
"purl" : "pkg:maven/in.rasoirush/order-cli@0.1.0-SNAPSHOT?project_path=%3Aorder-cli"
"purl" : "pkg:maven/in.rasoirush/order-rules@0.1.0-SNAPSHOT?project_path=%3Aorder-rules"
"purl" : "pkg:maven/tools.jackson.core/jackson-core@3.1.9?type=jar"
"purl" : "pkg:maven/tools.jackson.core/jackson-databind@3.1.9?type=jar"
"purl" : "pkg:maven/tools.jackson/jackson-bom@3.1.9?type=pom"
```

The same three Jackson jars as Maven's SBOM, plus `jackson-bom`, which Gradle records because it took part in resolution as a platform. To see where the versions came from, run `./gradlew -q :order-cli:dependencies --configuration runtimeClasspath`: the `(c)` lines are the constraints from the BOM.

### Step 9. Compare the two builds and run the verify script

Both tools now build the same modules from the same sources and run the same 8 tests. They differ where lessons 1.8 and 1.9 said they would: Maven mediates versions by nearest wins and its enforcer turns conflicts into failures, while Gradle picks the highest version and `failOnVersionConflict()` does the enforcing. The two SBOMs agree on what ships. Go back to the lab folder and run `./verify.sh`: it copies `starter/` to a temporary folder without `target/`, `build/` or `.gradle/`, as after a clean clone, and runs both builds there.

## Expected output

After step 8 your outputs match the runs above: `BUILD SUCCESS` from Maven with `Tests run: 6` in `order-rules` and `Tests run: 2` in `order-cli`, `Configuration cache entry stored.` then `Configuration cache entry reused.` from Gradle, and the JSON bill for Ananya's basket:

```text
{"lines":[{"sku":"RR-SKU-0042","name":"Toned milk 500 ml","quantity":2,"amount":"60.00"},{"sku":"RR-SKU-0107","name":"Paneer 200 g","quantity":1,"amount":"95.00"}],"subtotal":"155.00","gst":"7.75","delivery":"25.00","total":"187.75"}
```

The Maven SBOM `order-cli/target/bom.json` and the Gradle SBOM `build/reports/cyclonedx/bom.json` both list `jackson-databind` 3.1.9, `jackson-core` 3.1.9 and `jackson-annotations` 2.21, with no test library.

## Verify

From the lab folder, run the script against your work in `starter/`. It builds a fresh copy with both tools, checks the enforcer lines, the BOM imports, the tests, the configuration cache, the catalogue and both SBOMs. It takes about 25 seconds once both wrappers have downloaded their tools.

```console
$ cd ..
$ ./verify.sh
[PASS] Java 25 (25.0.5.1)
[PASS] ./mvnw verify in a clean copy: BUILD SUCCESS in 5 s
[PASS] enforcer: 5 rules passed (Java 25, Maven 3.9+, dependency convergence, upper bounds, banned dependencies)
[PASS] pom.xml imports both BOMs (scope import): tools.jackson:jackson-bom, org.junit:junit-bom
[PASS] Maven ran 8 tests in 3 test classes, 0 failed
[PASS] Maven SBOM order-cli/target/bom.json: order-rules plus com.fasterxml.jackson.core:jackson-annotations:2.21 tools.jackson.core:jackson-core:3.1.9 tools.jackson.core:jackson-databind:3.1.9, no test libraries (aggregate in target/bom.json)
[PASS] ./gradlew build cyclonedxBom in a clean copy: BUILD SUCCESSFUL in 6 s (16 actionable tasks: 6 executed, 10 from cache), configuration cache entry stored
[PASS] second Gradle run: configuration cache entry reused, 16 actionable tasks: 16 up-to-date
[PASS] Gradle ran 8 tests in 3 test classes, 0 failed, the same count as Maven
[PASS] version catalogue: every version in gradle/libs.versions.toml, 0 hard-coded in the 4 build scripts
[PASS] Gradle SBOM build/reports/cyclonedx/bom.json: order-cli, order-rules plus com.fasterxml.jackson.core:jackson-annotations:2.21 tools.jackson.core:jackson-core:3.1.9 tools.jackson.core:jackson-databind:3.1.9, no test libraries
[PASS] both SBOMs list the same 3 third-party jars
PASS
```

This is a real run of `./verify.sh solution`. In the clean copy Gradle took 10 of its 16 tasks from the build cache and ran only 6, because tasks with the same inputs had run before on this machine: the build cache works across clones and `clean`. The first `./gradlew` run after you edit a build script compiles the Kotlin scripts, so the script runs `./gradlew help` once before it measures. In PowerShell 7, `pwsh ./verify.ps1` prints the same lines; the logs of the last run are in `starter/target/verify-maven.log` and `starter/target/verify-gradle.log`.

## If it fails

### Maven: "'dependencies.dependency.version' for ... is missing" after step 2

The import is in the wrong place or has the wrong shape. BOM imports belong in the parent's `<dependencyManagement><dependencies>`, not in `<dependencies>`, and need both `<type>pom</type>` and `<scope>import</scope>`: without the type, Maven looks for a jar called `jackson-bom`. AssertJ is managed with a plain entry, `org.assertj:assertj-core` with `${assertj.version}`.

### Gradle: "Script compilation error ... Unresolved reference 'databind'"

A build script uses an alias that `gradle/libs.versions.toml` does not define, here `jackson-databind`. Check the spelling and the section (`[libraries]`, not `[versions]`), and remember that dashes become dots: `junit-platform-launcher` is `libs.junit.platform.launcher`. Gradle regenerates the accessors on the next run.

### Gradle: the second run prints "Configuration cache entry stored" again instead of "reused"

Gradle prints the reason one line earlier, for example `configuration cache cannot be reused because system property 'platform.random.idempotence.check.rate' has changed`. That one appears once after the Kotlin build scripts were compiled in the same build; run the build a third time and the entry is reused. If a file or an environment variable that a script reads changes between runs, every run stores a new entry: read such values lazily, through providers.

### Gradle cannot find a Java installation that matches languageVersion 25

The toolchain asks for JDK 25 and Gradle found none: it looks at `JAVA_HOME`, the JDK that runs Gradle and the usual install folders, and this build configures no toolchain download. Install JDK 25 (with SDKMAN!, `sdk install java` with an identifier from `sdk list java`), or name its folder in `gradle.properties` with `org.gradle.java.installations.paths=/path/to/jdk-25`.

### The Gradle SBOM lists junit, assertj-core or byte-buddy

The `cyclonedxDirectBom` tasks still scan every resolvable configuration, which is the plugin's default. Set `includeConfigs = listOf("runtimeClasspath")` on every `CyclonedxDirectTask`, in the `subprojects` block of the root script, and run `./gradlew cyclonedxBom` again.

## Clean up

This lab started no containers, so there is nothing to stop. Delete the build output in `starter/`: `./mvnw -q clean` removes `target/` in all three folders, and `rm -rf build */build .gradle` removes Gradle's output, about 7 MB, most of it the `order-cli` distribution archives. Stop the Gradle daemon with `./gradlew --stop`; it would otherwise stay in memory for up to three hours. Keep `~/.m2` and `~/.gradle`: the wrapper distributions (11 MB and 148 MB unpacked) and the caches speed up every later lab.

## Reflection

A colleague proposes moving every Rasoi Rush service to Gradle because the build cache served 10 of the 16 tasks of a clean build. What would you measure first on a real service, and which part of the Maven build in this lab would you want to keep, whichever tool wins?
