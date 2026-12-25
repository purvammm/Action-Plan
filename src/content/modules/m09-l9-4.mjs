// Lesson 9.4 · Contracts and external APIs
export default {
  id: 'l9-4',
  num: '9.4',
  title: 'Contracts and external APIs',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l9-2', 'l4-7'],
  simple:
    'When two services talk over HTTP, each can pass its own tests while the conversation between them breaks. A contract test writes down what `order-service` sends to `payment-service` and what it needs back, then checks both sides against that record in their own builds. For PaySetu, a company you cannot ask to run your tests, you simulate its API with WireMock, and you compare each new API description with the released one before it ships.',
  analogy: {
    text:
      'A Rasoi Rush dark store and its dairy supplier agree an order form: the store writes the SKU, the quantity and the delivery slot, and the supplier promises a challan with the batch number. The store checks that its staff fill the form correctly; the supplier checks that it can answer every form the store has ever sent. Neither waits for a real delivery to find out that someone renamed a column. For the cold-chain courier, a third party, the store rehearses with a stand-in who sometimes arrives late or not at all.',
    limit:
      'It breaks at authority: a paper form binds both sides from the start, whereas a consumer-driven contract only binds the provider once the provider\'s build verifies it, and a pact nobody verifies protects nothing.',
  },
  how: `#### Three kinds of integration risk, three tools

| Question | Tool | Runs in |
|---|---|---|
| Does \`order-service\` send what \`payment-service\` expects, and can it read the reply? | Pact consumer test | the consumer's build |
| Does \`payment-service\` still satisfy every consumer's recorded expectations? | Pact provider verification | the provider's build |
| How does \`payment-service\` cope with PaySetu being slow, busy or gone? | WireMock as a stand-in server | the build of the service that calls PaySetu |
| Did the published API change in a way that breaks clients we do not know about? | OpenAPI diff | the provider's build, on every pull request |

End-to-end tests across all services answer these questions too, but late, slowly and with many reasons to fail. These tools answer them per pair of services, in seconds, in the build that can fix the problem.

{{diagram:l9-4-contracts}}

#### Consumer-driven contracts with Pact JVM

In the consumer test, Pact JVM 4.7.7 starts a mock provider on a random port. The \`@Pact\` method describes each *interaction*: an optional *provider state* (\`given("PaySetu will capture a UPI collect for ananya@paysetu")\`), the request (method, path, headers, body) and the minimal response the consumer relies on. The test then drives the real \`PaymentClient\` against the mock. If the client sends anything else, the mock answers with an error and the test fails; if the test passes, Pact writes a *pact file*, JSON in Pact specification 4.0, to \`target/pacts/order-service-payment-service.json\`.

*Matchers* keep the contract about shape rather than sample values: \`decimalType("amount", ...)\` accepts any decimal, and \`stringMatcher("paymentId", "pay_[0-9a-z]{8}", ...)\` any matching ID. The consumer lists only the fields it reads. That is the point of *consumer-driven*: the provider may add fields such as \`orderNumber\` and \`amount\` freely, as the recorded verification shows, and only removing or changing something a consumer reads breaks the build.

#### Provider verification

The provider's test is a JUnit test template. \`@Provider("payment-service")\` names the provider, a loader (\`@PactFolder\` here, \`@PactBroker\` in a pipeline) finds every pact that names it, and \`PactVerificationInvocationContextProvider\` turns each interaction into a test invocation. Before each one, Pact calls the \`@State\` method with the matching name, which arranges the data or stubs, here a \`@MockitoBean\` for the PaySetu gateway. Then it sends the recorded request to the real application, started with \`@SpringBootTest(webEnvironment = RANDOM_PORT)\`, and compares status, headers and body against the expectations and matchers. Only the provider's own outbound dependencies are stubbed; the controller, validation and JSON mapping are real.

In a team setting the consumer build publishes pacts to a *Pact Broker* (open source, or the hosted PactFlow), the provider build fetches them and publishes verification results (\`pact.verifier.publishResults=true\`), and the broker's \`can-i-deploy\` check answers whether this version of a service is compatible with the versions deployed in an environment. One more setting matters in practice: Pact JVM sends anonymous usage events unless \`pact_do_not_track=true\` is set, so the recorded projects set it in Surefire's \`systemPropertyVariables\`.

#### Spring Cloud Contract or Pact in 2026

Spring Cloud Contract takes the producer's view: contracts written in a Groovy or YAML DSL generate tests for the provider and WireMock stubs for consumers. It is **not part of the Spring Cloud 2026.0 train** that matches Boot 4.2: its last release is 5.0.3, from the 2025.1 train for Boot 4.0, and its GitHub repository now sits in the \`spring-attic\` organisation with a notice that it is no longer actively maintained there and that a third party has taken over its maintenance. Pact is language-neutral, which also helps when the Rasoi Rush app or a partner is not written in Java. This course uses Pact JVM 4.7.7.

#### WireMock for PaySetu

PaySetu will never run your consumer tests, so you simulate it. WireMock is a real HTTP server on a random port. \`org.wiremock.integrations:wiremock-spring-boot\` 4.4.5 (WireMock 3.13.3 on Jetty 12) starts it together with the Spring test context: \`@EnableWireMock(@ConfigureWireMock(name = "paysetu", baseUrlProperties = "paysetu.base-url"))\` sets \`paysetu.base-url\` to the server's URL, and \`@InjectWireMock("paysetu")\` hands you the \`WireMockServer\`. A stub combines a request pattern and a response: \`stubFor(post("/v1/collect").willReturn(okJson(...).withStatus(202)))\`. Responses can be delayed (\`withFixedDelay(2_000)\`) or replaced by faults (\`Fault.CONNECTION_RESET_BY_PEER\`), and *scenarios* make a stub stateful: a 503 first, a 202 afterwards. Afterwards \`verify(2, postRequestedFor(urlEqualTo("/v1/collect")).withHeader("Idempotency-Key", equalTo(...)))\` checks what really went over the wire.

That is what \`MockRestServiceServer\` from lesson 9.2 cannot do. It replaces the HTTP client's request factory, so no socket is opened: no read timeout can fire, no connection can be reset, and the real client library never runs. Use \`@RestClientTest\` for request mapping and error handling, and WireMock for anything that depends on real HTTP. The recorded run also exposes a trap: WireMock puts Apache HttpClient 5 and Jetty's client on the test classpath, and Boot picks the first HTTP library it detects, so tests used \`HttpComponentsClientHttpRequestFactoryBuilder\` while the production classpath would use the JDK client. Pin it with \`spring.http.clients.imperative.factory=jdk\` so tests exercise the client you ship.

#### OpenAPI diffs

Contracts cover the consumers you know. A mobile app version from last year, or a partner's integration, has no pact. For them, compare the OpenAPI document your branch produces (springdoc generates it, lesson 4.7) with the one already released. The \`openapi-diff-maven\` plugin 2.1.8 runs in the \`test\` phase with \`oldSpec\`, \`newSpec\` and \`failOnIncompatible=true\`. In the recorded run, a new endpoint and a new optional response field are "backward compatible"; removing the response field \`status\` and adding a required request field \`channel\` "broke backward compatibility" and failed the build. A diff sees structure, not meaning: changing what \`PENDING\` means passes it, which is one more reason to keep consumer contracts as well.`,
  diagrams: [
    {
      id: 'l9-4-contracts',
      type: 'flow',
      title: 'Where each contract check runs',
      desc:
        'The order-service consumer test calls Pact\'s mock server and writes a pact file, which is published to a Pact Broker. The payment-service build fetches the pact and verifies it against the running service, whose calls to the PaySetu third party are answered by WireMock in tests. In the same payment-service build, openapi-diff compares the released OpenAPI document with the one on the branch.',
      cols: 3,
      rows: 4,
      cellW: 196,
      nodes: [
        { id: 'mock', label: 'Pact mock server', sub: 'answers the test over HTTP', kind: 'box', at: [0, 0] },
        { id: 'consumer', label: 'order-service', sub: 'Pact consumer test', kind: 'service', at: [1, 0] },
        { id: 'pact', label: 'pact file', sub: 'spec 4.0 JSON', kind: 'note', at: [1, 1] },
        { id: 'broker', label: 'Pact Broker', sub: 'pacts and results', kind: 'store', at: [1, 2] },
        { id: 'diff', label: 'openapi-diff', sub: 'released vs branch, can fail the build', kind: 'box', at: [0, 3] },
        { id: 'provider', label: 'payment-service', sub: 'provider verification', kind: 'service', at: [1, 3] },
        { id: 'wiremock', label: 'WireMock', sub: 'plays PaySetu in tests', kind: 'external', at: [2, 3] },
      ],
      edges: [
        { from: 'consumer', to: 'mock' },
        { from: 'consumer', to: 'pact', label: 'writes' },
        { from: 'pact', to: 'broker', label: 'publish' },
        { from: 'broker', to: 'provider', label: 'fetch and verify' },
        { from: 'provider', to: 'wiremock' },
        { from: 'diff', to: 'provider', style: 'line' },
      ],
    },
  ],
  example: {
    intro:
      'Three runs, one per tool. In the first, `order-service` (the consumer) writes a pact for `POST /payments`, and `payment-service` (the provider) verifies it twice: as it is, and after a developer renames the response field `status` to `state`. In the second, WireMock plays PaySetu for `payment-service`\'s real `RestClient` adapter in four situations, with the HTTP client Boot picks for tests and then with the JDK client pinned. The third compares the released payment API with two candidate documents.',
    tabs: [
      { label: 'Pact: consumer and provider', example: 'm09/l9-4/pact-contract' },
      { label: 'WireMock as PaySetu', example: 'm09/l9-4/wiremock-paysetu' },
      { label: 'OpenAPI diff in CI', example: 'm09/l9-4/openapi-diff' },
    ],
    after:
      'The pact holds one interaction with its provider state, the exact request, the minimal response and two matchers. The provider returned two extra fields and still passed, because the consumer never asked for them. The rename failed with the precise reason, `Actual map is missing the following keys: status`, in the provider\'s own build, before any release; note that `paymentId` differed (`pay_f5e5bfc5` against `pay_7f3a91c2`) without failing, thanks to the regex matcher. In the WireMock run, the 503 was retried once with the same `Idempotency-Key`, and both the two-second reply and the reset connection became `UNKNOWN` with exactly one request sent: after a request may have reached PaySetu, the client must not resend it, which is how a double charge starts (module 11). Compare the HTTP client lines: Apache HttpClient on the test classpath, the JDK client once pinned. In the diff run, read the "Missing property: status" line and the build result: the breaking candidate cannot merge.',
  },
  tryIt: [
    {
      id: 'l9-4-t1',
      type: 'predict',
      prompt:
        'The `payment-service` team adds an optional `capturedAt` timestamp to the payment response and changes nothing else. What do the two checks from this lesson report?',
      options: [
        { text: 'Pact verification passes and openapi-diff reports a backward-compatible change.', correct: true, why: 'The consumer\'s pact does not mention `capturedAt`, so extra fields are fine, and the recorded additive diff ("Schema: Backward compatible") shows how openapi-diff treats a new optional response property.' },
        { text: 'Pact verification fails because the body no longer matches exactly.', correct: false, why: 'Pact compares only what the consumer specified; unexpected response fields are allowed, as `orderNumber` and `amount` were in the recorded run.' },
        { text: 'openapi-diff fails the build because the response schema changed.', correct: false, why: '`failOnIncompatible` only fails on incompatible changes; you would need `failOnChanged` to fail on any change.' },
        { text: 'Both fail until the consumer updates its pact.', correct: false, why: 'Additive changes need no coordination; that is what lets teams release independently.' },
      ],
    },
    {
      id: 'l9-4-t2',
      type: 'command',
      prompt: 'Write the Maven command that runs only the PaySetu WireMock tests in `payment-service` with the JDK HTTP client pinned, as the second recorded run did. Use `./mvnw` and the property name.',
      accept: ['./mvnw test -Dspring.http.clients.imperative.factory=jdk', '/^\\.\\/mvnw\\s+(-\\S+\\s+)*test\\s+(-\\S+\\s+)*-Dspring\\.http\\.clients\\.imperative\\.factory=jdk(\\s+-\\S+)*$/'],
      answer: '`./mvnw test -Dspring.http.clients.imperative.factory=jdk` (and put `spring.http.clients.imperative.factory=jdk` in `application.properties` to make it permanent)',
      why: 'Boot 4 renamed the client properties to `spring.http.clients.*`; the older `spring.http.client.factory` is deprecated since 4.0. Pinning the factory makes the test classpath irrelevant to which client runs.',
    },
    {
      id: 'l9-4-t3',
      type: 'design',
      prompt:
        '`payment-service` integrates with PaySetu, an external UPI provider with a public sandbox. How should the team test that integration?',
      options: [
        { text: 'Write a Pact consumer test and ask PaySetu to verify the pact in their build.', correct: false, why: 'A third party will not run your contracts. Contract testing needs both sides in the loop.' },
        { text: 'WireMock stubs built from PaySetu\'s documented API and real sandbox responses, covering delays, 503s and dropped connections, plus a scheduled smoke test against the PaySetu sandbox that alerts on drift.', correct: true, why: 'The build stays fast and deterministic, the failure modes that cause double charges are tested, and the scheduled check tells you when PaySetu\'s real behaviour moves away from your stubs.' },
        { text: 'Call the PaySetu sandbox from every CI build.', correct: false, why: 'Builds then fail when the sandbox is slow, rate-limited or down, and you cannot make the sandbox time out or reset a connection on demand.' },
        { text: 'Use only `MockRestServiceServer` in `@RestClientTest`.', correct: false, why: 'Good for request mapping, but no socket is opened, so timeouts and connection faults cannot be tested.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Writing pacts that pin every response field and exact sample values.',
      fix: 'Specify only what the consumer reads, and use matchers (`decimalType`, `stringMatcher`, type matchers) for values that vary. A contract is not an API specification.',
    },
    {
      mistake: 'Generating pacts that no provider build ever verifies.',
      fix: 'Publish pacts to a broker, make provider verification part of the provider\'s build, publish results, and gate deployments with `can-i-deploy`. An unverified pact protects nothing.',
    },
    {
      mistake: 'Verifying the provider against a mocked controller or a stubbed service layer.',
      fix: 'Run the real application (`@SpringBootTest` on a random port, or a `MockMvc` target) and stub only its outbound dependencies in `@State` methods.',
    },
    {
      mistake: 'Testing a third-party client with `MockRestServiceServer` only, or only on the happy path.',
      fix: 'Use WireMock for delays, 5xx, faults and scenarios, and assert what your client does in each: retry, report `UNKNOWN`, or give up.',
    },
    {
      mistake: 'Not noticing that WireMock changed the HTTP client that `RestClient` uses in tests.',
      fix: 'Set `spring.http.clients.imperative.factory` explicitly so that tests and production use the same client library and timeouts.',
    },
    {
      mistake: 'Relying on an OpenAPI diff alone and believing a "compatible" result means nothing broke.',
      fix: 'A diff checks structure. Semantic changes (what a status means, a new validation rule) pass it; consumer contracts and tests catch those.',
    },
  ],
  production:
    'Contract testing changes how teams release. With a Pact Broker, a consumer change that the provider cannot satisfy is visible before either side deploys, and `can-i-deploy` in each pipeline turns "is it safe to release order-service 1.8?" into a lookup instead of a meeting. Teams usually trigger provider verification from a broker webhook when a pact changes, and record deployments per environment so the broker knows which versions run where. Keep contracts small and owned by the consumer team; the provider team owns keeping them green. For third parties such as PaySetu, treat your WireMock stubs as a model of their API that can drift: build them from their documentation and from recorded sandbox responses, keep them in version control, and run a scheduled smoke test against the sandbox that alerts when responses change shape. The most valuable stubs are the unpleasant ones (late replies, 503s, resets, late callbacks), because they decide whether a customer is charged twice. Run the OpenAPI diff on every pull request against the document of the last release, stored as a build artefact, and require a new major version when it fails (lesson 4.6). All three tools are free and open source; a hosted broker (PactFlow) is a paid convenience, not a requirement.',
  deeper:
    'Pact specification 4 models several interaction types in one file: synchronous HTTP, asynchronous messages and synchronous messages, plus plugins for formats such as gRPC and Protobuf. Message pacts fit Kafka: the consumer test declares the `OrderPlaced` event it expects, and the provider verification checks that the producer\'s code builds such a message, without a broker running (module 10 builds the producer). On the provider side, `@PactBroker` with consumer version selectors (for example the consumers\' main branch and the versions deployed or released) decides which pacts to verify, and *pending pacts* let a new consumer expectation fail without breaking the provider\'s build until it has been verified once. WireMock can also proxy to a real sandbox and record the responses as stub files, and its response templating can echo request fields back, for example the order number, into the response. The openapi-diff Maven plugin can also write Markdown, JSON or AsciiDoc reports (\`markdownOutputFileName\` and friends) for pull-request comments, and `failOnChanged` turns any change, compatible or not, into a failure for APIs that must stay frozen.',
  interview: {
    answer:
      'I split it by who controls each side. Between our own services I use consumer-driven contracts with Pact. The consumer test, say in order-service, records the request it sends and only the response fields it reads; payment-service verifies that pact against the real application in its own build, with provider states setting up data, and the broker\'s can-i-deploy check gates releases. For a third party like the PaySetu UPI provider I cannot run contracts, so I simulate it with WireMock and test the unpleasant cases: a 503 retried with the same idempotency key, a timeout treated as unknown and never resent. On top of that, an OpenAPI diff against the last released spec catches breaking changes for clients we do not know about.',
    followUps: [
      {
        q: 'Pact or Spring Cloud Contract in 2026?',
        a: 'Pact. Spring Cloud Contract is not in the 2026.0 Spring Cloud train for Boot 4.2, its last release is 5.0.3, and its repository has moved to spring-attic with a notice that it is no longer actively maintained there. Pact is language-neutral and has a broker with `can-i-deploy`.',
      },
      {
        q: 'Why not rely on end-to-end tests in a shared environment?',
        a: 'They need every service deployed, run slowly, fail for unrelated reasons and report late. Contracts check each pair of services in seconds in the build that can fix the problem; I keep only a few end-to-end smoke tests.',
      },
    ],
  },
  recall: {
    line: 'Own services: Pact (consumer writes, provider verifies, broker gates). Third parties: WireMock with faults and delays. Unknown clients: OpenAPI diff against the last release.',
    cards: [
      { front: 'What does a Pact consumer test produce, and who uses it?', back: 'A pact file (JSON, Pact specification 4) with each interaction: provider state, request and the minimal expected response. The provider\'s build verifies it against the running provider.' },
      { front: 'What is a provider state in Pact?', back: 'A named precondition such as "PaySetu will capture a UPI collect for ananya@paysetu". The provider test has a matching `@State` method that sets up data or stubs before that interaction is replayed.' },
      { front: 'Why can WireMock test things that `MockRestServiceServer` cannot?', back: 'WireMock is a real HTTP server, so the real client opens sockets: read timeouts fire, connections can be reset, and you can make stateful scenarios. `MockRestServiceServer` replaces the request factory and opens no socket.' },
      { front: 'What is the status of Spring Cloud Contract for Boot 4.2?', back: 'It is not in the Spring Cloud 2026.0 train; the latest release is 5.0.3 (2025.1 train), and its repository has moved to spring-attic as no longer actively maintained. Use Pact JVM (4.7.7 in this course).' },
    ],
  },
  quick: [
    {
      id: 'l9-4-q1',
      type: 'single',
      prompt: 'In the recorded provider verification, `payment-service` returned `orderNumber` and `amount`, which the pact does not mention. Why did verification pass?',
      options: [
        { text: 'Pact checks only the fields and rules the consumer specified; extra response fields are allowed.', correct: true, why: 'Consumers list what they read, so providers can add fields without breaking anyone.' },
        { text: 'The provider state disabled body matching.', correct: false, why: 'Provider states only set up data; the body was matched, and failed after the rename.' },
        { text: 'Pact ignores response bodies by default.', correct: false, why: 'The second verification failed on "has a matching body".' },
      ],
    },
    {
      id: 'l9-4-q2',
      type: 'multi',
      prompt: 'Which WireMock features did the PaySetu tests use? Select all that apply.',
      options: [
        { text: 'A fixed delay longer than the client\'s read timeout', correct: true, why: '`withFixedDelay(2_000)` against `spring.http.clients.read-timeout=1s` produced `UNKNOWN`.' },
        { text: 'A connection-reset fault', correct: true, why: '`Fault.CONNECTION_RESET_BY_PEER` dropped the connection mid-request.' },
        { text: 'A stateful scenario', correct: true, why: 'The "busy" scenario answered 503 first and 202 afterwards, to test the single retry.' },
        { text: 'Recording real PaySetu traffic during the test', correct: false, why: 'WireMock can record through a proxy, but these tests use hand-written stubs and never touch PaySetu.' },
      ],
    },
    {
      id: 'l9-4-q3',
      type: 'short',
      prompt: 'Which system property stops Pact JVM from sending anonymous usage events during tests?',
      accept: ['pact_do_not_track', 'pact_do_not_track=true', '-Dpact_do_not_track=true', '/^(-D)?pact_do_not_track(=true)?$/i'],
      answer: '`pact_do_not_track=true` (as a system property or environment variable)',
      why: 'The recorded projects set it in Surefire\'s `systemPropertyVariables`; without it Pact JVM prints a notice and reports usage over the network.',
    },
  ],
  refs: [
    { title: 'Pact documentation: JVM implementation guide', url: 'https://docs.pact.io/implementation_guides/jvm' },
    { title: 'WireMock documentation: Spring Boot integration', url: 'https://wiremock.org/docs/spring-boot/' },
    { title: 'OpenAPITools openapi-diff (Maven plugin and CLI)', url: 'https://github.com/OpenAPITools/openapi-diff' },
  ],
};
