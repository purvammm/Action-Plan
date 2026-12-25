// Lesson 1.1 · The JDK and workflow on WSL 2
export default {
  id: 'l1-1',
  num: '1.1',
  title: 'The JDK and workflow on WSL 2',
  minutes: 60,
  label: 'Core',
  prereqs: [],
  simple:
    'The JDK is the toolbox that compiles and runs Java, and a new version ships every six months. Every two years one version becomes a long-term support (LTS) release that companies standardise on: Java 25 now, Java 29 next. On Windows you get the smoothest workflow by running the JDK, your code and Docker inside WSL 2, a real Linux system that sits next to Windows.',
  analogy: {
    text:
      'Think of JDK releases as Indian Railways timetables. A new timetable comes out on a fixed date every six months whether or not your train changed, and once every few timetables the railway declares one the "standard" edition that stations keep using for years. You plan your journeys on the standard edition and read the newer timetables to see which trains are coming.',
    limit:
      'The analogy fails on compatibility: an old train ticket does not work on a new timetable, but Java bytecode compiled for Java 17 still runs on a Java 25 JVM.',
  },
  how: `#### The release train and LTS

OpenJDK ships a feature release every March and September. Since Java 17 (2021), every fourth release is designated LTS by the major vendors, so LTS versions arrive every two years: 17 (2021), 21 (2023), 25 (September 2025) and, next, 29 (planned for September 2027). In between come non-LTS releases such as 26 (March 2026) and 27 (September 2026), each supported only until the next one ships. JDK 28 is due in March 2027.

Product teams pick the newest LTS their libraries support and stay on it for years, upgrading to the next LTS deliberately. Spring Boot 4.2 supports Java 17 up to and including 27, so a Boot 4 service on Java 25 is the mainstream choice for 2027. Use the non-LTS releases to try features early, not to run production.

#### Distributions: one codebase, many builds

"OpenJDK" is the source code. Vendors build, test and patch it: Eclipse Temurin (Adoptium), Amazon Corretto, Azul Zulu, Microsoft Build of OpenJDK, Red Hat, and Oracle JDK. They pass the same compatibility tests, so your code behaves the same; what differs is the licence, the update schedule and the support offer. For learning and most companies, Temurin is the safe default. Oracle JDK 25 is free to use under the Oracle No-Fee Terms and Conditions until September 2028, after which its updates move to a different licence; check the terms before you pick it for work. The build sandbox for this course runs Amazon Corretto 25.0.5, which is why the recorded outputs say "Amazon.com Inc.".

#### SDKMAN!, jshell and source-file launch

On Linux, macOS and WSL 2, **SDKMAN!** installs and switches JDKs, Maven and Gradle per user, without administrator rights. You keep 25 as the default and add 27 for preview experiments.

| Tool | What it is for |
|---|---|
| \`sdk install java 25.0.5.1+2-tem\` | Install Temurin 25 (pick the exact identifier from \`sdk list java\`) |
| \`sdk use java 27.0.1.1+4-tem\` | Switch the current shell only |
| \`jshell\` | An interactive Java prompt (REPL) for trying an API in seconds |
| \`java Main.java\` | Source-file launch: compile in memory and run, no \`javac\`, no build tool |
| \`--enable-preview\` | Unlock preview language and API features of exactly this release |

Source-file launch (JEP 330) became much more useful in JDK 22 with JEP 458: \`java Main.java\` now also compiles other source files that \`Main\` refers to, so a small program can span several files. Most examples in this module run that way.

#### Preview features

A *preview feature* is complete but not yet permanent; it may change before it becomes final. It is switched off unless you compile and run with \`--enable-preview\` and, for source launch, \`--source <release>\`. Class files compiled with preview features run only on that exact JDK version. Never ship preview features to production. In this course every preview feature carries the label **Preview in JDK 27** with the command that runs it, for example \`java --enable-preview --source 27 Fanout.java\`.

#### The WSL 2 workflow on Windows 11

WSL 2 runs a real Linux kernel in a lightweight virtual machine. The rules that save hours:

1. Keep code in the Linux file system (\`~/rasoi-rush\`), not under \`/mnt/c/...\`. Builds that touch thousands of files are many times slower across the Windows boundary, and file watchers miss changes.
2. Install the JDK, Maven and Gradle inside WSL with SDKMAN!. Windows JDKs on your \`PATH\` are not visible to Linux processes, and you do not need them.
3. Use Docker Desktop with the WSL 2 back end, or Docker Engine installed inside WSL. Check with \`docker run hello-world\` inside WSL.
4. Cap WSL's memory in \`%UserProfile%\\.wslconfig\` (for example \`memory=10GB\` on a 16 GB laptop) so a large build cannot starve Windows.
5. Open the project with IntelliJ IDEA (its WSL support) or VS Code with the WSL extension, so the editor, the debugger and the terminal all run against the Linux side.

{{diagram:l1-1-wsl}}

#### Debugger skills that pay off

Most bugs in later modules are faster to find in a debugger than with print statements: conditional breakpoints (stop only when \`orderId.equals("RR-PNQ-2027-000123")\`), "evaluate expression" to call a method on a paused object, exception breakpoints that stop where an exception is thrown rather than where it is logged, and the thread view, which you will need in lesson 1.6. A remote JVM can be debugged with \`-agentlib:jdwp=transport=dt_socket,server=y,suspend=n,address=*:5005\`, which is how you attach to a service running in Docker. Never enable it on a production machine: anyone who reaches the port can run code in your JVM.`,
  diagrams: [
    {
      id: 'l1-1-wsl',
      type: 'flow',
      title: 'Where each tool runs on Windows 11 with WSL 2',
      desc:
        'Windows 11 runs the IDE window and Docker Desktop. Inside WSL 2, an Ubuntu system holds the code in the Linux file system, the JDK installed with SDKMAN!, Maven and Gradle wrappers, and the Docker engine used by the WSL 2 back end. The IDE connects to WSL to edit, build and debug, and containers such as PostgreSQL run in the same Linux VM.',
      cols: 4,
      rows: 2,
      nodes: [
        { id: 'ide', label: 'IntelliJ IDEA or VS Code', sub: 'window on Windows', kind: 'box', at: [0, 0] },
        { id: 'dd', label: 'Docker Desktop', sub: 'WSL 2 back end', kind: 'external', at: [0, 1] },
        { id: 'code', label: '~/rasoi-rush', sub: 'Linux file system', kind: 'store', at: [1, 0] },
        { id: 'jdk', label: 'JDK 25 via SDKMAN!', sub: './mvnw, ./gradlew', kind: 'service', at: [2, 0] },
        { id: 'engine', label: 'Docker engine', sub: 'inside WSL', kind: 'service', at: [2, 1] },
        { id: 'pg', label: 'PostgreSQL 19', sub: 'container', kind: 'store', at: [3, 1] },
        { id: 'app', label: 'Your service', sub: 'java -jar', kind: 'service', at: [3, 0] },
      ],
      edges: [
        { from: 'ide', to: 'code', label: 'edit over WSL', style: 'call' },
        { from: 'code', to: 'jdk', label: 'build', style: 'call' },
        { from: 'jdk', to: 'app', label: 'run', style: 'call' },
        { from: 'dd', to: 'engine', label: 'manages', style: 'line' },
        { from: 'engine', to: 'pg', label: 'runs', style: 'call' },
        { from: 'app', to: 'pg', label: 'JDBC', style: 'call' },
      ],
      groups: [{ label: 'WSL 2 (Ubuntu)', from: [1, 0], to: [3, 1] }],
    },
  ],
  example: {
    intro:
      'Three checks you will run on every new machine or CI runner: which JDK is this, can I run a small multi-file program without a build tool, and what happens when I use a preview feature. All three were run for real; the last one also on JDK 27.',
    tabs: [
      { label: 'Which JDK is this?', example: 'm01/l1-1/jdk-facts' },
      { label: 'Multi-file source launch', example: 'm01/l1-1/multi-file' },
      { label: 'Preview on JDK 25', example: 'm01/l1-1/preview' },
      { label: 'Preview in JDK 27', example: 'm01/l1-1/preview-27' },
      {
        label: 'Set up WSL 2 (Windows)',
        illustrative: true,
        why: 'Needs Windows 11; the course build environment is Linux, so these commands were not run here.',
        code: {
          lang: 'powershell',
          title: 'PowerShell (as administrator), then the Ubuntu shell',
          code: `PS> wsl --install -d Ubuntu-24.04
PS> notepad $env:UserProfile\\.wslconfig    # [wsl2] then memory=10GB, processors=6
PS> wsl --shutdown

# inside Ubuntu (WSL)
$ curl -s "https://get.sdkman.io" | bash
$ sdk install java 25.0.5.1+2-tem
$ mkdir -p ~/rasoi-rush && cd ~/rasoi-rush
$ docker run --rm hello-world`,
        },
      },
    ],
    after:
      'Notice three things. The first program reports feature release 25 and the vendor, which is what you paste into a bug report. The second ran two source files with one command and no `javac`. The third failed on JDK 25 until you added `--enable-preview --source 25`, and the same code needed `--source 27` on JDK 27: preview features are tied to one exact release, which is exactly why they never belong in production code.',
  },
  tryIt: [
    {
      id: 'l1-1-t1',
      type: 'predict',
      prompt: 'A teammate compiles `Fanout.java`, which uses `StructuredTaskScope` (Preview in JDK 27), with `javac --release 27 --enable-preview` and ships the class file to a server running JDK 28. What happens when the server runs it?',
      options: [
        { text: 'It runs normally, because newer JVMs run older class files.', correct: false, why: 'That rule holds for normal class files. Class files that use preview features are marked as such and run only on the exact release they were compiled for.' },
        { text: 'The JVM refuses to load the class with an `UnsupportedClassVersionError` about preview features.', correct: true, why: 'Right. A class compiled with preview features of Java 27 is tied to Java 27; JDK 28 rejects it, even if the feature became final in 28.' },
        { text: 'It runs, but prints a warning about preview features.', correct: false, why: 'The warning appears at compile time on the matching release, not as a way to run on other releases.' },
        { text: 'It runs only if the server also passes `--enable-preview`.', correct: false, why: '`--enable-preview` must be passed, but it is not enough: the release must match exactly as well.' },
      ],
    },
    {
      id: 'l1-1-t2',
      type: 'command',
      prompt: 'Write the command that runs the single-file program `Fanout.java` on JDK 27 with its preview features enabled, without compiling it first.',
      accept: ['/^java\\s+--enable-preview\\s+--source\\s+27\\s+Fanout\\.java$/', '/^java\\s+--source\\s+27\\s+--enable-preview\\s+Fanout\\.java$/'],
      answer: '`java --enable-preview --source 27 Fanout.java`',
      why: 'Source-file launch needs both flags for preview code: `--enable-preview` unlocks the features and `--source 27` tells the in-memory compiler which release the source targets.',
    },
    {
      id: 'l1-1-t3',
      type: 'single',
      prompt: 'Builds of `~/rasoi-rush` are fast, but a colleague who cloned the repository into `/mnt/c/Users/rohan/rasoi-rush` sees `./mvnw verify` take five times longer and the IDE miss file changes. What is the fix?',
      options: [
        { text: 'Give WSL more memory in `.wslconfig`.', correct: false, why: 'Memory is not the bottleneck; every file access crosses the Windows/Linux boundary, which is slow regardless of memory.' },
        { text: 'Move the clone into the Linux file system, for example `~/rasoi-rush`, and open it from there.', correct: true, why: 'Right. Code under `/mnt/c` goes through a translation layer for every file operation and file-change notifications do not cross it reliably.' },
        { text: 'Install a Windows JDK and run Maven from PowerShell instead.', correct: false, why: 'That works, but you lose the Linux toolchain, Docker integration and the scripts the labs use. The fix is the file location.' },
        { text: 'Turn off the antivirus scanner.', correct: false, why: 'Never disable security tooling to fix a workflow problem; the slowdown comes from the cross-system file access.' },
      ],
    },
  ],
  mistakes: [
    { mistake: 'Running production on a non-LTS release such as 27 because it is "the latest".', fix: 'Use the newest LTS your frameworks support (Java 25 today) and try non-LTS releases in side projects. A non-LTS release stops getting updates six months later.' },
    { mistake: 'Keeping the project under `/mnt/c` in WSL 2 and blaming Maven or the IDE for slow builds.', fix: 'Clone into the Linux file system (`~/...`) and open it with the IDE\'s WSL support.' },
    { mistake: 'Leaving preview features (`--enable-preview`) in a service\'s build to use a nice new API.', fix: 'Keep preview code in experiments. Preview class files run only on one exact JDK release, so the next JDK upgrade breaks the service.' },
    { mistake: 'Having two JDKs on the `PATH` (one from the IDE, one from the system) and getting "class file version" errors.', fix: 'Pin the JDK per project: `sdk env` with a `.sdkmanrc`, the Maven enforcer rule `requireJavaVersion` (lesson 1.8), or a Gradle toolchain (lesson 1.9).' },
    { mistake: 'Opening a remote debug port (`jdwp`) on a shared or production machine.', fix: 'Only debug locally or in a private test environment, bind to localhost, and remove the flag afterwards: JDWP lets anyone who connects run code in the JVM.' },
  ],
  production:
    'Teams standardise the JDK the same way they standardise a database version. The base image (`eclipse-temurin:25-jre` or a distroless Java 25 image), the CI runners and the developers\' machines all use the same feature release, and the build enforces it, so "works on my machine" cannot mean "compiled on 27, deployed on 25". Upgrades from one LTS to the next are planned projects: the team reads the release notes for removed APIs and changed defaults (for example G1 becoming the default collector in all environments from JDK 27), runs the full test suite and a load test on the new JDK, and then switches the base image. Security patch releases (25.0.5, 25.0.6, ...) are rolled out quickly and routinely, usually by rebuilding images weekly. The licence matters too: a company that standardises on Oracle JDK must track Oracle\'s terms for each update, which is why many standardise on Temurin or Corretto instead.',
  deeper:
    'The JVM checks a class file\'s major version: Java 25 is 69 and Java 27 is 71. Preview class files additionally set the minor version to 0xFFFF, which is how the JVM knows to demand `--enable-preview` and the exact major version. Source-file launch compiles into memory with the `--release` of the running JDK unless you pass `--source`; that is why `java --source 25` on JDK 27 compiles against the Java 25 API. `jshell` keeps a running snippet history you can save with `/save` and reload with `/open`, which makes it handy for quick API experiments while preparing for interviews. On WSL 2, `localhost` forwarding lets a browser on Windows reach a service listening inside WSL, but services binding only to `127.0.0.1` inside a container are not reachable from the WSL host: publish the port with Docker instead.',
  interview: {
    answer:
      'I run Java 25, the current LTS, for anything that goes to production, because LTS releases get years of updates and Spring Boot 4.2 supports it; Java 29 is the next LTS, due in September 2027. Non-LTS releases like 27 are for trying features early. Distributions such as Temurin, Corretto and Oracle JDK are builds of the same OpenJDK code, so behaviour is the same and the choice is about licence and support. Preview features need `--enable-preview` and are tied to one exact release, so I keep them out of services. On Windows I work inside WSL 2 with the code in the Linux file system, the JDK from SDKMAN!, and Docker on the WSL back end, which keeps my laptop identical to CI.',
    followUps: [
      { q: 'Why not always use the latest JDK?', a: 'A non-LTS release stops getting public updates when the next one ships six months later, and frameworks certify against LTS first. Upgrading LTS to LTS every two years is a planned, tested change.' },
      { q: 'How do you make sure the whole team builds with the same JDK?', a: 'Pin it in the build: a Maven enforcer `requireJavaVersion` rule or a Gradle toolchain, the same version in the CI image and the base container image, and `.sdkmanrc` for local machines.' },
    ],
  },
  recall: {
    line: 'Java 25 is the LTS (next: 29 in 2027); non-LTS releases every six months; preview features need --enable-preview and one exact release; on Windows, code lives in WSL 2\'s Linux file system.',
    cards: [
      { front: 'Which Java releases are LTS around 2026, and when is the next one?', back: '17, 21 and 25 (September 2025). The next LTS is Java 29, planned for September 2027.' },
      { front: 'What two flags does source-file launch need to run preview code on JDK 27?', back: '`--enable-preview --source 27`, as in `java --enable-preview --source 27 Fanout.java`.' },
      { front: 'Why keep code in `~/project` rather than `/mnt/c/...` on WSL 2?', back: 'Every file operation under `/mnt/c` crosses the Windows/Linux boundary, which makes builds much slower and breaks file-change notifications.' },
    ],
  },
  quick: [
    {
      id: 'l1-1-q1',
      type: 'single',
      prompt: 'Which statement about OpenJDK distributions is correct?',
      options: [
        { text: 'Temurin, Corretto and Oracle JDK are builds of the same OpenJDK code and pass the same compatibility tests.', correct: true, why: 'Yes. They differ in licence, update schedule and support, not in language or API behaviour.' },
        { text: 'Only Oracle JDK can run Spring Boot in production.', correct: false, why: 'Spring Boot runs on any compliant JDK; most teams use Temurin or Corretto.' },
        { text: 'Corretto is a fork with extra language features.', correct: false, why: 'Vendors backport fixes, not language features; the language is defined by the Java SE specification.' },
      ],
    },
    {
      id: 'l1-1-q2',
      type: 'multi',
      prompt: 'Which are good reasons to install the JDK inside WSL 2 rather than on Windows? Select all that apply.',
      options: [
        { text: 'Builds and tests run on the same Linux toolchain as CI and containers.', correct: true, why: 'The same shell scripts, file permissions and paths behave identically.' },
        { text: 'Docker on the WSL 2 back end and Testcontainers work without extra configuration.', correct: true, why: 'They share the Linux VM, so the Docker socket and networking line up.' },
        { text: 'Java runs faster on Linux than on Windows in every case.', correct: false, why: 'There is no such general rule; the gain comes from file-system access and tool consistency.' },
        { text: 'You avoid slow cross-system file access when the code also lives in WSL.', correct: true, why: 'Code, JDK and build all on the Linux side avoid the `/mnt/c` translation layer.' },
      ],
    },
    {
      id: 'l1-1-q3',
      type: 'short',
      prompt: 'Which JDK feature release number is the current LTS used throughout this course?',
      accept: ['25', 'java 25', 'jdk 25', '/^(java|jdk)?\\s*25( lts)?$/i'],
      answer: 'Java 25 (LTS since September 2025).',
      why: 'Java 25 is the LTS that Spring Boot 4.2 projects standardise on; JDK 27 is only for preview demos in this course.',
    },
  ],
  refs: [
    { title: 'OpenJDK: JDK 25 project page', url: 'https://openjdk.org/projects/jdk/25/' },
    { title: 'JEP 458: Launch Multi-File Source-Code Programs', url: 'https://openjdk.org/jeps/458' },
    { title: 'Microsoft Learn: Set up a WSL development environment', url: 'https://learn.microsoft.com/en-us/windows/wsl/setup/environment' },
  ],
};
