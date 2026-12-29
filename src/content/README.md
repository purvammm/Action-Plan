# Content authoring guide

This folder holds all course content as plain data in ES modules. The build
(`node tools/build.mjs`) validates it, renders Markdown and diagrams, pulls in
recorded example output, and inlines everything into
`spring-boot-microservices-course.html`. Never edit the generated HTML.

Read this whole file before writing. Then read the calibration lesson, **1.3
Collections and generics** in `modules/m01.mjs`, and match its depth, tone and
structure. The full course brief is the prompt
`prompts/01-java-spring-boot-microservices.md` on this repository's
`skill-course-prompts` branch (sections A1 to A13 and B4 to B8).

## 1. Files and ownership

| File | Contents |
|---|---|
| `course.mjs` | Identity, phases, paces, scenario (owned by the lead) |
| `modules/mNN.mjs` | One module: intro, objectives, lessons, quiz, closing session, summary, cheat sheets, references |
| `labs/mNN.mjs` | The module's lab pages and, for checkpoint modules, the checkpoint practical |
| `interview/q-<category>.mjs` | Interview questions, one array per category |
| `interview/drills.mjs`, `interview/certs.mjs` | Scenario drills, design exercises, mock formats, rubric; certification pages |
| `reference/glossary.mjs`, `reference/pages.mjs`, `reference/sources.mjs`, `reference/cheatsheets.mjs` | Glossary, extra pages, versions and sources, cross-module cheat sheets |
| `projects.mjs` | Portfolio projects P1 to P4 |
| `../../examples/mNN/<lesson-id>/<name>/` | Runnable worked examples with recorded output |

Only edit the files you were asked to own. Validate your module alone with
`node tools/build.mjs --only m06` (errors about other modules are not yours).

## 2. Voice and language

- Write like a senior colleague in a code review: precise, practical, honest
  about trade-offs, tied to what breaks in production.
- British/Indian English spelling: behaviour, optimise, serialise, practise
  (verb), licence (noun), colour, catalogue, centre. Keep code identifiers and
  official product names as they are (`@Cacheable`, "Spring Initializr").
- Short sentences, one idea per paragraph, every term defined at first use. No
  filler, no hype, no "simply", "just", "robust", "leverage", "delve",
  "seamless", "game-changer". No exclamation marks.
- Mark simplifications as simplifications ("Simplified: ...").
- The learner is Purvam, a TCS engineer with Java 8-era habits and strong SQL.
  Do not re-teach basic Java syntax or SQL; do connect new ideas to what he
  knows (PL/SQL cursors, JDBC, isolation levels).
- Address the reader as "you". Never mention the AI, the prompt or this guide
  in content.

## 3. The running scenario (use it everywhere)

Rasoi Rush: a fictional quick-commerce grocery and meal-kit company from Pune.
Dark stores: Baner and Kothrud (Pune), HSR Layout (Bengaluru), Gachibowli
(Hyderabad). Promise: 20-minute delivery. Services: `catalogue-service`,
`inventory-service`, `order-service`, `payment-service` (calls **PaySetu**, a
fictional UPI provider sandbox with signed webhooks and late callbacks),
`notification-service` and a `gateway`.

Consistent data: SKU `RR-SKU-0042` (toned milk 500 ml, ₹30); order IDs like
`RR-PNQ-2027-000123` (city code PNQ, BLR, HYD); customers Ananya (Baner,
411045), Rohan (HSR Layout, 560102) and Meera (Gachibowli, 500032). Store
codes: `PNQ-BANER`, `PNQ-KOTHRUD`, `BLR-HSR`, `HYD-GACHI`. Money is `BigDecimal`
rupees with scale 2 and `RoundingMode.HALF_EVEN`, or `long` paise in storage.
Java package root: `in.rasoirush`.

Canonical catalogue (use these SKUs and names everywhere; prices are illustrative):

| SKU | Product | Price |
|---|---|---|
| `RR-SKU-0042` | Toned milk 500 ml | ₹30.00 |
| `RR-SKU-0107` | Paneer 200 g | ₹95.00 |
| `RR-SKU-0230` | Brown bread 400 g | ₹55.00 |
| `RR-SKU-0311` | Curd 400 g | ₹45.00 |
| `RR-SKU-0518` | Whole wheat atta 5 kg | ₹285.00 |
| `RR-SKU-0725` | Paneer tikka meal kit (serves 2) | ₹249.00 |
| `RR-SKU-0866` | Basmati rice 1 kg | ₹160.00 |

Pricing rules (illustrative configuration): delivery fee ₹25.00 (₹35.00 from
19:00 to 22:00), waived from a subtotal of ₹199.00; an illustrative 5% tax.
 Tax rates are illustrative configuration,
never presented as current law. Never describe a real company's internals.

The story escalates: launch week (M4), an overselling Diwali sale (M5, M6), a
leaked order list (M8), a double charge (M11) and an IPL-final spike (M12).

## 4. Verified versions (checked 23 December 2026 against Maven Central and official sites)

Use these exact versions. If you need a version not listed, check Maven
Central (`https://repo.maven.apache.org/maven2/<group path>/<artifact>/maven-metadata.xml`)
and say so in your report.

| Item | Version | Notes |
|---|---|---|
| Java | 25 LTS (Corretto 25.0.5.1 in the build sandbox) | JDK 27 is the latest release; JDK 28 due March 2027; next LTS 29 (Sept 2027) |
| Spring Boot | 4.2.1 (18 Dec 2026) | requires Java 17 to 27 |
| Spring Framework | 7.1.1 | `RestTemplate` deprecated for removal in 7.1 (removal planned for 8.0) |
| Spring Security | 7.2.1 | Authorization Server is now part of Spring Security |
| Spring Data | 2026.1.1 | |
| Hibernate ORM | 7.4.18.Final | Jakarta Persistence 3.2; Hibernate 8.0 is at 8.0.0.CR3 (not final) |
| Jackson | 3.1.9 (`tools.jackson` packages) | Jackson 2.21.9 also managed for compatibility |
| Tomcat | 11.0.30 | Undertow support was dropped in Boot 4 |
| HikariCP | 7.1.0 | |
| PostgreSQL JDBC | 42.7.15 | |
| Flyway | 12.11.0 (Boot-managed) | warns on PostgreSQL 19: "newer than the version Flyway has been verified with ... latest verified version of PostgreSQL is 18" |
| Liquibase | 5.0.5 | |
| Lettuce | 7.8.0.RELEASE | |
| Spring for Apache Kafka | 4.2.1, Kafka client 4.4.0 | |
| Micrometer / Micrometer Tracing | 1.18.1 / 1.8.1 | |
| OpenTelemetry Java | 1.68.0 (SDK, Boot-managed); Java agent 2.34.0 | |
| JUnit | 6.1.3 (Jupiter) | |
| Mockito / AssertJ / Awaitility | 5.24.0 / 3.27.7 / 4.3.0 (Boot-managed) | |
| Testcontainers | 2.0.5; modules are `testcontainers-postgresql`, `testcontainers-kafka`, `testcontainers-junit-jupiter` | Redis: `com.redis:testcontainers-redis` 2.2.4 (Boot-managed) |
| Spring Cloud | 2026.0.1 ("Paddington", Boot 4.2.1), Gateway 5.1.1 | Spring Cloud Contract is **not** in the 2026.0 train (latest 5.0.3); use Pact JVM 4.7.7 for contract labs |
| Spring Modulith | 2.2.0 | |
| Spring AI | 2.1.1 (2.0 GA was 12 June 2026) | |
| springdoc-openapi | 3.3.1 (`springdoc-openapi-starter-webmvc-ui`) | 3.3.1 (23 Dec 2026) fixes advisory GHSA-x95v-pjqx-w86x; checked 29 Dec 2026 |
| Resilience4j | 2.4.0 (`resilience4j-spring-boot4`) | |
| WireMock | `org.wiremock.integrations:wiremock-spring-boot` 4.4.5 | 4.4.7 is on Maven Central (checked 29 Dec 2026); the labs keep 4.4.5 |
| PIT | `pitest-maven` 1.31.1 with `pitest-junit5-plugin` 1.2.3 | |
| JaCoCo / CycloneDX Maven plugin / Enforcer | 0.8.16 (not managed by Boot: declare the version) / 2.9.3 / 3.6.3 (Boot-managed) | |
| ArchUnit | 1.5.1 | |
| datasource-proxy | `net.ttddyy:datasource-proxy` 1.11.2 | for query-count assertions |
| Maven | 3.10.3 via wrapper 3.3.4 (`./mvnw`); Maven 4 is 4.0.0-rc-7, not GA | |
| Gradle | 9.9.4 | |
| GraalVM Native Build Tools | 1.1.21 (Boot-managed) | |
| PostgreSQL | 19.0 (Docker image `postgres:19`) | |
| Redis / Valkey | Redis 8.12.2 (AGPLv3, RSALv2 or SSPLv1) / Valkey 9.2.2 (BSD) | |
| Kafka | 4.4.0 (`apache/kafka` image, KRaft) | |
| Keycloak | 26.8.4 | |
| k6 | 2.4.0 | |

Boot 4 starter names you must use: `spring-boot-starter-webmvc` (not
`spring-boot-starter-web`), `spring-boot-starter-webmvc-test`,
`spring-boot-starter-data-jpa` and `-data-jpa-test`, `spring-boot-starter-jdbc`,
`spring-boot-starter-flyway` plus `org.flywaydb:flyway-database-postgresql`,
`spring-boot-starter-validation`, `spring-boot-starter-actuator`,
`spring-boot-starter-security`, `spring-boot-starter-security-oauth2-resource-server`,
`spring-boot-starter-security-oauth2-client`, `spring-boot-starter-security-test`,
`spring-boot-starter-data-redis`, `spring-boot-starter-cache`,
`spring-boot-starter-kafka` (+ `-kafka-test`), `spring-boot-starter-aspectj`,
`spring-boot-starter-restclient` (+ `-restclient-test`),
`spring-boot-starter-opentelemetry`, `spring-boot-starter-test`,
`spring-boot-testcontainers`, `spring-boot-resttestclient`,
`spring-boot-docker-compose`, `spring-boot-properties-migrator`.
Tests use `@MockitoBean` (`@MockBean` was removed in Boot 4).

Facts from the prompt that the research step is re-checking (use them as
stated unless your own check of an official page disagrees, and report any
disagreement): JDK 24 removed most `synchronized` pinning of virtual threads
(JEP 491); scoped values are final in JDK 25 (JEP 506); structured concurrency
is in its seventh preview in JDK 27 (final in JDK 28 under JEP 543); JFR
CPU-time profiling is experimental in JDK 25 and Linux only (JEP 509);
compact object headers are a product feature in JDK 25 (opt-in, JEP 519) and on
by default in JDK 27; G1 is the default collector in all environments from
JDK 27; Boot 4.2's default Buildpacks builder is
`paketobuildpacks/ubuntu-resolute-builder`; OAuth 2.1 is still an IETF
Internet-Draft; Framework 7 resilience annotations are `@Retryable` and
`@ConcurrencyLimit`, enabled by `@EnableResilientMethods`.

## 5. Module file shape (`modules/mNN.mjs`)

```js
export default {
  id: 'm06', num: 6, phase: 3,
  title: 'JPA, Hibernate and Spring Data',
  intro: md,                         // 60-150 words: why this module matters, what breaks without it
  objectives: ['Map ...', ...],      // 4-7 "By the end of this module you can" items, each a verb phrase
  lessons: [ lesson, ... ],          // exactly the syllabus lessons, in order
  quiz: [ question x 10-15 ],        // must include single, multi, order, match and short types
  closing: { ... },                  // review or checkpoint session, see section 9
  summary: md,                       // one screen, 150-450 words: key ideas, a decision table, traps
  cheatsheets: [{ id: 'cs-jpa-fetching', title: 'JPA fetching', intro?: md, sections: [{ title, md }] }],
  refs: [{ title, url } x 2-5],      // authoritative: official docs, specs, standard books
};
```

`md` means a string in the Markdown subset (section 7). Inline strings
(titles, options, card faces, objectives, checklist items) may use `code`,
**bold**, *italic* and [links](https://...) only.

## 6. Lesson shape (the anatomy, in this order; no part may be missing)

```js
{
  id: 'l6-3', num: '6.3',            // id is "l" + num with "-" for "."
  title: 'Relationships and fetching',
  minutes: 60,                       // 45-60
  label: 'Core' | 'High priority' | 'Good to know',
  prereqs: ['l6-2'],                 // lesson ids, may be []
  simple: md,                        // 2. In simple words: 2-4 sentences, no jargon
  analogy: { text: md, limit: md },  // 3. One paragraph + one sentence on where it breaks
  how: md,                           // 4. How it works: 400-1200 words, #### subheadings, tables, {{diagram:id}} slots
  diagrams: [diagram, ...],          //    at least one wherever a picture helps (section 8)
  widget: 'n-plus-one',              //    optional simulator id (see section 10)
  example: {                         // 5. Worked example
    intro: md,
    tabs: [
      { label: 'Lazy loop', example: 'm06/l6-3/lazy-loop' },          // runnable, recorded output
      { label: 'On Windows', illustrative: true, code: { lang: 'powershell', code: '...' },
        why: 'Needs Windows; not run in the Linux build environment.' }, // labelled "Illustrative (not run)"
    ],
    after: md,                       // what to notice in the real output
  },
  tryIt: [task, ...],                // 6. 1-3 active tasks; answer is committed before the reveal
  mistakes: [{ mistake: md, fix: md } x 3-6],   // 7. real misconceptions and bugs, each with its fix
  production: md,                    // 8. In production: 100-300 words, trade-offs, performance, cost, security
  deeper: md,                        // 9. Go deeper (collapsed): 80-300 words for follow-up questions
  interview: {                       // 10. Say this in the interview
    answer: md,                      //     a 30-45 second spoken answer: 80-130 words, first person is fine
    followUps: [{ q, a: md }, { q, a: md }],    // exactly two likely follow-ups with short answers
  },
  recall: { line: '...', cards: [{ front, back } x 2-4] },   // 11. one-line summary + flashcards
  quick: [question x 3],             //     exactly three quick questions (single, multi or short)
  refs: [{ title, url } x 1-3],      // 12. official references (primary documentation)
}
```

Quality bar for each part:

- **In simple words**: a non-specialist could repeat it. 2 to 4 sentences.
- **Analogy**: concrete and Indian where natural (a dabbawala route, a railway
  reservation chart, a kirana store ledger). The `limit` sentence says exactly
  where the analogy stops being accurate.
- **How it works**: the precise mechanism, with names of real classes,
  properties, defaults and their values. Show numbers (default pool sizes,
  thresholds, timeouts). Prefer one table that compares options. Define
  every term at first use.
- **Worked example**: real code that runs, with the real output shown separately
  (section 11). Use tabs for variants (before and after, two strategies,
  Windows and Linux). Keep outputs short by filtering (`grep`, `--quiet`).
- **Try it**: the learner must commit before the reveal. Prefer tasks that can be
  checked automatically. Fade the help across the course: M1 to M4 use mostly
  predict, fill and fix-the-bug tasks; M5 to M9 add command and design tasks;
  M10 to M13 lean on design and self-checked tasks with a model answer.
- **Common mistakes**: things learners and juniors really do, with the fix.
- **In production**: how teams use it at work, with trade-offs, cost, security
  and what goes wrong at 2 a.m.
- **Interview answer**: spoken English, no bullet lists, no headings. It should
  sound like a confident SDE-2 answering aloud.
- **Flashcards**: one fact per card, question on the front, answer in 1-3
  sentences on the back.

## 7. Markdown subset (block fields)

- Paragraphs separated by a blank line. `####` and `#####` subheadings only
  (the page supplies higher levels).
- Lists with `- ` or `1. ` (one nesting level with two spaces).
- Tables with pipes and a `|---|` separator row. Keep them to 2-5 columns.
- Fenced code: ` ```java title="OrderService.java" hl="3,5-7" ` ... ` ``` `.
  Languages: `java`, `xml`, `yaml`, `properties`, `sql`, `bash`, `powershell`,
  `json`, `http`, `kotlin`, `groovy`, `dockerfile`, `text`.
  Use ` ```terminal ` for a shell session: lines starting with `$ ` are
  commands, `PS> ` PowerShell commands, all others are output. Inside **How it
  works**, short fragments can be fenced; complete runnable programs belong in
  the worked example.
- Callouts: start a quote block with `> [!TIP]`, `> [!WARN]`,
  `> [!INTERVIEW]`, `> [!PROD]`, `> [!NOTE]` or `> [!LEGACY]`.
- Inline: `` `code` ``, `**bold**`, `*italic*`, `[text](https://...)`, in-app links
  `[lesson 6.3](#/learn/m06/l6-3)`, and glossary links `[[N+1 query]]` or
  `[[persistence context|the persistence context]]`.
- Escape backticks inside template literals (`\``) and `${` as `\${`.
- Everything else is escaped, so `List<String>` and `a < b` are safe.

**Legacy rule (A13).** `RestTemplate`, `TestRestTemplate`, `@MockBean`,
`@SpyBean`, `WebSecurityConfigurerAdapter`, the `.and()` security DSL and
`spring-boot-starter-web` may appear in code **only** inside a
`> [!LEGACY]` callout (rendered as "Legacy, for migration") or in an example
tab marked `legacy: true`. Prose may name them. The validator enforces this.

**Preview rule (A13).** Any lesson that mentions `StructuredTaskScope`,
lazy constants or primitive patterns must say "Preview in JDK 27" and show the
exact command, for example
`java --enable-preview --source 27 Fanout.java`. The validator enforces this.

## 8. Diagrams

Every lesson should have at least one labelled diagram where a picture helps
(architecture, flow, state, memory, timeline). Each diagram needs an `id`
(unique in the course, prefix it with the lesson, for example `l6-3-n1`), a
`title` and a `desc` (a full text description for screen readers). Place it in
`how` with `{{diagram:l6-3-n1}}`; unplaced diagrams go after `how`.

```js
// flow: grid layout. kinds: service, store (cylinder), gateway (arch), actor,
// topic (Kafka topic), box, note, external (third party), state, decision, danger
{ id: 'l11-5-outbox', type: 'flow', title: 'Transactional outbox', desc: '...',
  cols: 4, rows: 2,
  nodes: [
    { id: 'api', label: 'order-service', sub: 'POST /orders', kind: 'service', at: [0, 0] },
    { id: 'db', label: 'orders DB', sub: 'orders + outbox', kind: 'store', at: [1, 0] },
    { id: 'relay', label: 'Outbox relay', kind: 'box', at: [2, 0] },
    { id: 'topic', label: 'order-events', kind: 'topic', at: [3, 0] },
  ],
  edges: [
    { from: 'api', to: 'db', label: 'one transaction', style: 'call' },   // solid arrow = call
    { from: 'relay', to: 'db', label: 'poll', style: 'call' },
    { from: 'relay', to: 'topic', label: 'OrderPlaced', style: 'event' }, // dashed = event
  ],
  groups: [{ label: 'order-service', from: [0, 0], to: [2, 0] }] }

// sequence: actors and messages over time
{ id: 'l8-4-pkce', type: 'sequence', title: '...', desc: '...',
  actors: [{ id: 'b', label: 'Browser', kind: 'actor' }, { id: 'kc', label: 'Keycloak', kind: 'external' }],
  steps: [ { from: 'b', to: 'kc', label: 'GET /authorize?code_challenge=...' },
           { from: 'kc', to: 'b', label: '302 with code', style: 'reply' },
           { note: 'The verifier never leaves the browser until the token call.', over: ['b'] },
           { divider: 'later' } ] }    // styles: call, reply, event, bad, self

// layers: a vertical stack (filter chain, memory layout, request pipeline)
{ id: 'l8-2-chain', type: 'layers', title: '...', desc: '...',
  layers: [{ label: 'CorsFilter', sub: 'preflight', kind: 'box' }, { label: 'BearerTokenAuthenticationFilter', kind: 'accent' }],
  caption: 'Order matters: ...' }   // kinds: box, accent, muted, danger

// timeline: lanes over ticks (two transactions, retries)
{ id: 'l5-4-lost-update', type: 'timeline', title: '...', desc: '...',
  lanes: [{ id: 't1', label: 'Txn A' }, { id: 't2', label: 'Txn B' }],
  events: [{ lane: 't1', at: 0, label: 'read stock = 5' }, { lane: 't2', at: 1, label: 'read stock = 5', kind: 'wait' },
           { lane: 't1', at: 2, label: 'write 4, commit', kind: 'commit' }, { lane: 't2', at: 3, label: 'write 4: lost update', kind: 'bad' }] }
// event kinds: ok, wait, commit, rollback, bad

// raw: hand-written SVG with viewBox="0 0 W H" (W <= 640). Use only the dg-* classes
// (see lesson 1.3): dg-node + dg-service|dg-box|dg-state|dg-note|dg-store around
// <rect class="dg-shape">, dg-text, dg-small, dg-muted, dg-strong, dg-edge dg-call|dg-event|dg-line|dg-reply|dg-bad,
// markers url(#ah-<diagram id>) and url(#ahe-<diagram id>). No inline colours, no scripts.
```

Keep labels short (they wrap), at most 5 columns in a flow, and at most 6 actors
in a sequence, so diagrams stay readable on a 320 px phone.

## 9. Questions and tasks

Quiz questions, quick questions and try-it tasks share one shape:

```js
{ id: 'm06-q07', type: 'single', prompt: md, code?: 'optional code shown above the options',
  options: [{ text: 'inline', correct: true, why: md }, ...] }      // 3-6 options, exactly 1 correct
{ id, type: 'multi', prompt, options: [...] }                        // 3-7 options, 2+ correct
{ id, type: 'order', prompt, items: ['first', 'second', ...], why }  // 3-8 items in the CORRECT order; the app shuffles
{ id, type: 'match', prompt, pairs: [{ left, right }, ...], why }    // 3-7 pairs
{ id, type: 'short', prompt, accept: ['409', '/^409( conflict)?$/i'], answer: 'model answer', why }
// try-it only:
{ id, type: 'predict', prompt, code, options: [...] }                // like single, about the code's output
{ id, type: 'fill', prompt, code: 'uses ___ for each blank', blanks: [['? super'], ['? extends']], why }
{ id, type: 'fixbug', prompt, code, bugLines: [8], fix: md, why }    // learner clicks the faulty line(s), 1-based
{ id, type: 'command', prompt, accept: ['/^\\.\\/mvnw\\s+dependency:tree/'], answer, why }
{ id, type: 'design', prompt, options: [...] }                      // choose a design; every option explains its trade-off
{ id, type: 'self', prompt, checklist: ['...', '...'], model: md }   // free answer, self-checked against a model
```

- **Every option has a `why`**, for right and wrong options alike.
- IDs are unique in the whole course: `l6-3-t1` (try it), `l6-3-q1` (quick),
  `m06-q01` (module quiz).
- Short answers are matched case-insensitively after trimming and collapsing
  spaces; `accept` entries starting with `/` are regular expressions.
- The module quiz has 10-15 questions across all lessons and must include at
  least one of each type: single, multi, order, match and short.

## 10. Closing session (review or checkpoint)

```js
closing: {
  type: 'review',          // or 'checkpoint' for M1, M4, M8, M11, M13
  id: 'rv-m06',            // 'cp-m04' for checkpoints
  title: 'Review: JPA, Hibernate and Spring Data',
  minutes: 60,
  steps: [                 // minutes must add up to the session minutes
    { title: 'Mixed quiz', minutes: 20, kind: 'mixed-quiz', from: ['m05', 'm06'], count: 12, body?: md },
    { title: 'Due flashcards', minutes: 15, kind: 'flashcards' },
    { title: 'Weakest topic', minutes: 15, kind: 'weakest', body: md },   // how to repair the weakest lesson
    { title: 'Spoken question', minutes: 10, kind: 'spoken' },
  ],
  spoken: { q: 'A 10-minute spoken question', points: ['what a strong answer covers', ...], model: md },
}
```

Checkpoints use kinds `mixed-quiz` (a longer test across the phase),
`practical` (the task from `labs/mNN.mjs`, written by the lab author) and
`spoken`. The M13 checkpoint uses `mixed-quiz`, `mock` (60-minute mock
interview) and `checklist` (capstone acceptance).

## 11. Runnable examples (B8: run what can run)

Every worked example that can run in the build sandbox must run, and the page
shows its real output. Anything else is an illustrative tab with a `why`.

1. Create `examples/<module>/<lesson-id>/<name>/` with the source files and an
   `example.json` (see `tools/run-examples.mjs` for every field):
   ```json
   { "id": "m05/l5-4/lost-update", "show": [{ "file": "lost-update.sql", "lang": "sql" }],
     "cmd": "psql -X -q -v ON_ERROR_STOP=1 -f lost-update.sql", "services": ["pg"],
     "timeoutSec": 120, "output": "output.txt", "normalize": [["\\d+\\.\\d+ ms", "N ms"]] }
   ```
2. Record: `node tools/run-examples.mjs --update m05/l5-4/lost-update`.
   This writes `output.txt`, `recordedAt` and `env`.
3. Verify: `node tools/run-examples.mjs m05/l5-4` must print PASS.
   Add `normalize` rules for values that change between runs (timestamps,
   PIDs, durations, ports, hash codes) so the comparison is stable.

Environment for examples:

- Source `tools/sandbox/env.sh` in any shell where you run Maven or services
  yourself. The runner does it for you.
- Plain Java: `java File.java` (single- and multi-file source launch work on
  JDK 25). Prefer this for M1 examples.
- Maven projects: a full `pom.xml` with parent `spring-boot-starter-parent`
  4.2.1 (or no parent for plain Java), run with `$MVNW` (the shared Maven
  3.10.3 wrapper in `examples/`), for example
  `"cmd": "$MVNW -q -ntp -o package -DskipTests && java -jar target/app.jar | grep -E 'Started|PROBE'"`.
  The local Maven repository is already warm for Boot 4.2.1 and the libraries
  in section 4; `-o` (offline) is fastest, drop it if you add a dependency.
  Show only the files that matter in `show`, not the whole pom, unless the pom is the point.
- Services: `"services": ["pg"]`, `["pg", "valkey"]` or `["pg", "kafka"]` start
  PostgreSQL 19.0, Valkey 9.2.2 and Kafka 4.4.0 from local binaries for the
  duration of the command, on dynamic ports. The command sees `PGHOST`,
  `PGPORT`, `PGUSER=rasoi`, `PGPASSWORD=rasoi`, `PGDATABASE=rasoi`,
  `SPRING_DATASOURCE_URL`, `SPRING_DATA_REDIS_PORT` and
  `SPRING_KAFKA_BOOTSTRAP_SERVERS`, so `psql` and Spring Boot connect without
  configuration. Databases `catalogue`, `inventory`, `orders` and `payments`
  also exist. Containers do **not** work in this sandbox: Docker, Compose and
  Testcontainers commands are illustrative here (say so in `why`).
- A server that binds a fixed port must be wrapped in
  `tools/sandbox/port-lock.sh <port> -- ...` so parallel runs do not collide;
  prefer MockMvc or `server.port=0` where the port does not matter.
- Every process you start must stop by itself within the command (the sandbox
  ends background processes when a command finishes).
- Never paste output you did not produce. If something cannot run here, make
  the tab illustrative and say why.

## 12. Simulators (widgets)

Lessons can embed one simulator with `widget: '<id>'`. Available ids:
`bean-lifecycle` (2.2), `autoconfig-explorer` (3.2), `request-tracer` (4.2),
`tx-propagation` (6.5), `n-plus-one` (6.3), `isolation-lab` (5.4),
`resilience-playground` (11.4), `outbox-saga` (11.5 or 11.6), `jwt-tester` (8.5),
`jvm-memory` (12.3). (The optional PGlite SQL runner is not built: it would
need a network download.) The widget
appears under "Try it". Refer to it in the text ("Use the simulator below to
...").

## 13. Checks the validator runs

Missing parts, word limits, sentence count for "In simple words", 3+
mistakes, exactly 2 follow-ups, 2-4 cards, exactly 3 quick questions, a `why`
on every option, 1-3 lesson references and 2-5 module references (https),
duplicate ids, diagram slots, example files and recorded outputs, placeholder
words (TODO, TBD, FIXME, lorem ipsum, coming soon), the legacy rule and the
preview rule. Run it often:

```terminal
$ node tools/build.mjs --only m06
```

Fix every error that names your module. Warnings are advice.
