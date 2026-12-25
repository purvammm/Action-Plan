// Lesson 4.4 · Errors as problem details (RFC 9457)
export default {
  id: 'l4-4',
  num: '4.4',
  title: 'Errors as problem details (RFC 9457)',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l4-3'],
  simple:
    'When a request fails, the client needs a reason it can act on, not a stack trace. RFC 9457 defines a standard JSON shape for errors, with a type, a title, the status, a detail and an instance, sent as `application/problem+json`. Spring builds these problem details from exceptions in one place, so every endpoint fails in the same way.',
  analogy: {
    text:
      'Indian Railways handles refund claims with a standard form. Whatever the station, the receipt names a numbered reason ("train late by more than three hours"), a short title, the facts of your journey and a reference number for your case. The clerk never staples the internal fault log to it. An app could act on the reason number without reading the prose, and the reference number lets the support desk find your case later.',
    limit:
      'A clerk who meets an unusual case still writes it up properly; Spring cannot. An exception you never mapped becomes a generic 500 with no detail, which is safe but tells the client nothing until you add that failure to your catalogue.',
  },
  how: `#### The RFC 9457 shape

RFC 9457 (July 2023, replacing RFC 7807) defines a problem detail as a JSON object served with the media type \`application/problem+json\`:

| Member | Meaning | Rasoi Rush example |
|---|---|---|
| \`type\` | a URI that identifies the kind of problem; absent means \`about:blank\` | \`https://api.rasoirush.in/problems/delivery-not-available\` |
| \`title\` | a short summary, the same for every occurrence of that type | "Delivery not available" |
| \`status\` | the HTTP status, repeated for convenience | \`422\` |
| \`detail\` | what went wrong this time, written for the client | "Store PNQ-BANER does not deliver to PIN code 560102" |
| \`instance\` | a URI that identifies this occurrence | \`urn:rasoirush:correlation:a1b2c5\` |
| extensions | any further members | \`storeCode\`, \`pinCode\`, or an \`errors\` array |

Clients branch on \`type\`, people read \`title\` and \`detail\`, and support teams search logs by \`instance\`.

#### Spring's building blocks

\`ProblemDetail\` is the body: \`ProblemDetail.forStatusAndDetail(status, detail)\`, then \`setType\`, \`setTitle\`, \`setInstance\` and \`setProperty("sku", ...)\` for extensions. In Framework 7 \`type\` is unset by default, which RFC 9457 reads as \`about:blank\`. \`ErrorResponse\` is the interface that every web exception of the framework implements (\`MethodArgumentNotValidException\`, \`HttpRequestMethodNotSupportedException\`, \`NoResourceFoundException\`, \`ResponseStatusException\` and the API-version exceptions of lesson 4.6); extend \`ErrorResponseException\` to give your own exceptions a status and a body. \`ResponseEntityExceptionHandler\` is a base \`@ControllerAdvice\` with one handler per framework exception; extend it in a \`@RestControllerAdvice\` and override the methods you want to shape, such as \`handleMethodArgumentNotValid\`. Its \`type\`, \`title\` and \`detail\` can come from the \`MessageSource\` under the codes \`problemDetail.type.<exception class>\`, \`problemDetail.title.<exception class>\` and \`problemDetail.<exception class>\`; the recorded catalogue set the type of a \`405\` that way. Jackson 3 writes the standard members alphabetically and the extensions after them.

#### What Boot and Framework 7.1 give you

The same three failures, recorded under three set-ups:

| Set-up | Malformed JSON | \`@ResponseStatus\` exception | Unexpected exception |
|---|---|---|---|
| Boot defaults | \`/error\` JSON | \`/error\` JSON | \`/error\` JSON, \`500\` |
| \`spring.mvc.problemdetails.enabled=true\` | problem detail | \`/error\` JSON | \`/error\` JSON, \`500\` |
| plus \`renderUnhandledExceptions(true)\` | problem detail | problem detail, \`404\` | problem detail, \`500\`, no \`detail\` |

{{diagram:l4-4-resolution}}

Boot's property registers \`ProblemDetailsExceptionHandler\`, a \`ResponseEntityExceptionHandler\`, unless you declare one yourself. It covers framework exceptions only: the \`@ResponseStatus\` exception still went through \`ResponseStatusExceptionResolver\` and Boot's error page. Framework 7.1 adds an opt-in last resort. \`WebMvcConfigurer.configureProblemDetails(configurer -> configurer.renderUnhandledExceptions(true))\` installs \`ProblemDetailExceptionHandler\` after all your \`@ExceptionHandler\` methods: \`ErrorResponse\` exceptions are rendered as they are, \`@ResponseStatus\` and \`ResponseStatusException\` keep their status, framework exceptions get the same answer as from \`ResponseEntityExceptionHandler\`, and anything else becomes a \`500\` without \`detail\`. The exception message never reaches the client; the handler logs unexpected 5xx errors at ERROR with the stack trace (recorded) and the rest at DEBUG. A \`viewResolver\` option renders HTML error pages for browsers that prefer HTML.

#### \`instance\` in 7.1

Until 7.0, Spring filled \`instance\` with the request path. That is not an identifier of an occurrence, so 7.1 stopped doing it: the recorded problem details have no \`instance\` until something sets it. Set it in the handler, or for every problem detail with an \`ErrorResponse.Interceptor\` registered through \`WebMvcConfigurer.addErrorResponseInterceptors\`. Its 7.1 method \`handleError(detail, errorResponse, request)\` also receives the request, which the recorded set-up used to turn the \`X-Correlation-Id: 7f3c9a10\` header of lesson 3.4 into \`urn:rasoirush:correlation:7f3c9a10\`. The interceptor also ran for problem details returned by the application's own handlers.

#### An error catalogue

A catalogue lists every problem the API can report, each with a stable \`type\` URI, a \`title\` and a status; the recorded \`ProblemType\` enum holds five. Publish it as documentation, put it in the OpenAPI file (lesson 4.7), and treat a \`type\` as permanent: never reuse it for another meaning and never change its title. Validation failures carry an \`errors\` extension in the style of RFC 9457 section 3, each entry with a JSON Pointer (\`#/deliverTo/pinCode\`) and a \`detail\`. Business rules get their own types with the facts the client needs as extensions, such as \`storeCode\` and \`pinCode\` for \`delivery-not-available\`.

#### No stack traces, no internals

Boot already sets \`server.error.include-stacktrace=never\` and \`include-message=never\`. Keep it that way, and never copy \`ex.getMessage()\` of an unexpected exception into \`detail\`: the recorded log kept "pricing-db.internal:5432 refused role catalogue_rw", while the client saw only \`Internal Server Error\` and an \`instance\` to quote to support.`,
  diagrams: [
    {
      id: 'l4-4-resolution',
      type: 'flow',
      title: 'How an exception becomes an error response',
      desc:
        'An exception is thrown. If an @ExceptionHandler matches it, in your @RestControllerAdvice or in the ResponseEntityExceptionHandler that spring.mvc.problemdetails.enabled registers, the client receives a problem detail from the catalogue. If no handler matches and renderUnhandledExceptions is on, Framework 7.1\'s ProblemDetailExceptionHandler renders a problem detail that keeps the declared status or uses 500 without a detail. If it is off, ResponseStatusExceptionResolver or DefaultHandlerExceptionResolver calls sendError, or the exception escapes, and Boot\'s /error page writes its own JSON with timestamp, status, error and path.',
      cols: 4,
      rows: 3,
      nodes: [
        { id: 'ex', label: 'Exception', sub: 'thrown in MVC', kind: 'danger', at: [0, 0] },
        { id: 'h', label: 'Handler matches?', sub: '@ExceptionHandler', kind: 'decision', at: [1, 0] },
        { id: 'adv', label: 'Your advice', sub: 'catalogue ProblemDetail', kind: 'service', at: [2, 0] },
        { id: 'p1', label: 'problem+json', sub: 'type, title, detail', kind: 'state', at: [3, 0] },
        { id: 'r', label: 'Render unhandled?', sub: '7.1 opt-in', kind: 'decision', at: [1, 1] },
        { id: 'pde', label: 'Last resort', sub: 'status kept or 500', kind: 'box', at: [2, 1] },
        { id: 'p2', label: 'problem+json', sub: 'no detail', kind: 'state', at: [3, 1] },
        { id: 'old', label: 'sendError', sub: 'older resolvers', kind: 'box', at: [2, 2] },
        { id: 'err', label: 'Boot /error JSON', sub: 'timestamp, status', kind: 'note', at: [3, 2] },
      ],
      edges: [
        { from: 'ex', to: 'h', style: 'call' },
        { from: 'h', to: 'adv', label: 'yes', style: 'call' },
        { from: 'adv', to: 'p1', style: 'call' },
        { from: 'h', to: 'r', label: 'no', style: 'call' },
        { from: 'r', to: 'pde', label: 'yes', style: 'call' },
        { from: 'pde', to: 'p2', style: 'call' },
        { from: 'r', to: 'old', label: 'no', style: 'call' },
        { from: 'old', to: 'err', style: 'call' },
      ],
    },
  ],
  example: {
    intro:
      'Two recorded runs. The first starts `catalogue-service` three times, with Boot\'s defaults, with `spring.mvc.problemdetails.enabled=true`, and with Framework 7.1\'s opt-in rendering plus an `ErrorResponse.Interceptor`, and sends the same three failing requests each time. The second is a `@WebMvcTest` of `order-service` with a small error catalogue: validation, an unknown product, a PIN code the store does not serve, a framework exception and an unexpected failure.',
    tabs: [
      { label: 'Three set-ups, three failures', example: 'm04/l4-4/defaults' },
      { label: 'An error catalogue (MockMvcTester)', example: 'm04/l4-4/error-catalogue' },
    ],
    after:
      'In the first run, Boot\'s property changed only the malformed-JSON response; the `@ResponseStatus` exception and the unexpected exception still produced Boot\'s `/error` shape, which is not `application/problem+json`. Only set-up C made every failure a problem detail, and only the interceptor produced an `instance`. Compare what the client saw for the unexpected failure (`500`, `Internal Server Error`) with the last two lines of the log, which kept the internal host name for the people who need it. In the catalogue run, every response shares one shape: validation errors carry JSON Pointers, the `422` names the store and the PIN code, the framework\'s `405` received its `type` and `title` from `messages.properties`, and the `500` has a catalogue type but no detail. The test also asserts that no body contains "Exception" or the database host.',
  },
  tryIt: [
    {
      id: 'l4-4-t1',
      type: 'predict',
      prompt:
        'A service sets only `spring.mvc.problemdetails.enabled=true`. A controller throws `ProductNotFoundException`, annotated `@ResponseStatus(HttpStatus.NOT_FOUND)`. What does the client receive?',
      options: [
        { text: '`404` with Boot\'s error JSON: `timestamp`, `status`, `error`, `path`', correct: true, why: 'Right, as in set-up B of the recorded run. Boot\'s handler covers framework exceptions; a `@ResponseStatus` exception is resolved by `ResponseStatusExceptionResolver`, which calls `sendError` and ends on Boot\'s error page.' },
        { text: '`404` with `application/problem+json`', correct: false, why: 'That needs Framework 7.1\'s `renderUnhandledExceptions(true)`, or an `@ExceptionHandler` for the exception.' },
        { text: '`500`, because the exception is not handled', correct: false, why: 'The annotation gives it a status; `ResponseStatusExceptionResolver` honours it.' },
        { text: '`404` with the exception message in `detail`', correct: false, why: 'Boot never includes the message by default (`server.error.include-message=never`).' },
      ],
    },
    {
      id: 'l4-4-t2',
      type: 'fixbug',
      prompt: 'A security review flags this advice. Click the line that leaks internal information to clients.',
      code: `@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {

    @ExceptionHandler
    ProblemDetail unexpected(Exception ex) {
        log.error("Unexpected failure", ex);
        ProblemDetail problem = ProblemDetail.forStatus(HttpStatus.INTERNAL_SERVER_ERROR);
        problem.setDetail(ex.getMessage());
        return problem;
    }
}`,
      bugLines: [8],
      fix: 'Do not copy the message. Leave `detail` empty (or a fixed sentence such as "Something went wrong; quote the instance to support"), set a catalogue `type`, and let an `ErrorResponse.Interceptor` add an `instance`. On 7.1 you can delete this handler and use `renderUnhandledExceptions(true)`, which never exposes the message.',
      why: 'Messages of unexpected exceptions contain host names, SQL fragments, file paths or credentials, as the recorded "pricing-db.internal:5432 refused role catalogue_rw" shows. They belong in the log, which the handler already writes.',
    },
    {
      id: 'l4-4-t3',
      type: 'match',
      prompt: 'Match each exception to the status Spring MVC gives it (Boot 4.2, problem details enabled).',
      pairs: [
        { left: '`MethodArgumentNotValidException`', right: '400' },
        { left: '`NoResourceFoundException`', right: '404' },
        { left: '`HttpRequestMethodNotSupportedException`', right: '405' },
        { left: '`HttpMediaTypeNotAcceptableException`', right: '406' },
        { left: 'An unmapped `IllegalStateException` with `renderUnhandledExceptions(true)`', right: '500 without detail' },
      ],
      why: 'Framework exceptions implement `ErrorResponse` and carry their own status. Everything you did not map gets a 500 from the last-resort handler, without the message.',
    },
  ],
  mistakes: [
    {
      mistake: 'Putting `ex.getMessage()`, exception class names or stack traces into `detail`.',
      fix: 'Write `detail` for the client from known facts (SKU, store, PIN code); log the exception once on the server, with the correlation ID that also appears in `instance`.',
    },
    {
      mistake: 'Assuming `spring.mvc.problemdetails.enabled=true` turns every error into a problem detail.',
      fix: 'It covers framework exceptions only. Map domain exceptions with `@ExceptionHandler`, and on Framework 7.1 add `renderUnhandledExceptions(true)` as the safety net.',
    },
    {
      mistake: 'A catch-all `@ExceptionHandler(Exception.class)` in an advice that does not extend `ResponseEntityExceptionHandler`.',
      fix: 'It catches framework exceptions too, so a `405` or `415` becomes a `500`. Extend `ResponseEntityExceptionHandler` (its specific handlers win), or drop the catch-all and use the 7.1 last resort.',
    },
    {
      mistake: 'Clients or tests that expect `instance` to hold the request path.',
      fix: 'Since 7.1 it is not set automatically. Set it deliberately with an `ErrorResponse.Interceptor`, for example from `X-Correlation-Id`, and assert that in tests.',
    },
    {
      mistake: 'Renaming a `type` URI or a `title` in a refactoring.',
      fix: 'Clients branch on `type`; treat it as part of the contract, like a field name. Change `detail` freely, never the identity of a problem.',
    },
    {
      mistake: 'Every service inventing its own error JSON.',
      fix: 'Share the catalogue and the advice in a small starter (lesson 3.2), so `catalogue-service`, `order-service` and `payment-service` fail identically.',
    },
  ],
  production:
    'Problem details pay off at 2 a.m. The Rasoi Rush app maps `type` URIs to screens ("this store does not deliver to your PIN code, try Kothrud"), so a new failure needs no app release if it reuses a known type. Support asks the customer for the `instance`, which carries the correlation ID that also appears in every log line of that request (lesson 3.4) and next to its trace (lesson 11.7). Log server errors once at ERROR with the stack trace, as the 7.1 last resort does, and keep 4xx out of error logs: a burst of `422`s is a product question, not an incident. Count errors by `type`, a low-cardinality tag, rather than by message. Since Framework 7.1, a 5xx produced by an exception resolver is recorded as the `error` of the HTTP server observation, so dashboards show the exception name where they used to show `none`. On security, keep details factual but minimal: do not reveal that a resource exists to a caller who may not see it (answer 404 rather than 403 for another customer\'s order, module 8), and never include internal host names, SQL or class names. Gateways and other services in front of you should speak the same format, so clients handle one error shape end to end.',
  deeper:
    'RFC 9457 changed little in the format compared with RFC 7807, but it added guidance for reporting several problems at once (the `errors` array pattern), created an IANA registry of common problem types, and clarified that `type` URIs need not resolve, although a resolvable page with human documentation is better. `ProblemDetail` stores extensions in a map that Spring\'s Jackson mix-in flattens into top-level members; for typed extensions, subclass `ProblemDetail` and add fields. The message codes also accept arguments: `problemDetail.<exception class>` for `TypeMismatchException` receives the property name and value, which is how localised detail strings are built with `Accept-Language`. `HandlerMethodValidationException` becomes "Validation failure" with status 400, while Spring\'s `MethodValidationException` from a `@Validated` bean becomes "Validation failed" with status 500, because invalid arguments to a service usually mean a server-side bug. If a client accepts only `application/xml`, the problem detail cannot be written as JSON; add a Jackson XML converter if such clients exist. Framework 7.1 also lets `ProblemDetailsConfigurer.viewResolver(...)` render an `ErrorResponseViewResolver` view for browsers, so one mapping serves both API clients and HTML pages.',
  interview: {
    answer:
      'Every service returns RFC 9457 problem details: application/problem+json with a type URI that clients branch on, a stable title, the status, a detail written for the client and an instance that identifies the occurrence. I keep an error catalogue, one type per problem, and map exceptions in one @RestControllerAdvice that extends ResponseEntityExceptionHandler, so framework errors such as 405 or 415 come out in the same shape. Validation errors carry an errors array with JSON Pointers. On Spring Framework 7.1 I also switch on renderUnhandledExceptions, so anything unmapped becomes a 500 without the exception message, and since 7.1 no longer fills instance with the path, an ErrorResponse.Interceptor sets it from the correlation ID. Stack traces and internal messages only go to the log.',
    followUps: [
      {
        q: 'What goes in type, title and detail?',
        a: '`type` is the stable identifier of the kind of problem, a URI clients can switch on. `title` is its fixed human summary. `detail` describes this occurrence with facts the client can use, such as the store and PIN code, never internal messages.',
      },
      {
        q: 'What changed in Spring Framework 7.1?',
        a: 'Rendering every unhandled exception as a problem detail became an opt-in option, `ProblemDetailsConfigurer.renderUnhandledExceptions(true)`, which gives unknown failures a 500 without detail. And `instance` is no longer set to the request path automatically; you set it, typically with an `ErrorResponse.Interceptor`.',
      },
    ],
  },
  recall: {
    line: 'RFC 9457: type (stable URI), title, status, detail (this occurrence, safe), instance (occurrence id), extensions; ProblemDetail, ErrorResponse, ResponseEntityExceptionHandler; Boot\'s property covers framework exceptions only; 7.1: renderUnhandledExceptions(true) opt-in and no automatic instance.',
    cards: [
      { front: 'Which members does RFC 9457 define for a problem detail?', back: '`type`, `title`, `status`, `detail` and `instance`, plus any extension members, served as `application/problem+json`.' },
      { front: 'What does `spring.mvc.problemdetails.enabled=true` cover?', back: 'Framework exceptions, through Boot\'s `ProblemDetailsExceptionHandler` (a `ResponseEntityExceptionHandler`). `@ResponseStatus` and unexpected exceptions still end on Boot\'s `/error` page unless you map them or enable 7.1\'s last resort.' },
      { front: 'How do you render every unhandled exception as a problem detail in Framework 7.1?', back: 'Override `WebMvcConfigurer.configureProblemDetails` and call `configurer.renderUnhandledExceptions(true)`. Unknown exceptions then become a 500 without detail, logged at ERROR.' },
      { front: 'Why is `instance` empty in Framework 7.1 problem details?', back: 'Spring stopped setting it to the request path, which is not an occurrence identifier. Set it yourself, for example with an `ErrorResponse.Interceptor` that uses the correlation ID.' },
    ],
  },
  quick: [
    {
      id: 'l4-4-q1',
      type: 'single',
      prompt: 'Which media type identifies an RFC 9457 problem detail in JSON?',
      options: [
        { text: '`application/problem+json`', correct: true, why: 'Registered by RFC 9457 (and RFC 7807 before it); Spring sets it for every `ProblemDetail` body.' },
        { text: '`application/json`', correct: false, why: 'Generic JSON says nothing about the shape; clients cannot tell an error body from a resource.' },
        { text: '`application/error+json`', correct: false, why: 'No such registered type.' },
        { text: '`text/problem`', correct: false, why: 'No such registered type.' },
      ],
    },
    {
      id: 'l4-4-q2',
      type: 'multi',
      prompt: 'In a Boot 4.2 service with `renderUnhandledExceptions(true)`, what is true about an unexpected `IllegalStateException`? Select all that apply.',
      options: [
        { text: 'The client gets `500` with `application/problem+json`.', correct: true, why: 'Recorded in set-up C.' },
        { text: 'The response contains no `detail`.', correct: true, why: 'The last-resort handler never exposes the message.' },
        { text: 'The exception is logged at ERROR with its stack trace.', correct: true, why: 'Unexpected 5xx errors are logged at ERROR; the recorded log shows the line and the exception.' },
        { text: 'The response contains `instance` with the request path.', correct: false, why: 'Since 7.1 nothing sets `instance` automatically.' },
      ],
    },
    {
      id: 'l4-4-q3',
      type: 'short',
      prompt: 'Which Spring interface do you implement to change every problem detail right before it is rendered, for example to set `instance`?',
      accept: ['ErrorResponse.Interceptor', 'Interceptor', '/^(org\\.springframework\\.web\\.)?errorresponse\\.interceptor$/i'],
      answer: '`ErrorResponse.Interceptor`, registered with `WebMvcConfigurer.addErrorResponseInterceptors`.',
      why: 'In 7.1 its `handleError(detail, errorResponse, request)` variant also receives the request, which the recorded run used to read `X-Correlation-Id`.',
    },
  ],
  refs: [
    { title: 'RFC 9457: Problem Details for HTTP APIs', url: 'https://www.rfc-editor.org/rfc/rfc9457.html' },
    { title: 'Spring Framework reference: Error responses', url: 'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html' },
    { title: 'Spring Framework 7.1 release notes', url: 'https://github.com/spring-projects/spring-framework/wiki/Spring-Framework-7.1-Release-Notes' },
  ],
};
