// Lesson 4.2 · Inside Spring MVC
export default {
  id: 'l4-2',
  num: '4.2',
  title: 'Inside Spring MVC',
  minutes: 60,
  label: 'Core',
  prereqs: ['l4-1', 'l2-4'],
  simple:
    'A request first passes through servlet filters and then reaches a single `DispatcherServlet`. It finds the controller method, turns parts of the request into that method\'s arguments, calls it, and turns the return value into JSON. When something throws, a chain of exception resolvers turns the exception into an error response. What you return should be a record designed for the API, never a database entity.',
  analogy: {
    text:
      'Picture the order desk at the Baner dark store. A guard at the gate checks everyone who comes in (the filters). The dispatcher reads each order slip and looks up which packing station handles it (the handler mapping). A helper unpacks the slip into exactly the items that station expects (argument resolvers and message converters), the packer does the work (your controller), and the dispatch counter seals the bag and prints the label (the return value handler and converter). When something goes wrong at any point, the complaints desk writes the standard note (the exception resolvers).',
    limit:
      'Store staff improvise; Spring MVC does not. Each step is an ordered list of beans, the first one that declares it supports the input wins, and nothing adapts unless you configure it.',
  },
  how: `#### The path of a request

Tomcat takes a connection and gives the request a thread, from a pool of at most 200 by default (\`server.tomcat.threads.max\`), or a virtual thread with \`spring.threads.virtual.enabled=true\` (module 12). The request then runs through the *servlet filter chain*. Boot registers \`CharacterEncodingFilter\` first, then \`FormContentFilter\` and \`RequestContextFilter\`; Actuator adds \`ServerHttpObservationFilter\`, Spring Security adds its own chain (module 8), and every \`Filter\` bean you declare joins in its \`@Order\`. A filter may answer by itself and never call the next one, which is how a \`401\` happens before any controller code. Then comes the one servlet that handles everything: \`DispatcherServlet\`, whose \`doDispatch\` method runs the steps below.

{{diagram:l4-2-pipeline}}

#### Finding the handler

\`DispatcherServlet\` asks each \`HandlerMapping\`, in order, for a handler. The recorded order in a Boot 4.2 service is \`RouterFunctionMapping\` (functional endpoints), \`RequestMappingHandlerMapping\` (your \`@RequestMapping\` methods), \`WelcomePageHandlerMapping\`, \`BeanNameUrlHandlerMapping\`, \`WelcomePageNotAcceptableHandlerMapping\` and \`SimpleUrlHandlerMapping\`, which serves static resources for \`/**\`. \`RequestMappingHandlerMapping\` matches a \`RequestMappingInfo\`: the path pattern, the method, \`params\`, \`headers\`, \`consumes\`, \`produces\` and, since Framework 7, the API \`version\`. When the path matches but something else does not, it raises the precise error: \`405\` for the method, \`415\` for \`consumes\`, \`406\` for \`produces\`. When nothing matches, the request falls through to the static-resource mapping, which raises \`NoResourceFoundException\`, and that becomes \`404\`. The result is a \`HandlerExecutionChain\`: the handler method plus the \`HandlerInterceptor\`s that apply to it. \`preHandle\` runs before the handler and can stop the request; \`afterCompletion\` always runs at the end, as the recorded trace shows for every request.

#### Arguments, bodies and Jackson 3

\`RequestMappingHandlerAdapter\` invokes the method. For each parameter it asks its argument resolvers, 28 of them in the recorded service, for the first one that supports it: \`PathVariableMethodArgumentResolver\` for \`@PathVariable\`, \`RequestParamMethodArgumentResolver\` for \`@RequestParam\`, and \`RequestResponseBodyMethodProcessor\` for \`@RequestBody\`. The last one picks an \`HttpMessageConverter\` by the request's \`Content-Type\`. The recorded list is \`ByteArrayHttpMessageConverter\`, \`StringHttpMessageConverter\`, \`FormHttpMessageConverter\`, \`ResourceHttpMessageConverter\`, \`ResourceRegionHttpMessageConverter\`, \`MultipartHttpMessageConverter\` (new in 7.1) and \`JacksonJsonHttpMessageConverter\`, which uses Jackson 3 (\`tools.jackson\` packages). After reading, any \`RequestBodyAdvice\` runs, then \`@Valid\` validation (lesson 4.3).

Boot 4.2 uses Jackson 3's own defaults, and several of them change what clients see:

| Setting (Jackson 3.1.9) | Boot 3 with Jackson 2 | Boot 4.2 with Jackson 3 |
|---|---|---|
| \`FAIL_ON_NULL_FOR_PRIMITIVES\` | off: a missing \`int\` became 0 | on: \`{}\` for \`int delta\` is a \`400\` (recorded) |
| \`FAIL_ON_UNKNOWN_PROPERTIES\` | off (Boot switched it off) | off (Jackson 3 default) |
| \`SORT_PROPERTIES_ALPHABETICALLY\` | off | on, except creator properties: record components keep their order (recorded) |
| \`WRITE_DATES_AS_TIMESTAMPS\` | off (Boot switched it off) | off: ISO-8601 strings |
| \`FAIL_ON_TRAILING_TOKENS\` | off | on: \`{...} xyz\` is rejected |

\`spring.jackson.use-jackson2-defaults=true\` restores the Boot 3 behaviour during a migration. Jackson 3 exceptions extend \`RuntimeException\` instead of \`IOException\`, and the annotations stay in \`com.fasterxml.jackson.annotation\`. Customise the mapper with a \`JsonMapperBuilderCustomizer\`, not your own \`JsonMapper\` bean (lesson 3.2).

#### Return values and exception resolvers

The return value goes to the first of 15 return value handlers that supports it: \`HttpEntityMethodProcessor\` for \`ResponseEntity\`, \`RequestResponseBodyMethodProcessor\` for any value from a \`@RestController\`. Content negotiation picks the converter (lesson 4.1), \`ResponseBodyAdvice\` runs, and the converter writes the body. A \`ResponseEntity\` lets you set the status, \`Location\`, \`ETag\` and caching headers; \`@ResponseStatus(HttpStatus.CREATED)\` sets a fixed status.

If anything throws, the resolvers are tried in order. The recorded order is \`DefaultErrorAttributes\` (Boot's, which only records the exception for the error page), \`ExceptionHandlerExceptionResolver\` (\`@ExceptionHandler\` methods in the controller, then in \`@ControllerAdvice\` beans), \`ResponseStatusExceptionResolver\` (\`@ResponseStatus\` and \`ResponseStatusException\`) and \`DefaultHandlerExceptionResolver\` (framework exceptions to statuses, for example \`HttpMessageNotReadableException\` to \`400\`). The last two call \`response.sendError\`, so Tomcat makes a second, ERROR dispatch to \`/error\`, where Boot's \`BasicErrorController\` writes \`{"timestamp", "status", "error", "path"}\`. The recorded trace shows that second trip: \`preHandle ERROR -> BasicErrorController.error\`, and no second pass through the \`OncePerRequestFilter\`. Lesson 4.4 replaces this with RFC 9457 problem details.

#### Records for the API, never entities

A JPA entity is shaped by the schema and by Hibernate, not by the contract. Returned as JSON, every getter becomes a field: the recorded entity leaked \`costPricePaise\`, \`supplierCode\` and \`internalNotes\`. Bound from a request, every setter is writable: one \`PATCH\` that should only rename the product also set \`pricePaise\` to 100, so toned milk cost ₹1. OWASP calls both halves *broken object property level authorisation* (API3:2023). Lazy associations add \`LazyInitializationException\` or N+1 queries during serialisation (lesson 6.2), and every schema change becomes an API change. Use one record per direction instead: \`ProductView\` out and \`RenameProduct\` in. Jackson 3 ignores the unknown \`pricePaise\` on the way in, as the recorded run shows. Use the simulator below to push faulty requests through this pipeline and predict where each one stops.`,
  diagrams: [
    {
      id: 'l4-2-pipeline',
      type: 'layers',
      title: 'The Spring MVC request pipeline',
      desc:
        'A vertical stack from top to bottom. The Tomcat connector gives the request a thread. Servlet filters run next: encoding, observation, the security chain and your own filters; any of them can answer directly, for example with 401. DispatcherServlet then asks the handler mappings for a handler, which can end in 404, 405, 415 or 406. Interceptors run preHandle. Argument resolvers and message converters build the method arguments, reading JSON with Jackson 3 and running validation, which can end in 400. The controller method runs. A return value handler and a message converter write the response. Exception resolvers, at the bottom, turn an exception thrown by any stage into an error response.',
      layers: [
        { label: 'Tomcat connector', sub: 'a thread per request, 200 by default', kind: 'muted' },
        { label: 'Servlet filters', sub: 'encoding, observation, security, yours: can answer 401 or 403', kind: 'box' },
        { label: 'DispatcherServlet', sub: 'one servlet for every request', kind: 'accent' },
        { label: 'Handler mappings', sub: 'path, method, consumes, produces, version: 404, 405, 415, 406', kind: 'box' },
        { label: 'Interceptors: preHandle', sub: 'may stop the request', kind: 'box' },
        { label: 'Argument resolvers and converters', sub: '@PathVariable, @RequestBody via Jackson 3, @Valid: 400', kind: 'box' },
        { label: 'Controller method', sub: 'your code', kind: 'accent' },
        { label: 'Return value handler and converter', sub: 'ResponseEntity or record to JSON', kind: 'box' },
        { label: 'Exception resolvers', sub: '@ExceptionHandler, @ResponseStatus, framework defaults, then /error', kind: 'danger' },
      ],
      caption: 'Resolvers catch exceptions from DispatcherServlet down, not from filters.',
    },
  ],
  widget: 'request-tracer',
  example: {
    intro:
      'Two recorded runs. The first starts `catalogue-service` with a tracing filter, interceptor, body advices and exception resolver, prints the MVC infrastructure that `DispatcherServlet` uses, then traces a good request, a body with a missing primitive and an unknown SKU. The second is a `@WebMvcTest` with `MockMvcTester` that compares an entity-shaped API with a record-shaped one, in both directions.',
    tabs: [
      { label: 'Pipeline trace', example: 'm04/l4-2/pipeline-trace' },
      { label: 'Entity or record (MockMvcTester)', example: 'm04/l4-2/entity-vs-dto' },
    ],
    after:
      'In the trace, the good request touches every stage in order: filter, `preHandle`, converter read, controller, converter write, `afterCompletion`, filter. The body `{"reason":"recount"}` never reaches the controller: Jackson 3 refuses to turn a missing `int delta` into 0, `HttpMessageNotReadableException` goes to the resolvers, and the `400` body comes from a second, ERROR dispatch to `BasicErrorController`. The unknown SKU does reach the controller; its `@ResponseStatus` exception is resolved to `404` and takes the same ERROR path. In the second run, the entity endpoint returned eight fields in alphabetical order (Jackson 3 sorts properties of ordinary classes) and accepted a price change it should never have accepted. The record endpoint returned exactly three fields in declaration order and ignored `pricePaise`.',
  },
  tryIt: [
    {
      id: 'l4-2-t1',
      type: 'predict',
      prompt:
        'The controller takes `@RequestBody StockAdjustment adjustment` with `record StockAdjustment(int delta, String reason)`. A client posts `{"reason":"recount"}` to Boot 4.2 with default settings. What happens?',
      options: [
        { text: 'Jackson 3 fails on the missing primitive; the controller never runs and the client gets `400`', correct: true, why: 'Right. `FAIL_ON_NULL_FOR_PRIMITIVES` is on in Jackson 3, so the converter throws `HttpMessageNotReadableException`, which `DefaultHandlerExceptionResolver` maps to 400, as recorded.' },
        { text: 'The controller runs with `delta = 0` and returns `200`', correct: false, why: 'That was the Boot 3 behaviour with Jackson 2, and a silent data bug: the adjustment would be recorded as zero.' },
        { text: 'Bean Validation rejects it with `MethodArgumentNotValidException`', correct: false, why: 'Validation runs only after the body has been read, and there are no constraints here anyway.' },
        { text: 'The server answers `500` because of a `NullPointerException`', correct: false, why: 'The failure happens inside the converter and is mapped to 400; nothing reaches your code.' },
      ],
    },
    {
      id: 'l4-2-t2',
      type: 'order',
      prompt: 'Put the stages of a successful `POST /products/RR-SKU-0042/stock-adjustments` in the order they ran in the recorded trace.',
      items: [
        'TraceFilter (servlet filter) before the chain continues',
        'HandlerInterceptor.preHandle',
        'JacksonJsonHttpMessageConverter reads the body, then RequestBodyAdvice.afterBodyRead',
        'StockController.adjust runs',
        'ResponseBodyAdvice.beforeBodyWrite, then the converter writes JSON',
        'HandlerInterceptor.afterCompletion',
        'TraceFilter after the chain returns',
      ],
      why: 'Filters wrap everything inside `DispatcherServlet`; interceptors wrap the handler; the body is read immediately before the controller is called and written right after it returns. That is why a filter is the place for concerns that must see every request, errors included.',
    },
    {
      id: 'l4-2-t3',
      type: 'fixbug',
      prompt:
        'A partner reports that the public product API shows Rasoi Rush\'s purchase price. Click the line that causes the leak.',
      code: `@RestController
@RequestMapping("/products")
class ProductController {
    private final ProductRepository products;   // Spring Data JPA

    @GetMapping("/{sku}")
    ProductEntity get(@PathVariable String sku) {
        return products.findBySku(sku).orElseThrow();
    }
}`,
      bugLines: [7],
      fix: 'Return a record designed for the API, for example `record ProductView(String sku, String name, BigDecimal price)`, and map the entity to it in the service or controller: `ProductView get(...) { return ProductView.of(products.findBySku(sku).orElseThrow()); }`.',
      why: 'Jackson serialises every getter of the entity, so internal columns such as cost price, supplier codes and notes become public fields, and lazy associations can trigger extra queries during serialisation.',
    },
  ],
  mistakes: [
    {
      mistake: 'Returning JPA entities from controllers, or binding `@RequestBody` straight into an entity.',
      fix: 'Use a record per direction (`ProductView` out, `RenameProduct` in) and map explicitly. The recorded run shows both the leak and the ₹1 price that an entity body allowed.',
    },
    {
      mistake: 'Changing a JSON response in `HandlerInterceptor.postHandle`.',
      fix: 'For `@ResponseBody` and `ResponseEntity` the body is already written by then. Use a `ResponseBodyAdvice`, or a filter with a response wrapper for byte-level changes.',
    },
    {
      mistake: 'Declaring a `@Bean JsonMapper` to change one setting.',
      fix: 'Boot then backs off and its `spring.jackson.*` properties stop applying (lesson 3.2). Declare a `JsonMapperBuilderCustomizer` instead.',
    },
    {
      mistake: 'Using `int` for a required JSON field and expecting a field-level validation message.',
      fix: 'Under Jackson 3 a missing primitive fails in the converter with a generic 400. Use `Integer` with `@NotNull` when the client needs to know which field is missing (lesson 4.3).',
    },
    {
      mistake: 'Reading the request body in a filter for logging, after which the controller sees an empty body.',
      fix: 'The input stream can be read once. Wrap it in `ContentCachingRequestWrapper` and log after the chain returns, and never log full bodies that may hold personal data.',
    },
    {
      mistake: 'Writing `try`/`catch` in every controller to build error JSON.',
      fix: 'Throw meaningful exceptions and map them once in a `@RestControllerAdvice` (lesson 4.4), so every endpoint fails the same way.',
    },
  ],
  production:
    'Spring MVC is thread-per-request: each in-flight request holds a Tomcat thread until the response is written. With the defaults (200 threads, `server.tomcat.accept-count=100`, `max-connections=8192`), one slow dependency such as a PaySetu call that takes 10 s can occupy every thread and stall unrelated endpoints, which is why lesson 10.1 sets client timeouts and module 12 measures virtual threads. Filters run for every request, static files and errors included, so keep them cheap and never block in them. The pipeline also feeds observability: the `http.server.requests` timer uses the mapping template as its `uri` tag, and since Framework 7.1 a 5xx produced by an exception resolver is recorded on the observation with the exception as its `error` tag, so error dashboards may jump after the upgrade without any real change in failures. On the security side, the record-per-direction rule is the cheapest defence against property-level leaks and mass assignment, and an explicit list of fields is what an auditor can review. Finally, the Jackson 3 defaults are a migration risk in both directions: a client that used to omit an `int` field now gets `400`, so run contract tests (lesson 4.7) before switching a public API to Boot 4.',
  deeper:
    'When several mappings match a path, `RequestMappingInfo.compareTo` decides: the more specific pattern wins (fewer URI variables and wildcards), then `params`, `headers`, `consumes`, `produces`, the API version, and finally a mapping with an explicit method over one without. Patterns are parsed by `PathPatternParser`, so `/products/` does not match `/products` (trailing-slash matching has been off by default since Framework 6) and suffix patterns such as `.json` are not supported. `DispatcherServlet` initialises on the first request unless `spring.mvc.servlet.load-on-startup` is 0 or more, which is one reason the first request after start-up is slower. Functional endpoints (`RouterFunction<ServerResponse>`) are checked first because `RouterFunctionMapping` has the highest priority. A handler can return `Callable` or `DeferredResult` to release the container thread and finish on another; Tomcat then makes an ASYNC dispatch to write the response. Choose the hook by scope: a `Filter` sees every request, including static resources and errors; a `HandlerInterceptor` sees only requests that found a handler and knows which method it is; a `@ControllerAdvice` (`RequestBodyAdvice`, `ResponseBodyAdvice`, `@ExceptionHandler`) sees bodies and exceptions of annotated controllers.',
  interview: {
    answer:
      'Tomcat hands the request to the servlet filter chain, where encoding, observation and the security chain run, and any filter can answer by itself, which is how a 401 happens before Spring MVC. Then the single DispatcherServlet asks its handler mappings for a handler: RequestMappingHandlerMapping matches the path, method, content types and, since Framework 7, the API version. Interceptors run preHandle, and the handler adapter resolves each argument; for a request body it picks a message converter, Jackson 3 in Boot 4, and then runs validation. The controller returns a record or a ResponseEntity and a converter writes it. If anything throws, the exception resolvers map it to a status, with @ExceptionHandler methods first, and whatever they leave goes to Boot\'s error page.',
    followUps: [
      {
        q: 'Filter or HandlerInterceptor for a correlation ID?',
        a: 'A filter. It runs for every request, including static resources, errors and requests that security rejects, and it runs early enough to put the ID in the MDC for every log line. An interceptor only sees requests that found a handler.',
      },
      {
        q: 'Why not return JPA entities from controllers?',
        a: 'They leak internal fields, accept fields the client must not set, can trigger lazy loading or N+1 queries while Jackson serialises them, and tie the public contract to the schema. A record per direction avoids all four.',
      },
    ],
  },
  recall: {
    line: 'Filters, then DispatcherServlet: handler mapping (404/405/415/406), interceptors, argument resolvers and converters (Jackson 3, @Valid), controller, return value handler; exception resolvers in order ExceptionHandler, ResponseStatus, DefaultHandler, then Boot\'s /error.',
    cards: [
      { front: 'In what order does Spring MVC try exception resolvers in a Boot 4.2 service?', back: '`DefaultErrorAttributes` (records only), `ExceptionHandlerExceptionResolver`, `ResponseStatusExceptionResolver`, `DefaultHandlerExceptionResolver`. Anything left goes to Boot\'s `/error` via an ERROR dispatch.' },
      { front: 'What happens under Jackson 3 when JSON omits a field bound to an `int`?', back: '`FAIL_ON_NULL_FOR_PRIMITIVES` is on, so the converter throws `HttpMessageNotReadableException` and the client gets 400. Under Jackson 2 the field silently became 0.' },
      { front: 'Which message converter writes JSON in Boot 4.2?', back: '`JacksonJsonHttpMessageConverter`, backed by Jackson 3 (`tools.jackson.databind.json.JsonMapper`). It handles `application/json` and `application/*+json`.' },
      { front: 'Why is returning an entity a security issue?', back: 'Every getter becomes public output and every setter becomes writable input: broken object property level authorisation (OWASP API3:2023), for example a cost price leak or a client-set price.' },
    ],
  },
  quick: [
    {
      id: 'l4-2-q1',
      type: 'single',
      prompt: 'Which bean decides which controller method handles `GET /products/RR-SKU-0042`?',
      options: [
        { text: '`RequestMappingHandlerMapping`', correct: true, why: 'It matches the path, method and conditions of every `@RequestMapping` and returns the handler with its interceptors.' },
        { text: '`RequestMappingHandlerAdapter`', correct: false, why: 'The adapter invokes the handler once it has been chosen: arguments, invocation, return value.' },
        { text: '`DispatcherServlet` itself, by reflection', correct: false, why: 'It delegates the choice to its list of `HandlerMapping` beans.' },
        { text: '`SimpleUrlHandlerMapping`', correct: false, why: 'It maps static resources (`/**`) and is consulted only after the others found nothing.' },
      ],
    },
    {
      id: 'l4-2-q2',
      type: 'multi',
      prompt: 'Which statements about JSON handling in Boot 4.2 with default settings are true? Select all that apply.',
      options: [
        { text: 'Unknown JSON properties are ignored.', correct: true, why: 'Jackson 3 has `FAIL_ON_UNKNOWN_PROPERTIES` off by default; the recorded rename ignored `pricePaise`.' },
        { text: 'Record components are written in declaration order.', correct: true, why: 'Creator properties are sorted first, in declaration order, even though alphabetical sorting is on.' },
        { text: 'Fields of an ordinary class are written alphabetically.', correct: true, why: '`SORT_PROPERTIES_ALPHABETICALLY` is on in Jackson 3; the recorded entity started with `active`.' },
        { text: 'A missing `int` field becomes 0.', correct: false, why: 'Jackson 3 fails on it, which gives 400.' },
        { text: 'Jackson exceptions are checked `IOException`s.', correct: false, why: 'In Jackson 3, `JacksonException` extends `RuntimeException`.' },
      ],
    },
    {
      id: 'l4-2-q3',
      type: 'short',
      prompt: 'Which Spring class maps framework exceptions such as `HttpMessageNotReadableException` to statuses when no `@ExceptionHandler` handles them?',
      accept: ['DefaultHandlerExceptionResolver', '/^(org\\.springframework\\.web\\.servlet\\.mvc\\.support\\.)?defaulthandlerexceptionresolver$/i'],
      answer: '`DefaultHandlerExceptionResolver`, the last resolver in the chain; it calls `sendError`, so Boot\'s `/error` page writes the body.',
      why: 'The recorded trace shows the resulting ERROR dispatch to `BasicErrorController` after the 400.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: DispatcherServlet', url: 'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-servlet.html' },
    { title: 'Spring Boot reference: Servlet web applications', url: 'https://docs.spring.io/spring-boot/reference/web/servlet.html' },
    { title: 'OWASP API Security Top 10 (2023): API3 Broken Object Property Level Authorization', url: 'https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/' },
  ],
};
