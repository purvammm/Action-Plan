// Lesson 9.5 · Test strategy
export default {
  id: 'l9-5',
  num: '9.5',
  title: 'Test strategy',
  minutes: 60,
  label: 'Core',
  prereqs: ['l9-1', 'l9-3', 'l1-8'],
  simple:
    'A test strategy decides which kinds of test you write, where each one runs, and how you know they are good enough. Coverage tells you which code your tests ran, not whether they would notice a bug; mutation testing plants small bugs and counts how many your tests catch. A test that sometimes fails for no reason is worse than none, so find its hidden dependency on time, order or speed and remove it.',
  analogy: {
    text:
      'A Rasoi Rush store manager checks quality at several levels. Every crate is scanned at the door, which is cheap and catches most problems. Every evening a few complete orders are packed and inspected, which costs more and catches mistakes between stations. Once a month a mystery shopper orders from the app, the most expensive check of all. To find out whether the checks work, a supervisor sometimes slips a wrong item into a crate on purpose and sees who notices.',
    limit:
      'It breaks at repetition: a mystery shopper\'s visit is a one-off, whereas a test must give the same result every time it runs, and one that does not is a broken instrument, not a mildly useful one.',
  },
  how: `#### Pyramid, trophy, and the shape that fits a service

The *test pyramid* says: many fast unit tests, fewer integration tests and only a few end-to-end tests, because cost and flakiness grow towards the top. The *testing trophy* argues that most confidence per minute comes from integration tests that exercise several units with real collaborators, standing on static analysis and some unit tests. For microservices, a "honeycomb" with integration tests in the middle is another common picture. All three are heuristics. For a Spring Boot service the risks are concrete, and each maps to a level from this module: rules and calculations (unit tests, lesson 9.1), request mapping, JSON and queries (slices, 9.2), SQL, migrations and broker behaviour (Testcontainers, 9.3), and agreements with other services (contracts and WireMock, 9.4). Add a handful of end-to-end smoke tests for the order flow, and decide the proportions by where the bugs are, not by the picture.

{{diagram:l9-5-shapes}}

#### Surefire and Failsafe

Maven runs two test plugins in different phases. **Surefire** runs in \`test\` and picks up \`Test*\`, \`*Test\`, \`*Tests\` and \`*TestCase\` classes. **Failsafe** runs in \`integration-test\`, after \`package\`, and picks up \`IT*\`, \`*IT\` and \`*ITCase\`; its \`verify\` goal fails the build only after \`post-integration-test\`, so anything started for the tests is shut down first. Boot's parent configures Failsafe's goals but does not activate the plugin: you declare it in \`<build><plugins>\`. A sensible split for \`order-service\` is unit and slice tests in Surefire, and tests that need containers or a running server as \`*IT\` in Failsafe, so a red unit test stops the build in seconds. Useful switches: \`-DskipITs\`, \`-Dtest=...\`, \`-Dit.test=...\`, and \`testFailureIgnore\` when you want Failsafe to run even if Surefire failed, as the recorded run does.

{{diagram:l9-5-lifecycle}}

#### JaCoCo: a signal, not a target

JaCoCo 0.8.16 measures coverage with a Java agent: \`prepare-agent\` puts \`-javaagent:...org.jacoco.agent-0.8.16-runtime.jar=destfile=target/jacoco.exec\` into the \`argLine\` property, the tests write execution data, and \`report\` turns it into HTML, XML and CSV under \`target/site/jacoco\`. Boot's parent does not manage JaCoCo, so declare its version. It counts instructions, branches, lines, complexity, methods and classes; the \`check\` goal can fail the build below a ratio, for example a \`BUNDLE\` rule with \`BRANCH\` \`COVEREDRATIO\` minimum \`0.80\`. Two details matter. Branch coverage is stricter than line coverage: the weak suite in the recorded run covers every line of \`DeliveryPromise\` but only 3 of 4 branches. And \`prepare-agent\` *appends* to \`jacoco.exec\` by default, so a report can include data from an earlier run unless you clean first. Use coverage to find code no test runs; a high number proves nothing about assertions.

#### PIT: do the tests notice a bug?

PIT 1.31.1 (with \`pitest-junit5-plugin\` 1.2.3, which runs JUnit 6 tests in the recorded run) changes the compiled bytecode in small ways, one *mutant* at a time: \`>=\` becomes \`>\` (conditionals boundary), a condition is negated, a return value is replaced by \`null\` or \`0\`, a void call is removed. For each mutant it runs only the tests that cover that line. A failing test *kills* the mutant; if all pass, the mutant *survives*, and a surviving mutant is a bug your suite would ship. The *mutation score* is killed over all mutants; *test strength* is killed over covered mutants. Run it with \`./mvnw test-compile org.pitest:pitest-maven:mutationCoverage\`, narrow it with \`targetClasses\` and \`targetTests\`, set \`mutationThreshold\` to fail the build, and use \`withHistory\` for incremental runs. The recorded weak suite has 100% line coverage and a score of 55%: five boundary mutants survived, such as "changed conditional boundary" on \`subtotal.compareTo(FREE_FROM) >= 0\`. The boundary rows of the strong suite kill all 11. PIT is slow on large code bases, so run it on the domain module, in CI on changed code or nightly; the lab asks for 70% or more there.

#### Flaky tests: causes and cures

A *flaky* test passes and fails on the same code. Each cause is a hidden dependency:

| Cause | Typical code | Cure |
|---|---|---|
| Shared mutable state, test order | a static counter or cache, a dirty cached context | fresh state per test; reproduce with \`MethodOrderer.Random\` and a fixed seed |
| Wall clock and time zone | \`ZoneId.systemDefault()\`, \`Instant.now()\` | an injected \`Clock\` and an explicit store zone; \`@DefaultTimeZone\` (JUnit 6.1) only to pin a test |
| Timing | \`Thread.sleep(500)\` before checking async work | Awaitility: poll until the condition holds, with a ceiling |
| Fixed ports, shared databases | \`localhost:5432\`, a staging schema | random ports, a container per build |
| Collections without order | asserting a \`HashMap\` iteration order | sort, or \`containsExactlyInAnyOrder\` |

The recorded run shows three of them on a "busy CI agent": a static order counter that only works when one test runs first (seed \`271828182845\`), a slip printed in the machine's zone ("14:00" in UTC instead of "19:30"), and a 500 ms sleep that was enough for a 300 ms SMS gateway but not for an 800 ms one. Each fixed twin passed on both machines. Awaitility 4.3.0 (managed by Boot) polls every 100 ms and gives up after 10 seconds by default; \`await().atMost(Duration.ofSeconds(5)).untilAsserted(...)\` waits only as long as needed. Treat a flaky test as a bug with an owner: quarantine it if it blocks others, fix the cause, and avoid automatic reruns (\`surefire.rerunFailingTestsCount\`) except as a temporary, visible measure.`,
  diagrams: [
    {
      id: 'l9-5-shapes',
      type: 'raw',
      title: 'Test pyramid and testing trophy',
      desc:
        'Two shapes side by side. The pyramid on the left has a wide base of unit tests, a narrower band of integration tests with slices and containers, and a narrow top of end-to-end tests. The trophy on the right stands on static analysis, has a modest band of unit tests, its widest band is integration tests, and it has a narrow top of end-to-end tests.',
      svg: `<svg viewBox="0 0 600 270" xmlns="http://www.w3.org/2000/svg">
<text class="dg-text dg-strong" x="150" y="22" text-anchor="middle">Test pyramid</text>
<g class="dg-node dg-state"><rect class="dg-shape" x="105" y="40" width="90" height="40" rx="8"/></g>
<text class="dg-small" x="150" y="64" text-anchor="middle">end-to-end</text>
<g class="dg-node dg-box"><rect class="dg-shape" x="60" y="90" width="180" height="40" rx="8"/></g>
<text class="dg-small" x="150" y="114" text-anchor="middle">slices + containers</text>
<g class="dg-node dg-service"><rect class="dg-shape" x="15" y="140" width="270" height="40" rx="8"/></g>
<text class="dg-small" x="150" y="164" text-anchor="middle">unit tests: the most</text>
<text class="dg-small dg-muted" x="150" y="210" text-anchor="middle">cost and flakiness grow upwards</text>
<text class="dg-text dg-strong" x="450" y="22" text-anchor="middle">Testing trophy</text>
<g class="dg-node dg-state"><rect class="dg-shape" x="405" y="40" width="90" height="40" rx="8"/></g>
<text class="dg-small" x="450" y="64" text-anchor="middle">end-to-end</text>
<g class="dg-node dg-service"><rect class="dg-shape" x="315" y="90" width="270" height="40" rx="8"/></g>
<text class="dg-small" x="450" y="114" text-anchor="middle">integration: the most</text>
<g class="dg-node dg-box"><rect class="dg-shape" x="370" y="140" width="160" height="40" rx="8"/></g>
<text class="dg-small" x="450" y="164" text-anchor="middle">unit</text>
<g class="dg-node dg-note"><rect class="dg-shape" x="345" y="190" width="210" height="40" rx="8"/></g>
<text class="dg-small" x="450" y="214" text-anchor="middle">static analysis</text>
<text class="dg-small dg-muted" x="450" y="256" text-anchor="middle">confidence per minute peaks in the middle</text>
</svg>`,
    },
    {
      id: 'l9-5-lifecycle',
      type: 'layers',
      title: 'Where Surefire and Failsafe run in ./mvnw verify',
      desc:
        'The Maven phases in order: compile and test-compile; test, where Surefire runs the *Test classes; package; pre-integration-test, where anything the tests need is started; integration-test, where Failsafe runs the *IT classes and records failures; post-integration-test, where those things are stopped; and verify, where Failsafe fails the build if any integration test failed.',
      layers: [
        { label: 'compile, test-compile', kind: 'muted' },
        { label: 'test', sub: 'Surefire: *Test, *Tests, Test*, *TestCase (unit and slice tests)', kind: 'accent' },
        { label: 'package', sub: 'jar built (Boot repackages it)', kind: 'muted' },
        { label: 'pre-integration-test', sub: 'start what the ITs need', kind: 'box' },
        { label: 'integration-test', sub: 'Failsafe: *IT, IT*, *ITCase; failures recorded, build continues', kind: 'accent' },
        { label: 'post-integration-test', sub: 'stop it again', kind: 'box' },
        { label: 'verify', sub: 'Failsafe fails the build here', kind: 'danger' },
      ],
    },
  ],
  example: {
    intro:
      'Two runs. The first measures two test suites for the same `order-rules` domain module (the delivery fee and the 20-minute promise): JaCoCo coverage, then PIT mutation testing with a 70% threshold. The second runs one `order-dispatch` suite on two simulated machines, a developer laptop and a busy CI agent, which differ in time zone, the latency of a fake SMS gateway and the random seed for test order; each `Flaky*` class has a fixed twin.',
    tabs: [
      { label: 'Coverage versus mutation score', example: 'm09/l9-5/coverage-vs-mutation' },
      { label: 'Flaky tests on two machines', example: 'm09/l9-5/flaky-tests' },
    ],
    after:
      'In the first run, both suites reach 17 of 17 lines, so line coverage cannot tell them apart; branch coverage shows one gap in the weak suite, and PIT shows the real difference: 55% against 100%, with each survivor pointing at a boundary (`DeliveryFee.java:13`, the ₹199 rule; `DeliveryPromise.java:19` and `:22`, the 20- and 40-minute limits). The weak suite would also have passed a JaCoCo line-coverage gate of 100%. In the second run, everything is green on the laptop, so nobody notices. On the CI agent, the three `Flaky*` classes fail, each with a message that names its dependency: `"14:00"` is 19:30 IST printed in UTC, `000125` means another test ran first and used two numbers, and the empty list means 500 ms was not enough for an 800 ms gateway. Surefire failures did not stop Failsafe (`testFailureIgnore`), and the build failed at `failsafe:verify`, after the integration tests had finished.',
  },
  tryIt: [
    {
      id: 'l9-5-t1',
      type: 'predict',
      prompt:
        'A module reports 96% line coverage in JaCoCo and a 41% PIT mutation score. What is the most likely explanation?',
      options: [
        { text: 'The tests execute almost every line but assert too little, especially around boundaries, so most planted bugs go unnoticed.', correct: true, why: 'Exactly the weak suite\'s profile: full line coverage, 55%, survivors on every boundary. Coverage measures execution; mutants measure detection.' },
        { text: 'PIT is broken because it disagrees with JaCoCo.', correct: false, why: 'They measure different things. PIT reports its own line coverage too, and it can be 100% while the score is low.' },
        { text: 'The remaining 4% of lines hold 59% of the mutants.', correct: false, why: 'PIT reports mutants with no coverage separately; a 41% score with 96% coverage means mutants on covered lines survive.' },
        { text: 'The tests are too slow, so PIT times out.', correct: false, why: 'Timed-out mutants count as killed in PIT, which would raise the score, not lower it.' },
      ],
    },
    {
      id: 'l9-5-t2',
      type: 'fill',
      prompt: 'Replace the `Thread.sleep(500)` in the SMS test with an Awaitility wait that gives up after five seconds.',
      code: `notifier.orderDispatched("RR-PNQ-2027-000123");
await().___(Duration.ofSeconds(5))
       .___(() -> assertThat(notifier.sent()).containsExactly("RR-PNQ-2027-000123"));`,
      blanks: [['atMost'], ['untilAsserted']],
      why: '`atMost` sets the ceiling, not the wait: the recorded `SmsNotifierIT` passed with both a 300 ms and an 800 ms gateway, returning as soon as the assertion held. `untilAsserted` retries the AssertJ block until it stops throwing.',
    },
    {
      id: 'l9-5-t3',
      type: 'design',
      prompt:
        '`order-service`\'s `./mvnw verify` takes 11 minutes and developers have stopped running it before pushing. The lab target is under 4 minutes. Which plan do you propose first?',
      options: [
        { text: 'Measure first: count contexts built and the slowest test classes; then cut distinct Spring test configurations, move rule checks from `@SpringBootTest` to unit tests, start containers once per context, and keep container tests in Failsafe.', correct: true, why: 'Context starts and container starts dominate Spring suites. Fixing the causes shrinks the build without losing coverage, and the numbers show whether it worked.' },
        { text: 'Run PIT on every module in every build to raise quality.', correct: false, why: 'Mutation testing makes builds slower, not faster; run it on the domain module, incrementally or nightly.' },
        { text: 'Delete the slowest tests.', correct: false, why: 'The slowest tests are often the ones on real infrastructure that catch the worst bugs; make them cheaper instead.' },
        { text: 'Switch from Testcontainers to H2.', correct: false, why: 'Faster, but the suite then tests a different database (lesson 9.3), so bugs move to production.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Making a coverage percentage a goal ("90% lines or the build fails") and celebrating when it is met.',
      fix: 'Use coverage to find untested code and branch gaps. Judge test quality with mutation testing on the domain module and with the bugs your suite misses.',
    },
    {
      mistake: 'Naming container-backed tests `*Test`, so Surefire runs them with the unit tests and every build waits for Docker.',
      fix: 'Name them `*IT` and declare `maven-failsafe-plugin`; unit and slice tests then give feedback first, and `-DskipITs` stays available for quick local runs.',
    },
    {
      mistake: 'Running PIT on the whole multi-module service in every pull request and then turning it off because it is slow.',
      fix: 'Target the domain module (`targetClasses`), use `withHistory` for incremental analysis, and run the full analysis nightly. Set `mutationThreshold` where the score is meaningful.',
    },
    {
      mistake: 'Generating a JaCoCo report from a `target/jacoco.exec` left over from earlier runs.',
      fix: '`prepare-agent` appends by default. Run `clean`, delete the file, or set `append` to `false` before measuring.',
    },
    {
      mistake: 'Fixing a flaky test by raising `Thread.sleep` from 500 ms to 2 s, or by enabling automatic reruns.',
      fix: 'Wait for the condition with Awaitility, inject a `Clock`, remove shared static state, and keep reruns only as a visible, temporary measure while the cause is fixed.',
    },
  ],
  production:
    'A test strategy is visible in two numbers that product teams watch: build time and the rate of red builds that are not real failures. The lab\'s targets are typical: `./mvnw verify` for one service in under four minutes on a laptop, and a mutation score of 70% or more on the domain module. Measure before changing anything: Surefire and Failsafe reports give per-class times, and the context-cache log gives the number of contexts. In CI, run Surefire first so that a red unit test stops the pipeline early, run Failsafe with containers in parallel jobs if needed, and publish JaCoCo and PIT reports as build artefacts rather than gating on a raw coverage percentage. Track flaky tests explicitly: a flakiness dashboard or a "quarantine" tag with an owner and a deadline beats silent reruns, because every unexplained red build teaches people to ignore red builds. Reproducibility tools pay for themselves: log the random-order seed, run CI in UTC and at least once in IST if you print local times, and make timeouts in tests generous ceilings rather than delays. Finally, connect the strategy to incidents: when a bug reaches production, add the test at the lowest level that would have caught it, and ask which level of the suite should have.',
  deeper:
    'PIT works on bytecode, so a single source line can yield several mutants, and some are *equivalent*: no test can kill them because the behaviour does not change (for example a boundary mutant on a condition that never sees the boundary value). Arcmutate, the commercial extension from PIT\'s authors, adds more mutators and Git-aware analysis; the open-source `STRONGER` group adds more operators to the defaults. JaCoCo excludes code with an annotation whose simple name contains `Generated` and retention `CLASS` or `RUNTIME`, which is how code generated by Lombok can be kept out of reports. Failsafe uses the compiled classes, not the repackaged Boot jar, because Boot\'s parent sets `classesDirectory` to `${project.build.outputDirectory}`. JUnit\'s random orderers use `java.util.Random` with the configured seed; for two methods, small seeds such as 1 or 42 all give the same order, so prefer large seeds or let JUnit choose and log one at `CONFIG` level. JUnit 6.1\'s `@DefaultTimeZone` and `@DefaultLocale` set and restore the JVM defaults around a test and declare that the test touches them, so the parallel executor will not run it alongside tests that read them.',
  interview: {
    answer:
      'I shape the suite by where the risks are. Pricing and order rules get fast unit tests with boundary cases; controllers, JSON and queries get slice tests; SQL, migrations and Kafka run against Testcontainers in Failsafe; other services are covered by Pact contracts, PaySetu by WireMock, plus a few end-to-end smoke tests. I keep `./mvnw verify` under about four minutes by limiting Spring context configurations and starting containers once. I use JaCoCo only to find untested code, because full line coverage can coexist with weak assertions; PIT on the domain module tells me whether tests catch planted bugs, and I aim for 70% or more. Flaky tests get an owner and a root cause: shared state, time zones or sleeps, fixed with fresh state, an injected `Clock` and Awaitility.',
    followUps: [
      {
        q: 'What is the difference between line coverage and mutation score?',
        a: 'Coverage counts code the tests executed. Mutation score counts planted bugs the tests detected. In my example both suites covered 17 of 17 lines, but one killed 6 of 11 mutants and the other all 11.',
      },
      {
        q: 'How do you handle a test that fails once in fifty runs?',
        a: 'Reproduce it: run with a random method order and a logged seed, in UTC and IST, under load. Then remove the hidden dependency, such as a static, the wall clock or a sleep. Until it is fixed, quarantine it with an owner rather than retrying silently.',
      },
    ],
  },
  recall: {
    line: 'Shape the suite by risk; Surefire *Test before package, Failsafe *IT after it; coverage finds untested code, PIT measures whether tests notice bugs; flaky = hidden dependency on order, time or timing.',
    cards: [
      { front: 'Which classes do Surefire and Failsafe run by default, and in which phases?', back: 'Surefire: `Test*`, `*Test`, `*Tests`, `*TestCase` in `test`. Failsafe: `IT*`, `*IT`, `*ITCase` in `integration-test`, and it fails the build in `verify`, after `post-integration-test`.' },
      { front: 'What is a surviving mutant in PIT?', back: 'A small change to the bytecode, such as `>=` turned into `>`, that no test detected. It marks behaviour your suite would let a bug change, usually a missing boundary case or a weak assertion.' },
      { front: 'What are Awaitility\'s defaults?', back: 'It polls every 100 ms and gives up after 10 seconds. `atMost` lowers or raises the ceiling; the wait ends as soon as the condition holds.' },
      { front: 'Name three common causes of flaky tests and their cures.', back: 'Shared static state or order dependence (fresh state per test), the wall clock or default time zone (injected `Clock`, explicit zone), and fixed sleeps for async work (Awaitility). Fixed ports and shared databases are two more.' },
    ],
  },
  quick: [
    {
      id: 'l9-5-q1',
      type: 'single',
      prompt: 'Why does Failsafe fail the build in `verify` rather than in `integration-test`?',
      options: [
        { text: 'So that `post-integration-test` can stop whatever the tests needed before the build fails.', correct: true, why: 'Failing during `integration-test` would skip the clean-up phase and leave servers or containers running.' },
        { text: 'Because integration tests are optional and only warn.', correct: false, why: 'They fail the build, one phase later.' },
        { text: 'Because Failsafe runs after `install`.', correct: false, why: '`verify` comes before `install`, so a failing integration test never reaches the local repository.' },
      ],
    },
    {
      id: 'l9-5-q2',
      type: 'multi',
      prompt: 'Which changes remove the flakiness in the recorded `Flaky*` classes? Select all that apply.',
      options: [
        { text: 'Create the order-number counter per test instead of using a static one', correct: true, why: '`OrderNumbersTest` passes in any order because each test gets a new `OrderNumbers(123)`.' },
        { text: 'Format the slip with the store\'s zone, `Asia/Kolkata`, passed in explicitly', correct: true, why: '`DispatchSlipTest` prints 19:30 whatever the machine\'s zone.' },
        { text: 'Replace the 500 ms sleep with an Awaitility condition', correct: true, why: '`SmsNotifierIT` passed with both gateway latencies.' },
        { text: 'Increase the sleep to 900 ms', correct: false, why: 'It passes on this CI agent until the gateway is slower again, and it makes every run slower.' },
      ],
    },
    {
      id: 'l9-5-q3',
      type: 'short',
      prompt: 'Which PIT parameter makes the build fail when the mutation score is below a percentage?',
      accept: ['mutationThreshold', '<mutationThreshold>', '/^<?mutationThreshold>?$/i'],
      answer: '`mutationThreshold` (for example `<mutationThreshold>70</mutationThreshold>`)',
      why: 'The recorded weak suite failed with "Mutation score of 55 is below threshold of 70"; `coverageThreshold` and `testStrengthThreshold` gate the other two numbers.',
    },
  ],
  refs: [
    { title: 'PIT: Maven quick start and mutators', url: 'https://pitest.org/quickstart/maven/' },
    { title: 'JaCoCo Maven plugin documentation', url: 'https://www.jacoco.org/jacoco/trunk/doc/maven.html' },
    { title: 'Maven Failsafe Plugin', url: 'https://maven.apache.org/surefire/maven-failsafe-plugin/' },
  ],
};
