// Lesson 4.1 · HTTP for API engineers
export default {
  id: 'l4-1',
  num: '4.1',
  title: 'HTTP for API engineers',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l3-1'],
  simple:
    'Every HTTP method is a promise about what the request may change. GET and the new QUERY method only read, PUT and DELETE can be repeated without doing anything twice, and POST cannot be repeated safely. The status code tells the client what to do next: fix the request, log in, retry later or give up. Headers let clients and caches reuse what they already have and agree on a format.',
  analogy: {
    text:
      'Think of the reservation counter at Pune railway station. Asking for the status of a PNR is safe: ask ten times and nothing changes. Cancelling ticket 4521 is idempotent: the second cancellation finds nothing left to cancel, yet the outcome is the same, you hold no ticket. Handing over a fresh booking form is neither: hand it over twice and you pay for two tickets. The clerk\'s replies work like status codes: "form incomplete", "show your ID first", "not allowed on this quota", "come back in ten minutes".',
    limit:
      'A clerk notices that you handed over the same form twice; HTTP machinery does not. Proxies, gateways and client libraries act only on the method\'s declared meaning, so they may resend a GET or a PUT on their own without knowing what your server does with it.',
  },
  how: `#### Safe and idempotent methods

RFC 9110, HTTP Semantics, defines two properties that clients and intermediaries rely on. A method is *safe* when the client asks for no change of state; the server may still log or count the request. A method is *idempotent* when sending the same request N times has the same intended effect on the server as sending it once. The response can differ: the recorded run deleted Ananya's cart line twice and got \`204\`, then \`404\`, yet the end state is identical.

| Method | Safe | Idempotent | Typical use | In Spring MVC |
|---|---|---|---|---|
| \`GET\`, \`HEAD\` | yes | yes | read a resource; \`HEAD\` returns headers only | \`@GetMapping\`; \`HEAD\` is answered by the same method |
| \`OPTIONS\` | yes | yes | ask what a URI supports | answered by Spring with \`Allow\` |
| \`QUERY\` | yes | yes | a read whose input is too large or too sensitive for the URL | \`@RequestMapping(method = RequestMethod.QUERY)\` (7.1) |
| \`PUT\` | no | yes | create or replace at a URI the client knows | \`@PutMapping\` |
| \`DELETE\` | no | yes | remove | \`@DeleteMapping\` |
| \`POST\` | no | no | create in a collection, run a process | \`@PostMapping\` |
| \`PATCH\` | no | no (unless made conditional) | change part of a resource (lesson 4.5) | \`@PatchMapping\` |

Why it matters: when a connection drops after the request was sent, the client cannot know whether the server acted. HTTP client libraries, browsers and API gateways commonly retry idempotent requests on their own and refuse to retry \`POST\`. The recorded run shows the consequence: two identical \`POST /orders\` requests created \`RR-PNQ-2027-000123\` and \`RR-PNQ-2027-000124\`, while two \`PUT\` requests left the cart line at quantity 2.

{{diagram:l4-1-retry}}

So a safe retry needs either an idempotent method or an idempotency key on the \`POST\` (lesson 4.5). Never put side effects behind \`GET\`: link previews, crawlers and browser prefetching follow GET links freely.

#### QUERY: a safe request with a body

RFC 10008 (June 2026) defines \`QUERY\`: safe and idempotent like \`GET\`, but the query travels in the request content, like a \`POST\`. It suits searches whose input is large (a 200-SKU basket check) or should not appear in URLs, which end up in access logs, proxy logs and browser history. Because the method declares itself safe, caches may store the response, keyed on the content as well as the URI, and clients may retry it. A server advertises the formats it accepts in the \`Accept-Query\` response header, and may return \`Location\` for a URI that repeats the query with \`GET\`.

Framework 7.1 ships what its release notes call minimal support: \`HttpMethod.QUERY\` and \`RequestMethod.QUERY\`, \`@RequestBody\` reading for \`QUERY\`, and \`Accept-Query\` in the automatic \`OPTIONS\` reply. There is no \`@QueryMapping\` shortcut and no functional-endpoint DSL support yet. The recorded \`OPTIONS /products\` answered with \`Allow\` listing \`GET\`, \`HEAD\`, \`QUERY\` and \`OPTIONS\` (in no fixed order), and \`Accept-Query: application/json\`, and a \`QUERY\` with \`Content-Type: text/plain\` got \`415\`. Before you depend on it, check every hop: some gateways, CDNs and HTTP client libraries still reject unknown methods, browsers send a CORS preflight for it, and OpenAPI only added a \`query\` operation in version 3.2.

#### Status codes that matter

Clients branch on the status code, so choose it for the client's next action, not for your convenience.

| Pair | Choose the first when | Choose the second when |
|---|---|---|
| \`401\` / \`403\` | no valid credentials; send \`WWW-Authenticate\` | the caller is known but not allowed; use \`404\` when even admitting the resource exists would leak (module 8) |
| \`400\` / \`422\` | the request is malformed: bad JSON, wrong types, failed field validation | the request is well formed but breaks a business rule, such as Rohan's PIN code 560102 at the Baner store |
| \`409\` / \`412\` | the request conflicts with current state: duplicate SKU, wrong order state | a precondition the client sent failed, usually \`If-Match\` (lesson 4.7) |
| \`404\` / \`405\` | the URI names nothing | the URI exists but not for this method; Spring adds \`Allow\` (recorded \`Allow: GET\`) |
| \`406\` / \`415\` | no representation matches \`Accept\` | the request's \`Content-Type\` cannot be read |
| \`429\` / \`503\` | this client exceeded its rate limit | the service as a whole is overloaded or in maintenance; both carry \`Retry-After\` |

The success codes carry meaning too: \`201 Created\` with \`Location\`, \`202 Accepted\` for work that finishes later, \`204 No Content\` when there is nothing to return, \`304 Not Modified\` for a conditional \`GET\`. And \`428 Precondition Required\` (RFC 6585) tells a client that it must send \`If-Match\`. Never return \`200\` with \`{"error": ...}\` in the body: monitors, retries and generated clients all read the status line first.

#### Caching headers

RFC 9111 defines caching. \`Cache-Control: max-age=300, public\`, recorded on the product response, lets any cache, including a CDN, reuse it for five minutes. \`private\` restricts storage to the client itself, \`no-cache\` means "store it but revalidate before every use", and \`no-store\` means never store it: use that for carts, payment status and anything personal. A validator lets a client revalidate cheaply. The recorded response carried \`Last-Modified\`; a second request with \`If-Modified-Since\` got \`304\` and no body, because \`WebRequest.checkNotModified(long)\` compared the timestamps. \`ETag\` with \`If-None-Match\` does the same with a version string, and lesson 4.7 also uses it to stop lost updates. When one URI serves several representations, send \`Vary: Accept\` so a shared cache keys on it; Spring did not add it in the recorded run, so use \`ResponseEntity.ok().varyBy("Accept")\` where a cache sits in front. Spring Security, added in module 8, writes \`Cache-Control: no-cache, no-store, max-age=0, must-revalidate\` on every response unless the handler has already set \`Cache-Control\`, \`Expires\` or \`Pragma\`.

#### Content negotiation

The request's \`Accept\` header chooses the response format. Spring's \`ContentNegotiationManager\` reads it (Boot uses the header strategy only by default), the handler mapping matches \`produces\` conditions, and a message converter that can write the type is chosen. The recorded price list returned CSV for \`Accept: text/csv\` and JSON for \`Accept: application/json\` from the same URI, through two methods with different \`produces\` values. When nothing matches, the answer is \`406\`, and Spring lists what it can produce in an \`Accept\` response header. In the other direction, \`Content-Type\` picks the converter that reads the body; a type no converter reads gives \`415\`. Framework 7.1 changed two details: media types are parsed strictly (the recorded \`Accept: text/plain;foo\` got \`406\` because a parameter has no value), and server applications no longer auto-detect the JAXB XML converter, so XML responses need a converter you register.`,
  diagrams: [
    {
      id: 'l4-1-retry',
      type: 'sequence',
      title: 'A lost response, retried with POST and with PUT',
      desc:
        'Ananya\'s app sends POST /orders. order-service creates order RR-PNQ-2027-000123, but the 201 response is lost on a weak mobile connection. The app retries the same POST and order-service creates a second order, RR-PNQ-2027-000124. In the second half, the app sends PUT /carts/ananya/items/RR-SKU-0042 with quantity 2; the response is lost again and the app retries. The second PUT sets the same quantity, so the cart still holds two units and nothing is duplicated.',
      colW: 300,
      actors: [
        { id: 'app', label: "Ananya's app", kind: 'actor' },
        { id: 'svc', label: 'order-service', kind: 'service' },
      ],
      steps: [
        { from: 'app', to: 'svc', label: 'POST /orders' },
        { note: 'creates RR-PNQ-2027-000123', over: ['svc'] },
        { from: 'svc', to: 'app', label: '201 lost on weak 4G', style: 'bad' },
        { from: 'app', to: 'svc', label: 'retry POST /orders' },
        { from: 'svc', to: 'app', label: '201 RR-PNQ-2027-000124 (a duplicate)', style: 'bad' },
        { divider: 'the same failure with PUT' },
        { from: 'app', to: 'svc', label: 'PUT cart line RR-SKU-0042, quantity 2' },
        { from: 'svc', to: 'app', label: '200 lost', style: 'bad' },
        { from: 'app', to: 'svc', label: 'retry the same PUT' },
        { from: 'svc', to: 'app', label: '200, still quantity 2', style: 'reply' },
      ],
    },
  ],
  example: {
    intro:
      'Three recorded runs against real servers started on a free port; `$BASE` in the commands is that address (on your machine, `http://localhost:8083` for `order-service` and `8081` for `catalogue-service`). The first sends `PUT`, `POST` and `DELETE` twice each and compares `GET` with `QUERY`. The second shows content negotiation, conditional `GET` and the 4xx codes Spring MVC produces without any code of yours. The third repeats the first run from PowerShell 7, as you would on Windows.',
    tabs: [
      { label: 'Methods and QUERY', example: 'm04/l4-1/methods' },
      { label: 'Negotiation and caching', example: 'm04/l4-1/negotiation' },
      { label: 'PowerShell 7', example: 'm04/l4-1/powershell' },
    ],
    after:
      'In the first run, the effect decides idempotency, not the response: two `PUT`s gave the same cart, two `DELETE`s gave `204` then `404` with the same empty cart, and two `POST`s created two orders, which is exactly what a retry after a timeout would do. `QUERY` returned the same two SKUs as the `GET` with query parameters. In the second run, note what Spring did without application code: `405` with `Allow: GET` for `DELETE`, `415` with an `Accept` header listing `application/json`, and `406` for both an unsupported type and a malformed one. The `304` carried no body, only the validator. PowerShell needs `-CustomMethod QUERY` because `-Method` accepts only the classic verbs, and `-SkipHttpErrorCheck` so that a `404` is returned instead of thrown.',
  },
  tryIt: [
    {
      id: 'l4-1-t1',
      type: 'predict',
      prompt:
        'Ananya\'s app sends `DELETE /carts/ananya/items/RR-SKU-0042`. The server removes the line, but the response is lost and the app retries the same request. What does the retry return, and what is left in the cart?',
      options: [
        { text: '`404`, and the line has been removed once', correct: true, why: 'Right. DELETE is idempotent in its effect: the second request finds nothing to remove. The status differs from the first `204`, as in the recorded run, but the cart is the same.' },
        { text: '`204`, and the line has been removed twice', correct: false, why: 'A line cannot be removed twice; the server state after one or two DELETEs is identical. That is what idempotent means.' },
        { text: '`409 Conflict`, because the line is already gone', correct: false, why: '409 is for a request that conflicts with the current state, such as a duplicate SKU. A missing resource is 404.' },
        { text: '`500`, because the server cannot handle duplicates', correct: false, why: 'Nothing failed on the server. A retry of an idempotent request is normal traffic.' },
      ],
    },
    {
      id: 'l4-1-t2',
      type: 'fill',
      prompt:
        'Fill in the status codes. Rohan\'s token has expired; Meera may not edit Baner prices; an order\'s PIN code is outside the store\'s delivery area; a stale `If-Match` arrives.',
      code: `GET /orders/RR-BLR-2027-000311   (expired token)        -> ___
PUT /stores/PNQ-BANER/prices      (Meera, not allowed)   -> ___
POST /orders  {"pinCode":"560102"} at PNQ-BANER          -> ___
PUT /products/RR-SKU-0042  If-Match: "v3" (now "v4")     -> ___`,
      blanks: [['401'], ['403', '404'], ['422'], ['412']],
      why: '401 means "authenticate first" and carries `WWW-Authenticate`. 403 means "known caller, not allowed" (404 is acceptable when existence must not leak). 422 is a well-formed request that breaks a business rule. 412 is a failed precondition that the client itself sent.',
    },
    {
      id: 'l4-1-t3',
      type: 'fixbug',
      prompt:
        'Customers report orders cancelled that they never cancelled. The order-confirmation email contains a "Cancel order" link, and some email clients fetch links to build previews. Click the line that causes it.',
      code: `@RestController
class OrderActions {

    @GetMapping("/orders/{orderNumber}/cancel")
    String cancel(@PathVariable String orderNumber) {
        orders.cancel(orderNumber);
        return "Order " + orderNumber + " cancelled";
    }
}`,
      bugLines: [4],
      fix: 'Make the state change an unsafe method: `@PostMapping("/orders/{orderNumber}/cancellation")` (or `PATCH` the order status). The email link should open a page whose button sends that request.',
      why: '`GET` is declared safe, so link previews, crawlers, prefetchers and caches may send it without a user acting. A side effect behind `GET` will eventually run without consent.',
    },
  ],
  mistakes: [
    {
      mistake: 'Hiding actions behind `GET`, such as `GET /orders/{id}/cancel` or `GET /coupons/apply?code=DIWALI`.',
      fix: 'Use `POST` or `PATCH` for anything that changes state. `GET` must be safe because browsers, crawlers and link previews send it freely.',
    },
    {
      mistake: 'Returning `200 OK` with `{"success": false, "error": "..."}` for failures.',
      fix: 'Return the matching 4xx or 5xx status with an RFC 9457 problem detail (lesson 4.4). Monitoring, retries and generated clients act on the status line.',
    },
    {
      mistake: 'Answering `403` for a missing or expired token, or `401` for a user who lacks a role.',
      fix: '`401` means "not authenticated" and must carry `WWW-Authenticate`; `403` means "authenticated, not allowed". Spring Security does this correctly once configured (module 8).',
    },
    {
      mistake: 'Letting a gateway or client library retry every method, `POST` included.',
      fix: 'Retry only idempotent methods automatically. Retry a `POST` only when it carries an idempotency key that the server honours (lesson 4.5).',
    },
    {
      mistake: 'Sending personal responses without caching headers, so a shared cache may store one customer\'s cart.',
      fix: 'Mark personal data `Cache-Control: no-store` (or `private`), and public catalogue data `public, max-age=...`. Decide per endpoint; do not rely on defaults.',
    },
    {
      mistake: 'Using `QUERY` because it is new, without checking the gateway, CDN and client libraries in the path.',
      fix: 'Test every hop first. Until support is broad, keep a `GET` with query parameters, or a `POST` to a search resource, as the fallback that all clients can use.',
    },
  ],
  production:
    'From launch week on, the Rasoi Rush evening peak is mostly reads: product pages, prices, store availability. Public catalogue responses carry `Cache-Control: public, max-age=60` plus a validator, so the CDN and the apps absorb repeat traffic and a revalidation costs a `304` with no body. Carts, orders and payment status are `no-store`, because a shared cache that stores one customer\'s cart is a data leak. Status codes feed dashboards and alerts: a 5xx means "we broke", a 4xx usually means "the client sent something wrong", and mixing them up (a `500` for a bad PIN code, or a `200` that hides an error) blinds on-call engineers. During an incident, retries multiply load, so idempotent methods plus `Retry-After` on `429` and `503` let clients back off instead of hammering a struggling service. Keep personal data out of URLs, since URLs land in access logs, CDN logs and analytics; a search by phone number belongs in a `POST` body or a `QUERY`. Finally, budget for limits: Tomcat accepts 8 KB of request headers by default (`server.max-http-request-header-size`), which a long URL plus cookies can exceed.',
  deeper:
    '`HEAD` is answered by the `GET` handler with the body discarded, so it costs as much as the `GET`. `OPTIONS` is dispatched to Spring MVC, which computes `Allow` from the mappings for that path; `TRACE` is not dispatched by default. For `QUERY`, RFC 10008 lets the server answer with `Location`, a URI that repeats the query with `GET`, and `Content-Location`, a URI for this particular result, so expensive searches can become cacheable `GET`s. A `HEAD` sent to a URI that only maps `QUERY` is answered by Spring with `Allow` and `Accept-Query`. RFC 9111 has one subtle rule worth knowing: shared caches do not store responses to requests carrying `Authorization` unless the response explicitly allows it (`public`, `s-maxage` or `must-revalidate`). RFC 9110 requires a `304` to repeat the `Cache-Control`, `ETag`, `Vary` and `Expires` headers that a `200` would have carried; the recorded `304` sent only `Last-Modified` because the handler returned before adding `Cache-Control`, so when a CDN relies on them, write `Cache-Control` to the `HttpServletResponse` before calling `checkNotModified`, or add it in a filter. The `Accept` header that Spring adds to `406` and `415` responses is a convenience for developers; standard clients do not act on it.',
  interview: {
    answer:
      'A safe method asks for no change, so GET, HEAD, OPTIONS and the new QUERY can be sent freely. An idempotent method has the same effect whether you send it once or ten times: PUT and DELETE are idempotent, POST and PATCH are not. The response may differ, a second DELETE returns 404, but the server state is the same. This matters because networks drop responses, and clients and gateways retry idempotent requests on their own. So I never put side effects behind GET, I use PUT where the client knows the URI, and a POST that must be retried, like a payment, requires an idempotency key. Status codes follow the client\'s next action: 401 to log in, 403 not allowed, 422 for business rules, 412 for a failed If-Match.',
    followUps: [
      {
        q: 'Is PATCH idempotent?',
        a: 'Not by definition. A merge patch that sets fields to fixed values happens to be idempotent, but a JSON Patch that appends to an array is not. Making it conditional with `If-Match` turns a repeat into a 412 instead of a second change.',
      },
      {
        q: 'When would you use QUERY instead of GET or POST?',
        a: 'For a read whose input is large or sensitive, such as a 200-SKU availability check or a search by phone number. Unlike POST it is declared safe, so it can be cached and retried. In Framework 7.1 you map it with `@RequestMapping(method = RequestMethod.QUERY)`, and you check that gateways and clients pass it through.',
      },
    ],
  },
  recall: {
    line: 'Safe = no requested change (GET, HEAD, OPTIONS, QUERY); idempotent = same effect when repeated (plus PUT, DELETE); POST and PATCH are neither; pick status codes by the client\'s next action; Cache-Control decides who may store; Accept and Content-Type decide formats (406, 415).',
    cards: [
      { front: 'Which HTTP methods are idempotent but not safe?', back: '`PUT` and `DELETE`. Repeating them changes nothing further, but they do change state the first time.' },
      { front: 'What does Framework 7.1 provide for the HTTP `QUERY` method?', back: 'Minimal support: `HttpMethod.QUERY` and `RequestMethod.QUERY`, `@RequestBody` reading, and `Accept-Query` in OPTIONS replies. There is no `@QueryMapping` annotation; use `@RequestMapping(method = RequestMethod.QUERY)`.' },
      { front: '`400` or `422`?', back: '`400` for a malformed request (bad JSON, wrong types, failed field validation); `422 Unprocessable Content` for a well-formed request that breaks a business rule.' },
      { front: 'What is the difference between `Cache-Control: no-cache` and `no-store`?', back: '`no-cache` allows storing but requires revalidation before each use; `no-store` forbids storing at all and is the setting for carts, payments and personal data.' },
    ],
  },
  quick: [
    {
      id: 'l4-1-q1',
      type: 'single',
      prompt: 'A client sends `PUT /products/RR-SKU-0042/price` with `Content-Type: text/plain`, but the handler consumes only JSON. Which status does Spring MVC return?',
      options: [
        { text: '`415 Unsupported Media Type`', correct: true, why: 'No converter reads `text/plain` into the handler\'s parameter type; the recorded run returned 415 with `Accept: application/json`.' },
        { text: '`406 Not Acceptable`', correct: false, why: '406 is about the response format the client asks for in `Accept`, not the request body.' },
        { text: '`400 Bad Request`', correct: false, why: '400 is for a body that was read but was malformed or invalid.' },
        { text: '`405 Method Not Allowed`', correct: false, why: 'PUT is mapped for this URI; only the content type is wrong.' },
      ],
    },
    {
      id: 'l4-1-q2',
      type: 'multi',
      prompt: 'Which statements about HTTP methods are true? Select all that apply.',
      options: [
        { text: 'A second identical `DELETE` may return `404` and still be idempotent.', correct: true, why: 'Idempotency is about the effect on the server, not the response.' },
        { text: '`QUERY` responses may be cached because the method is safe.', correct: true, why: 'RFC 10008 makes QUERY safe, idempotent and cacheable, with the content as part of the cache key.' },
        { text: '`POST` is idempotent when the body is identical.', correct: false, why: 'POST has no such guarantee; the recorded run created two orders from identical bodies.' },
        { text: '`GET` must not change server state that the client asked for.', correct: true, why: 'That is what safe means; logging and counters are allowed.' },
        { text: 'Spring MVC needs `@QueryMapping` to map `QUERY`.', correct: false, why: 'There is no such annotation in 7.1; use `@RequestMapping(method = RequestMethod.QUERY)`.' },
      ],
    },
    {
      id: 'l4-1-q3',
      type: 'short',
      prompt: 'Which response header must accompany a `405 Method Not Allowed`? Type the header name.',
      accept: ['Allow', '/^allow:?$/i'],
      answer: '`Allow`, listing the methods the URI supports (the recorded run sent `Allow: GET`).',
      why: 'RFC 9110 requires `Allow` on a 405 so the client can correct itself; Spring adds it automatically from the mappings.',
    },
  ],
  refs: [
    { title: 'RFC 9110: HTTP Semantics', url: 'https://www.rfc-editor.org/rfc/rfc9110.html' },
    { title: 'RFC 10008: The HTTP QUERY Method', url: 'https://www.rfc-editor.org/rfc/rfc10008.html' },
    { title: 'Spring Framework reference: Mapping requests', url: 'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-requestmapping.html' },
  ],
};
