// M4 · REST APIs with Spring MVC
// Each lesson lives in its own file (m04-l4-1.mjs ... m04-l4-7.mjs); this file
// holds the module-level fields and imports the lessons in syllabus order.
import l4_1 from './m04-l4-1.mjs';
import l4_2 from './m04-l4-2.mjs';
import l4_3 from './m04-l4-3.mjs';
import l4_4 from './m04-l4-4.mjs';
import l4_5 from './m04-l4-5.mjs';
import l4_6 from './m04-l4-6.mjs';
import l4_7 from './m04-l4-7.mjs';

const quiz = [
  {
    id: 'm04-q01',
    type: 'single',
    prompt: 'The basket screen checks availability for 200 SKUs at once, which is too long for a URL. Which mapping keeps the request safe and idempotent on Framework 7.1?',
    options: [
      { text: '`@RequestMapping(path = "/availability", method = RequestMethod.QUERY, consumes = "application/json")`', correct: true, why: '`QUERY` (RFC 10008) is safe and idempotent and carries the query in the body; 7.1 supports it through `RequestMethod.QUERY` (lesson 4.1).' },
      { text: '`@PostMapping("/availability")`', correct: false, why: 'It works, but POST declares no safety, so caches and clients may not retry or store it.' },
      { text: '`@GetMapping` with a `@RequestBody`', correct: false, why: 'A GET body has no defined semantics; proxies and clients may drop it.' },
      { text: '`@QueryMapping("/availability")`', correct: false, why: 'Framework 7.1 ships no such annotation; that name belongs to Spring for GraphQL.' },
    ],
  },
  {
    id: 'm04-q02',
    type: 'match',
    prompt: 'Match each situation in launch week to the status code the catalogue and order APIs should return.',
    pairs: [
      { left: 'Rohan\'s access token has expired', right: '401' },
      { left: 'A well-formed order to a PIN code the Baner store does not serve', right: '422' },
      { left: 'Creating a product with a SKU that already exists', right: '409' },
      { left: 'A price update without `If-Match` on an endpoint that requires it', right: '428' },
      { left: 'A partner exceeds its request quota', right: '429' },
    ],
    why: 'Each code tells the client its next step: authenticate again, change the order, pick another SKU, send the precondition, or wait for `Retry-After` (lessons 4.1 and 4.7).',
  },
  {
    id: 'm04-q03',
    type: 'order',
    prompt: 'A controller throws an exception that no `@ExceptionHandler` handles. Put the components in the order Spring MVC and Boot 4.2 consult them, as in the recorded pipeline trace.',
    items: [
      '`DefaultErrorAttributes` records the exception',
      '`ExceptionHandlerExceptionResolver` looks for `@ExceptionHandler` methods',
      '`ResponseStatusExceptionResolver` checks `@ResponseStatus` and `ResponseStatusException`',
      '`DefaultHandlerExceptionResolver` maps framework exceptions to statuses',
      'An ERROR dispatch to `/error`, where `BasicErrorController` writes the body',
    ],
    why: 'The resolvers run in order until one produces a response; the last two call `sendError`, which makes Tomcat dispatch to Boot\'s error controller. Framework 7.1\'s `renderUnhandledExceptions(true)` adds a last-resort handler inside the second step (lessons 4.2 and 4.4).',
  },
  {
    id: 'm04-q04',
    type: 'single',
    prompt: 'After the upgrade to Boot 4.2, an old Android build sends `{"sku":"RR-SKU-0042"}` to `POST /carts/ananya/items`, whose body is `record AddItem(String sku, int quantity)`. What changed?',
    options: [
      { text: 'It now gets `400`: Jackson 3 refuses to turn a missing `int` into 0', correct: true, why: '`FAIL_ON_NULL_FOR_PRIMITIVES` is on in Jackson 3; Boot 3 with Jackson 2 silently used 0 (lesson 4.2).' },
      { text: 'Nothing: the quantity is still 0', correct: false, why: 'That was the Jackson 2 behaviour.' },
      { text: 'It now gets `422` from Bean Validation', correct: false, why: 'The failure happens in the message converter, before any validation runs.' },
      { text: 'It now gets `500` because of a `NullPointerException`', correct: false, why: 'The converter raises `HttpMessageNotReadableException`, which maps to 400.' },
    ],
  },
  {
    id: 'm04-q05',
    type: 'multi',
    prompt: 'In a Boot 4.2 service without any `@RestControllerAdvice`, which failures produce a `400`? Select all that apply.',
    options: [
      { text: 'An invalid `@Valid @RequestBody`', correct: true, why: '`MethodArgumentNotValidException` maps to 400.' },
      { text: '`@Pattern` on a `@PathVariable` rejects the value', correct: true, why: 'Spring MVC\'s built-in method validation raises `HandlerMethodValidationException`, 400.' },
      { text: 'A `@Validated` service rejects a method argument', correct: false, why: '`ConstraintViolationException` escapes Spring MVC and becomes a 500 (lesson 4.3).' },
      { text: 'Malformed JSON in the body', correct: true, why: '`HttpMessageNotReadableException` maps to 400.' },
      { text: '`@Validated` on the controller class with a failing parameter constraint', correct: false, why: 'The AOP proxy validates instead and throws `ConstraintViolationException`, recorded as unresolved.' },
    ],
  },
  {
    id: 'm04-q06',
    type: 'single',
    prompt: 'Why does `GstinValidator.isValid` return `true` when the value is `null`?',
    options: [
      { text: 'So that "required" stays a separate decision, expressed with `@NotNull`', correct: true, why: 'That is the Bean Validation convention: format constraints accept null, and you compose them with `@NotNull` where the field is mandatory.' },
      { text: 'Because Hibernate Validator never calls validators with `null`', correct: false, why: 'It does call them; the validator decides.' },
      { text: 'To avoid a `NullPointerException` in the checksum', correct: false, why: 'Returning false would avoid that too; the reason is composability.' },
      { text: 'Because GSTINs are optional by law', correct: false, why: 'The rule is about constraint design, not about tax law.' },
    ],
  },
  {
    id: 'm04-q07',
    type: 'multi',
    prompt: 'A service sets only `spring.mvc.problemdetails.enabled=true`. Which responses come back as `application/problem+json`? Select all that apply.',
    options: [
      { text: 'Malformed JSON in a request body', correct: true, why: 'A framework exception, handled by Boot\'s `ProblemDetailsExceptionHandler`.' },
      { text: 'An invalid `@Valid @RequestBody`', correct: true, why: '`MethodArgumentNotValidException` is a framework exception too.' },
      { text: 'A domain exception annotated `@ResponseStatus(NOT_FOUND)`', correct: false, why: 'It goes through `ResponseStatusExceptionResolver` and Boot\'s `/error` page, as recorded in set-up B.' },
      { text: 'An unexpected `IllegalStateException`', correct: false, why: 'It ends on Boot\'s `/error` page as a 500 unless you enable 7.1\'s `renderUnhandledExceptions(true)`.' },
    ],
  },
  {
    id: 'm04-q08',
    type: 'short',
    prompt: 'Which `WebMvcConfigurer` method do you override to call `renderUnhandledExceptions(true)` in Framework 7.1?',
    accept: ['configureProblemDetails', 'configureProblemDetails(ProblemDetailsConfigurer)', '/^configureproblemdetails(\\(.*\\))?$/i'],
    answer: '`configureProblemDetails(ProblemDetailsConfigurer configurer)`, then `configurer.renderUnhandledExceptions(true)`.',
    why: 'It installs `ProblemDetailExceptionHandler` as a last resort after your own handlers; unknown exceptions become a 500 problem detail without the message (lesson 4.4).',
  },
  {
    id: 'm04-q09',
    type: 'single',
    prompt: 'The order-history API must page through 50 million orders without slowing down on deep pages. Which design fits?',
    options: [
      { text: 'Keyset pagination on `(placed_at, id)` with a matching composite index and an opaque cursor', correct: true, why: 'Each page is one index seek, and inserts cause no repeats; the recorded deep page read 20 index entries instead of 200,020 (lesson 4.5).' },
      { text: '`OFFSET` and `LIMIT` with an exact total for page numbers', correct: false, why: 'The offset reads and discards every earlier row, and the count reads them all again on every request.' },
      { text: 'Spring Data `Slice` with page numbers', correct: false, why: '`Slice` drops the count but still uses an offset that grows with depth.' },
      { text: 'Load the customer\'s orders once and page them in memory', correct: false, why: 'Memory grows with the data, and the copy goes stale.' },
    ],
  },
  {
    id: 'm04-q10',
    type: 'multi',
    prompt: 'Which statements about the recorded idempotent `POST /payments` are true? Select all that apply.',
    options: [
      { text: '`INSERT ... ON CONFLICT DO NOTHING` on (client, key) decides which request does the work.', correct: true, why: 'The unique constraint lets exactly one concurrent request own the key.' },
      { text: 'A retry with the same key and body receives the stored response.', correct: true, why: 'The replay returned the same `pay-000001` and PaySetu was not called again.' },
      { text: 'The same key with a different amount receives `422`.', correct: true, why: 'The fingerprint did not match; the draft prescribes 422.' },
      { text: 'Checking for the key with a `SELECT` before inserting it is equally safe.', correct: false, why: 'Two concurrent retries both find no key and both charge.' },
      { text: 'A retry while the first request is still running receives `409`.', correct: true, why: 'Recorded 200 ms after its twin; the first request then completed with 201, and the code adds `Retry-After: 1` to the 409.' },
    ],
  },
  {
    id: 'm04-q11',
    type: 'single',
    prompt: '`GET /stores` is mapped once with `version = "1.0+"`; `/products/{sku}` has mappings for 1.0 and 2.0. A client sends `GET /stores` with `API-Version: 2.0`. What happens?',
    options: [
      { text: 'The `1.0+` method answers, because a baseline serves later versions too', correct: true, why: 'Recorded: the store list came back for 2.0 without a second mapping (lesson 4.6).' },
      { text: '`400`, because `/stores` has no 2.0 mapping', correct: false, why: '2.0 is supported, since it appears in the products mapping, and the baseline matches it.' },
      { text: '`404`, because no mapping has version 2.0 for this path', correct: false, why: 'Baseline mappings exist for exactly this case.' },
      { text: 'The request is redirected to `/v2/stores`', correct: false, why: 'Spring never rewrites paths for versions.' },
    ],
  },
  {
    id: 'm04-q12',
    type: 'short',
    prompt: 'Which Boot 4.2 property makes Spring MVC read the API version from the `API-Version` request header? Give the full property name.',
    accept: ['spring.mvc.apiversion.use.header', 'spring.mvc.apiversion.use.header=API-Version', '/^spring\\.mvc\\.apiversion\\.use\\.header(\\s*=\\s*api-version)?$/i'],
    answer: '`spring.mvc.apiversion.use.header=API-Version`',
    why: 'Its siblings are `use.query-parameter`, `use.path-segment` and `use.media-type-parameter[<type>]`, plus `default`, `required` and `supported` (checked in Boot 4.2\'s `WebMvcProperties`).',
  },
  {
    id: 'm04-q13',
    type: 'single',
    prompt: 'Which statement about `ShallowEtagHeaderFilter` is true?',
    options: [
      { text: 'It hashes the response body, so it saves bandwidth with `304`s but the handler still runs', correct: true, why: 'Recorded: two requests, one `200` and one `304`, two builds of the price list (lesson 4.7).' },
      { text: 'It prevents lost updates by checking `If-Match` before the handler runs', correct: false, why: 'The ETag exists only after the handler has produced the body, so it cannot guard writes.' },
      { text: 'It reads the entity\'s `@Version` to build the ETag', correct: false, why: 'It knows nothing about entities; it computes an MD5 hash of the bytes.' },
      { text: 'It is enabled by default in Boot 4.2', correct: false, why: 'You register it yourself, as the recorded `FilterRegistrationBean` does.' },
    ],
  },
  {
    id: 'm04-q14',
    type: 'order',
    prompt: 'Put the steps of a safe concurrent price change in order.',
    items: [
      'The admin screen reads the product and receives `ETag: "v3"`',
      'The store manager edits the price on screen',
      'The screen sends `PUT` with `If-Match: "v3"`',
      'The service evaluates the precondition and writes with `WHERE version = 3` in one atomic step',
      'The service answers `200` with `ETag: "v4"`, or `412` if someone else changed the product first',
    ],
    why: 'The ETag travels from the read to the write, and the server checks it atomically with the update; a stale copy gets 412 and must be read again (lesson 4.7).',
  },
];

const cheatsheets = [
  {
    id: 'cs-http-status',
    title: 'HTTP status codes',
    intro: 'The status codes a Rasoi Rush API uses, the headers that must travel with them, and the Spring MVC exceptions that produce them (Spring Framework 7.1.1, Boot 4.2.1).',
    sections: [
      {
        title: 'Success and redirection',
        md: `| Code | Use it when | In Spring MVC |
|---|---|---|
| \`200 OK\` | a read or an update returns a body | the default for a returned value |
| \`201 Created\` | a new resource exists; send \`Location\` | \`ResponseEntity.created(uri).body(dto)\` |
| \`202 Accepted\` | work will finish later; send \`Location\` of a status resource | \`ResponseEntity.accepted().location(uri)\` |
| \`204 No Content\` | success with nothing to return | \`ResponseEntity.noContent().build()\` |
| \`304 Not Modified\` | a conditional GET found the client's copy current | \`webRequest.checkNotModified(etag)\` |
| \`303 See Other\` | point the client at a result with GET | \`ResponseEntity.status(SEE_OTHER).location(uri)\` |`,
      },
      {
        title: 'Client errors (4xx)',
        md: `| Code | Use it when |
|---|---|
| \`400 Bad Request\` | malformed syntax, wrong types, failed field validation, unknown or missing API version |
| \`401 Unauthorized\` | no valid credentials; send \`WWW-Authenticate\` |
| \`403 Forbidden\` | known caller, not allowed (or \`404\` to hide that the resource exists) |
| \`404 Not Found\` | nothing at this URI |
| \`405 Method Not Allowed\` | the URI exists, the method does not; send \`Allow\` |
| \`406 Not Acceptable\` | no representation matches \`Accept\` |
| \`409 Conflict\` | conflicts with current state: duplicate SKU, wrong order state, idempotency key in progress |
| \`410 Gone\` | removed for good, for example a retired endpoint |
| \`412 Precondition Failed\` | \`If-Match\` or \`If-Unmodified-Since\` failed |
| \`415 Unsupported Media Type\` | the request \`Content-Type\` cannot be read |
| \`422 Unprocessable Content\` | well formed but breaks a business rule; idempotency key reused with another body |
| \`428 Precondition Required\` | the endpoint requires \`If-Match\` |
| \`429 Too Many Requests\` | rate limit exceeded; send \`Retry-After\` |`,
      },
      {
        title: 'Server errors (5xx)',
        md: `| Code | Use it when |
|---|---|
| \`500 Internal Server Error\` | an unexpected failure; never include the exception message |
| \`502 Bad Gateway\` | a gateway got an invalid response from an upstream service |
| \`503 Service Unavailable\` | overloaded, starting or in maintenance; send \`Retry-After\` (also Spring's answer to an async timeout) |
| \`504 Gateway Timeout\` | a gateway gave up waiting for an upstream service |`,
      },
      {
        title: 'Headers that belong to a status',
        md: `| Status | Header | Example |
|---|---|---|
| \`201\`, \`202\` | \`Location\` | \`/orders/RR-PNQ-2027-000123\`, \`/imports/imp-0001\` |
| \`202\`, \`429\`, \`503\`, idempotency \`409\` | \`Retry-After\` | \`1\` (seconds) or an HTTP date |
| \`401\` | \`WWW-Authenticate\` | \`Bearer realm="rasoi-rush"\` |
| \`405\` | \`Allow\` | \`GET,HEAD,QUERY,OPTIONS\` |
| \`200\` and \`304\` on cacheable reads | \`ETag\`, \`Last-Modified\`, \`Cache-Control\`, \`Vary\` | \`"v4"\`, \`max-age=300, public\`, \`Accept\` |
| deprecated API version | \`Deprecation\`, \`Sunset\`, \`Link\` | \`@1799951400\`, \`Wed, 30 Jun 2027 18:30:00 GMT\` |
| any error | \`Content-Type\` | \`application/problem+json\` |`,
      },
      {
        title: 'Spring exception to status',
        md: `| Exception | Status |
|---|---|
| \`MethodArgumentNotValidException\`, \`HandlerMethodValidationException\` | 400 |
| \`HttpMessageNotReadableException\`, \`TypeMismatchException\`, \`MissingServletRequestParameterException\` | 400 |
| \`ServletRequestBindingException\` (including the 7.1.1 binding depth limit) | 400 |
| \`MissingApiVersionException\`, \`InvalidApiVersionException\` | 400 |
| \`NoResourceFoundException\` | 404 |
| \`HttpRequestMethodNotSupportedException\` | 405 |
| \`HttpMediaTypeNotAcceptableException\` | 406 |
| \`HttpMediaTypeNotSupportedException\` | 415 |
| \`MethodValidationException\`, \`MissingPathVariableException\`, \`HttpMessageNotWritableException\` | 500 |
| \`AsyncRequestTimeoutException\` | 503 |
| \`ResponseStatusException\`, \`ErrorResponseException\`, \`@ResponseStatus\` | the declared status |
| \`jakarta.validation.ConstraintViolationException\` (not mapped) | 500 |`,
      },
    ],
  },
];

export default {
  id: 'm04',
  num: 4,
  phase: 2,
  title: 'REST APIs with Spring MVC',
  intro:
    'It is launch week at Rasoi Rush: the catalogue API goes live for the Android app, the store tablets and two partners, and every mistake in its HTTP becomes somebody else\'s bug. Retries create duplicate orders, a stack trace leaks a database host, a deep "all products" page times out, a price edit silently overwrites another, and a new price format breaks installed apps. This module builds the API skills that prevent each of those: correct methods and status codes, the Spring MVC pipeline, Bean Validation with Indian PIN code and GSTIN rules, RFC 9457 problem details, keyset pagination and idempotency keys, Framework 7 API versioning, and contracts with ETags and linted OpenAPI. Every example is a recorded Boot 4.2.1 run on Java 25. The lab *The catalogue API* puts it together, and the checkpoint asks you to build two endpoints from a specification in 45 minutes.',
  objectives: [
    'Choose methods and status codes by their semantics, including `QUERY`, safe retries, caching headers and content negotiation.',
    'Trace a request through filters, `DispatcherServlet`, handler mappings, argument resolvers, Jackson 3 converters and exception resolvers, and return record DTOs instead of entities.',
    'Validate requests with Bean Validation, cascading into nested records and lists, with custom PIN code and GSTIN constraints, and predict which exception and status each entry point produces.',
    'Return RFC 9457 problem details from one error catalogue, using Framework 7.1\'s opt-in rendering of unhandled exceptions and an interceptor for `instance`.',
    'Design resources, paginate large tables with keyset cursors, apply JSON Merge Patch, run long jobs behind `202`, and make `POST /payments` idempotent.',
    'Version an API with Framework 7\'s `version` attribute and `spring.mvc.apiversion.*`, and retire old versions with deprecation and sunset headers.',
    'Publish a linted OpenAPI contract with springdoc and Spectral, and prevent lost updates with ETags, `If-Match`, `412` and `428`.',
  ],
  lessons: [l4_1, l4_2, l4_3, l4_4, l4_5, l4_6, l4_7],
  quiz,
  closing: {
    type: 'checkpoint',
    id: 'cp-m04',
    title: 'Checkpoint: Spring and REST',
    minutes: 65,
    steps: [
      {
        title: 'Mixed test',
        minutes: 10,
        kind: 'mixed-quiz',
        from: ['m02', 'm03', 'm04'],
        count: 12,
        body: 'Twelve questions drawn from the Spring container, Boot internals and this module, interleaved. You have about 50 seconds per question, which is the pace of a technical screen. Answer each before revealing it, aim for 10 or more, and turn every miss into a card with **Make a card**.',
      },
      {
        title: 'Practical: Two endpoints from an OpenAPI spec',
        minutes: 45,
        kind: 'practical',
        body: 'Implement the two endpoints described in the given `openapi.yaml`, with validation and RFC 9457 problem details exactly as specified, until the acceptance tests pass. Read the whole specification first, then work through the checklist. Run the verify script, and open the model solution only after your attempt.',
      },
      { title: 'Spoken question', minutes: 10, kind: 'spoken' },
    ],
    spoken: {
      q: 'On the second day of launch week, the Android team reports three problems with the catalogue API: price edits from store tablets sometimes disappear, the "all products" screen gets slower the further people scroll and sometimes shows the same item twice, and a failed price update showed a database host name in the app. Explain the cause of each and your fix, then explain how you will ship the new price format next month without breaking installed apps.',
      points: [
        'Lost edits are a lost update: two tablets read the same version and the later write wins; fix with strong version ETags, `If-Match`, `412` for stale and `428` for missing preconditions, and an atomic version check in the `UPDATE` or `@Version`.',
        'Slow and repeating pages come from `OFFSET` pagination: deep offsets scan and discard rows, and inserts shift pages; fix with a keyset cursor on a unique sort key and a matching index, and drop or estimate the total count.',
        'The leaked host name means an exception message reached the client; return RFC 9457 problem details from one advice and catalogue, enable Framework 7.1\'s `renderUnhandledExceptions(true)` so unknown failures become a 500 without detail, and log the exception with the correlation ID.',
        'Mentions `instance`, set from the correlation ID by an `ErrorResponse.Interceptor`, so support can find the failed request.',
        'Versions the breaking price change: Framework 7 `version` mappings for 1.0 and 2.0, `spring.mvc.apiversion.use.header` with a default of 1.0, a baseline for unchanged endpoints, and deprecation and sunset headers for 1.0.',
        'Keeps the contract honest: springdoc document per version, Spectral lint and an additive-change check in CI, and per-version traffic metrics before the sunset.',
      ],
      model:
        'The disappearing edits are lost updates. Two tablets read toned milk at version 3, both edit it, and the second PUT overwrites the first because nothing compares versions. I would put a strong ETag on every product response, built from the row version, and require If-Match on updates: no header gets 428 Precondition Required, a stale one gets 412 Precondition Failed, and the tablet reloads and shows what changed. The check has to be atomic with the write, so the UPDATE says "where version equals the expected version" and checks the row count, or JPA\'s @Version does it. The scrolling problem is offset pagination. A deep page with OFFSET makes PostgreSQL read and discard every earlier row, and our recorded test read 200,020 index entries to return 20; and a product inserted while someone scrolls pushes every row down, so the next page repeats one. I would switch to keyset pagination: sort by name plus SKU, index those columns, return an opaque cursor for the last row, and drop the exact total. The host name means an exception message reached the client. I would route every error through one @RestControllerAdvice that returns RFC 9457 problem details from our catalogue, switch on Framework 7.1\'s renderUnhandledExceptions so anything unmapped becomes a 500 without a detail, and set instance from the correlation ID with an ErrorResponse.Interceptor, so support can find the log line that holds the real cause. Finally, the new price format changes a field from a number to an object, which is breaking, so it needs version 2.0. With Framework 7 I map the product endpoint twice, version 1.0 and 2.0, read the version from an API-Version header with a default of 1.0 so installed apps keep working, and use baseline mappings like 1.0 plus for endpoints that did not change. Version 1.0 gets Deprecation, Sunset and Link headers, the OpenAPI document for each version is linted and diffed in CI, and I watch traffic per version before switching 1.0 off.',
    },
  },
  summary: `An HTTP API is a set of promises; this module is about keeping them under retries, errors, growth and change.

- **4.1** Safe methods ask for no change; idempotent ones can be repeated (\`PUT\`, \`DELETE\`); \`POST\` cannot. \`QUERY\` is a safe read with a body, minimally supported in Framework 7.1. Pick status codes by the client's next action.
- **4.2** Filters, then \`DispatcherServlet\`: handler mapping, interceptors, argument resolvers and Jackson 3 converters, controller, return value handler, exception resolvers. Jackson 3 rejects missing primitives. Return records, never entities.
- **4.3** Constraints on records, \`@Valid\` to cascade; body errors and parameter errors are 400, a \`@Validated\` service throws a 500 unless mapped; business rules live in the service.
- **4.4** RFC 9457 problem details from one catalogue; Boot's property covers framework exceptions only; 7.1 adds opt-in rendering of unhandled exceptions and no longer sets \`instance\`.
- **4.5** Nouns and hierarchy; keyset cursors for big lists; merge patch with \`null\` meaning remove; \`202\` for long jobs; idempotency keys decided by a unique constraint.
- **4.6** Evolve additively; version breaking changes with \`version = "2.0"\` and \`spring.mvc.apiversion.*\`; deprecate with \`Deprecation\` and \`Sunset\`.
- **4.7** Lint the OpenAPI contract in CI; strong ETags with \`If-Match\`, \`412\` and \`428\`; binding depth 5 since 7.1.1.

| Situation | Choose |
|---|---|
| Large search input, no side effects | \`QUERY\` where every hop supports it, otherwise \`POST\` to a search resource |
| Retrying a payment | \`POST\` with an \`Idempotency-Key\` |
| Business rule broken | \`422\` problem detail from the catalogue |
| Deep list over millions of rows | keyset cursor plus a matching index |
| Breaking field change | a new API version, the old one deprecated with a sunset date |
| Two editors, one product | ETag plus \`If-Match\`, atomic version check |
| Contract between teams | API-first OpenAPI, linted and diffed in CI |

#### Top traps

1. Side effects behind \`GET\`, or automatic retries of \`POST\`.
2. Entities as request or response bodies.
3. \`@Validated\` on controllers, or a missing \`@Valid\` on nested records.
4. Exception messages in \`detail\`; assuming Boot's property makes every error a problem detail.
5. \`OFFSET\` on huge tables, and cursors without a unique tie-breaker.
6. "Select, then insert" idempotency checks.
7. Path versioning with unversioned paths, and header versioning without \`Vary\`.
8. Updates that skip \`If-Match\`, or check it non-atomically.`,
  cheatsheets,
  refs: [
    { title: 'RFC 9110: HTTP Semantics', url: 'https://www.rfc-editor.org/rfc/rfc9110.html' },
    { title: 'Spring Framework reference: Spring Web MVC', url: 'https://docs.spring.io/spring-framework/reference/web/webmvc.html' },
    { title: 'RFC 9457: Problem Details for HTTP APIs', url: 'https://www.rfc-editor.org/rfc/rfc9457.html' },
    { title: 'Spring Boot reference: Servlet web applications', url: 'https://docs.spring.io/spring-boot/reference/web/servlet.html' },
    { title: 'OpenAPI Specification 3.1.1', url: 'https://spec.openapis.org/oas/v3.1.1.html' },
  ],
};
