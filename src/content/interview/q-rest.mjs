// Interview bank: REST and API design (category rest)
// Shape and rules: src/content/README.md and tools/lib/schema.mjs (checkInterview).
export default [
  {
    id: 'iq-rest-01',
    cat: 'rest',
    q: 'What is the difference between a safe and an idempotent HTTP method, and why does it matter for retries?',
    answer: `A safe method asks the server for no change of state: \`GET\`, \`HEAD\`, \`OPTIONS\`, and the new \`QUERY\` method from RFC 10008. The server may still log or count the call, but the client did not ask for an effect. An idempotent method may change state, but sending it ten times has the same intended effect as sending it once: \`PUT\` and \`DELETE\` are idempotent, and every safe method is idempotent too. \`POST\` and \`PATCH\` promise neither.

The response can differ while the effect stays the same. Deleting Ananya's cart line twice gives \`204\` and then \`404\`, yet the cart ends up identical.

This matters because networks lose responses, and the client cannot tell whether the server acted. HTTP clients, browsers and gateways retry idempotent requests on their own, and crawlers and link previews follow \`GET\` links freely. So I keep side effects out of \`GET\`, model "set this to that" as a \`PUT\` on a URI the client knows, and give any \`POST\` that must be retried, such as a payment, an idempotency key. The method is a promise the server has to keep: a \`PUT\` that increments a counter breaks it, and no intermediary will notice.`,
    why: `The interviewer checks that you separate "no effect requested" from "same effect when repeated" and connect both to retries. A 3 lists the methods correctly; a 4 explains that the response may differ while the state does not, and that intermediaries retry on the method's declared meaning. Trap: calling \`PATCH\` idempotent, or saying \`DELETE\` is not idempotent because the second call returns \`404\`.`,
    followUps: [
      {
        q: 'Can a `GET` have side effects at all?',
        a: `It may log, count views or warm a cache, because those are not effects the client asked for. It must never change business state: a \`GET /orders/{id}/cancel\` will be triggered by a crawler or a link preview sooner or later, and caches may answer it without reaching your server at all.`,
      },
      {
        q: 'Why does a retried `POST /orders` create two orders, and how do you make the retry safe?',
        a: `\`POST\` carries no idempotency promise, so the server treats each request as new. Either let the client choose the URI and use \`PUT /orders/{clientGeneratedId}\`, or keep \`POST\` and require an \`Idempotency-Key\` header that the server records under a unique constraint and answers retries from.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'Covered by all the REST question banks reviewed (2025-2026) and common in early API screens; recent guides warn about confusing the two properties',
    modules: ['m04'],
  },
  {
    id: 'iq-rest-02',
    cat: 'rest',
    q: 'When do you return `401`, when `403`, and when is `404` the better answer?',
    answer: `\`401 Unauthorized\` means the server does not know who you are: no token, an expired token, or a signature that fails to verify. Despite its name it is about authentication, and the response must carry \`WWW-Authenticate\`, for example \`Bearer error="invalid_token"\`, so the client knows to refresh its token or log in again. \`403 Forbidden\` means the server knows who you are and refuses: Rohan's token is valid but lacks the \`catalogue:write\` scope needed to change a price. Retrying with the same credentials will not help.

\`404\` is the better answer when admitting that a resource exists would leak information. If Rohan asks for Ananya's order \`RR-PNQ-2027-000123\`, I load orders through the caller's identity, so a foreign order looks exactly like a missing one. A \`403\` there would confirm the order number is real and let a script map valid numbers. Staff tools can still return \`403\` where existence is not a secret.

In a Spring resource server, \`BearerTokenAuthenticationEntryPoint\` writes the \`401\` with that header and \`BearerTokenAccessDeniedHandler\` writes the \`403\`; the ownership \`404\` comes from the owner-scoped query in the service. I prove each case with a test: anonymous, wrong scope, owner and another customer.`,
    why: `The interviewer is checking whether you separate authentication from authorisation and think about information leaks. A 3 defines both codes; a 4 adds the \`WWW-Authenticate\` header, explains why another customer's object returns \`404\`, and tests each caller type. Trap: returning \`403\` for an expired token, which stops the app from refreshing it and sends the user down the wrong path.`,
    followUps: [
      {
        q: 'The mobile app gets `401` for an expired access token. What should happen next?',
        a: `The app uses its refresh token to get a new access token and repeats the request once; if the refresh also fails, it sends the user to log in. That flow only works because the server answered \`401\`, not \`403\`, and \`WWW-Authenticate\` said the token was invalid rather than missing.`,
      },
      {
        q: 'Should a validation failure ever return `403`?',
        a: `No. A malformed or rule-breaking request is a problem with the data: \`400\` for its shape, \`422\` for a business rule. \`403\` is about the caller's permissions, and mixing them up sends the client the wrong signal, such as asking the user to sign in as someone else.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'A standard status-code question in REST and Spring Security screens; the 404 for another user\'s object appears in 2026 API design guides',
    modules: ['m04', 'm08'],
  },
  {
    id: 'iq-rest-03',
    cat: 'rest',
    q: 'Which status code do you return for malformed JSON, a broken business rule, a duplicate SKU, a stale `If-Match` and too many requests?',
    answer: `I choose the code for the client's next action.

| Situation | Code | The client's next step |
|---|---|---|
| Malformed JSON, wrong types, failed field validation | \`400 Bad Request\` | fix the request |
| Well formed, but breaks a business rule: Baner does not deliver to 560102 | \`422 Unprocessable Content\` | change the input or tell the user |
| Conflicts with current state: duplicate SKU, cancelling a delivered order | \`409 Conflict\` | read the current state, then decide |
| A precondition it sent failed, usually \`If-Match\` | \`412 Precondition Failed\` | re-read, merge, try again |
| An update without the required \`If-Match\` | \`428 Precondition Required\` | send the precondition |
| Over its rate limit | \`429 Too Many Requests\` with \`Retry-After\` | wait, then retry |

RFC 9110 renamed 422 from "Unprocessable Entity" to "Unprocessable Content". Some teams return 400 for every validation failure, which is acceptable if it is consistent and the body says what is wrong. What matters more is that every error carries an RFC 9457 problem detail whose \`type\` the client can branch on.

Two pairs I keep apart. 409 means the server found a conflict on its own; 412 means a condition the client sent did not hold. And 429 is about this client, while 503 says the whole service is overloaded or in maintenance; both carry \`Retry-After\`.`,
    why: `The interviewer wants a rule, not a memorised list. A 3 gets most codes right; a 4 states the principle, the client's next action, separates syntax, semantics and state, and knows 409 from 412 and 429 from 503. Trap: a 500 for a bad PIN code, or a 200 with an error body, both of which blind monitoring and retry logic.`,
    followUps: [
      {
        q: 'Would you ever return `200` with an error in the body?',
        a: `No. Monitors, gateways, retry policies and generated clients read the status line first, so a \`200\` with \`{"success": false}\` counts as a success everywhere except in the one client that parses the body. Failures get a 4xx or 5xx status and a problem detail.`,
      },
      {
        q: 'A `POST /products` arrives for a SKU that already exists. Is it `409` or `422`?',
        a: `409: the request is valid on its own but conflicts with a row that already exists, and the client can resolve it by reading that product. Under concurrency only the database's unique constraint detects it reliably (SQLSTATE 23505, \`DuplicateKeyException\` in Spring), and the handler maps that exception to 409.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'Status-code choice beyond 200, 404 and 500 is a regular follow-up in API design rounds and in 2026 REST question banks',
    modules: ['m04'],
  },
  {
    id: 'iq-rest-04',
    cat: 'rest',
    q: '`PUT` or `PATCH` for updating a product, and how do you implement JSON Merge Patch in Spring?',
    answer: `\`PUT\` replaces the whole representation at a URI the client knows: a client that omits \`badge\` removes it, and repeating the request changes nothing. \`PATCH\` changes part of a resource, and its meaning depends on the patch format named in \`Content-Type\`. For mobile clients I use JSON Merge Patch, RFC 7396, \`application/merge-patch+json\`: members present replace, \`null\` removes, absent members stay, arrays are replaced whole. JSON Patch, RFC 6902, is a list of operations such as \`replace\` and \`test\`, for edits merge patch cannot express.

The detail that matters in Spring: a record cannot tell "absent" from "null". So I read the body as a Jackson \`JsonNode\`, merge it into the current state, convert back, validate the result and save:

\`\`\`java
@PatchMapping(path = "/products/{sku}", consumes = "application/merge-patch+json")
ProductView patch(@PathVariable String sku, @RequestBody JsonNode patch,
                  @RequestHeader("If-Match") String ifMatch) {
  JsonNode current = mapper.valueToTree(catalogue.form(sku));
  ProductForm merged = mapper.treeToValue(MergePatch.apply(current, patch), ProductForm.class);
  return catalogue.update(sku, validated(merged), ifMatch);
}
\`\`\`

\`MergePatch.apply\` is a ten-line recursive function. \`{"name": "Toned milk 500 ml pouch", "badge": null}\` renames the product, removes the badge and keeps the price. The merged result goes through the same validation as a full update, so \`{"price": null}\` fails with \`422\` instead of saving a product without a price. And because \`PATCH\` is not idempotent in general, the update is conditional on \`If-Match\`.`,
    why: `The interviewer checks that you know replace from partial update, can name a real patch format instead of inventing one, and see the absent-versus-null problem. A 3 explains the methods; a 4 implements merge patch on a tree, validates the merged result and makes the update conditional. Trap: binding the patch body to a record or entity, so either nothing can be cleared or every missing field is cleared.`,
    followUps: [
      {
        q: 'When would you choose JSON Patch over merge patch?',
        a: `When the edit needs operations merge patch cannot express: changing one element of an array, moving a value, or a \`test\` operation that makes the whole patch fail unless a field still holds the expected value. The cost is a more complex client and server, so I use it only where those edits are real requirements.`,
      },
      {
        q: 'Can `PUT` create a resource?',
        a: `Yes, when the client knows the URI: \`PUT /stores/PNQ-BANER/products/RR-SKU-0042\` lists toned milk in the Baner store, the first call returns \`201\`, and repeats return \`200\` or \`204\`. When the server assigns the identifier, creation is a \`POST\` to the collection instead.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Coding',
    freq: 'Very often',
    freqNote: 'PUT versus POST versus PATCH appears in every REST question bank reviewed; implementing merge patch is a common senior follow-up',
    modules: ['m04'],
  },
  {
    id: 'iq-rest-05',
    cat: 'rest',
    q: 'How do you name resources, and how do you model an action such as cancelling an order?',
    answer: `I name collections with plural nouns and use the path for ownership: \`/products/RR-SKU-0042\`, \`/stores/PNQ-BANER/products\`, \`/orders/RR-PNQ-2027-000123/lines\`. Segments are lowercase kebab-case, such as \`/delivery-slots\`, with no verbs, no \`.json\` suffixes, and nesting only where the child cannot exist without its parent. Filters and sorting are query parameters, \`GET /stores/PNQ-BANER/products?category=dairy&sort=price,asc\`, and I accept only sort fields that an index supports.

Actions become resources or state changes. Cancelling an order is \`POST /orders/RR-PNQ-2027-000123/cancellation\` with a reason in the body. The cancellation then has its own status, audit trail and perhaps a refund, which a generic \`PATCH\` with \`{"status": "CANCELLED"}\` would hide inside an update. A refund is \`POST /payments/pay-000001/refunds\`.

Identifiers in URIs are stable business keys such as order numbers and SKUs, never database sequence values, which reveal volumes and invite enumeration. My test for a design: can a new team member guess the URI of a resource they have never seen, and would the path still make sense after a schema change? Consistency across the whole API matters more than any single rule.`,
    why: `The interviewer looks for nouns from the domain, shallow nesting and a deliberate choice for actions that are not plain CRUD. A 3 recites plural nouns; a 4 explains why an action with side effects deserves its own resource and why internal keys stay out of URIs. Trap: RPC-style paths such as \`/getOrdersByCustomer\` or \`/cancelOrder\`, which then grow without any shared convention.`,
    followUps: [
      {
        q: 'How deep should paths nest?',
        a: `One level, for children that belong to the parent, such as \`/orders/{id}/lines\`. Beyond that, use a top-level resource with a filter: \`GET /deliveries?riderId=r-17\` rather than \`/stores/{code}/riders/{id}/deliveries\`. Deep paths force clients to know a whole chain of identifiers for one request.`,
      },
      {
        q: 'Would you use `POST /orders/{id}:cancel` instead of a cancellation resource?',
        a: `It is a defensible style; Google's public API design guide calls these custom methods, and they read clearly. I would pick one style for the whole API, and I prefer the sub-resource when the action has a lifecycle of its own, such as a cancellation that waits for a refund.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Design',
    freq: 'Often',
    freqNote: 'URI design is a routine warm-up in API design rounds and appears in the REST question banks reviewed',
    modules: ['m04'],
  },
  {
    id: 'iq-rest-06',
    cat: 'rest',
    q: 'What should the pagination contract of a public list endpoint look like?',
    answer: `For a list that can grow, I offer a cursor, not page numbers. The response is an object, never a bare array, so I can add metadata later:

\`\`\`json
{ "items": [ { "orderNumber": "RR-PNQ-2027-000123", "total": "250.00" } ],
  "next": "eyJwIjoiMjAyNy0xMC0yNVQyMDowMDowMCswNTozMCIsImkiOjEyM30" }
\`\`\`

\`next\` is an opaque Base64url token holding the last row's sort key and its unique tie-breaker, here \`placedAt\` and \`id\`; it is \`null\` on the last page. The client sends \`?cursor=...&limit=50\`, and I cap \`limit\`, because Boot's default maximum page size of 2000 is far too high for a public API. A \`Link: <...>; rel="next"\` header (RFC 8288) helps generic clients.

Behind it is keyset pagination: \`where (placed_at, id) < (:p, :i) order by placed_at desc, id desc\`, backed by an index in the same order, so page 10,000 costs the same as page 1 and a new order never makes a row repeat. I treat the cursor as untrusted input: decode it defensively, bind it to the filter and sort it was issued for, and sign it if it carries anything I would not show. Exact totals go, or become an estimate, because \`count(*)\` on a big table runs on every request.

Offset pages with Spring Data's \`PagedModel\` remain fine for small admin tables where people really jump to page 7.`,
    why: `The interviewer wants the contract and the database behind it. A 3 says "use cursors"; a 4 explains the opaque token with a tie-breaker, the capped limit, why totals are dropped and how the cursor is validated. Trap: a cursor that is only a raw \`id\`, which breaks as soon as the sort is not by id and invites clients to tamper with it.`,
    followUps: [
      {
        q: 'How does the client go backwards with a cursor?',
        a: `Return a \`prev\` cursor built from the first row of the page. The server reverses the comparison and the sort, fetches that page, then reverses the rows before returning them, so they still read newest first. Jumping to page N is the one thing keyset pagination cannot do.`,
      },
      {
        q: 'What if the client changes the filter but sends the old cursor?',
        a: `The cursor no longer describes a position in that result set. Encode the filter and sort in the cursor, or a hash of them, and answer \`400\` with a problem detail when they do not match the request, instead of returning a silently wrong page.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: 'Offset versus cursor pagination is a frequent API design follow-up in 2026 question banks and backend interview guides',
    modules: ['m04', 'm06'],
  },
  {
    id: 'iq-rest-07',
    cat: 'rest',
    q: 'How do `Cache-Control`, `ETag` and conditional `GET` make a product API cheaper at peak?',
    answer: `\`Cache-Control\` says who may store a response and for how long. Public catalogue data gets \`Cache-Control: public, max-age=60\`, so a CDN and the app reuse it for a minute without asking me. Carts, orders and payment status get \`no-store\`, because a shared cache that stores one customer's cart is a data leak. \`no-cache\` is different: it means "store it, but revalidate before every use".

A validator makes revalidation cheap. I send a strong \`ETag\` such as \`"v7"\`, derived from the product's row version, and the client returns it in \`If-None-Match\`. If nothing changed, I answer \`304 Not Modified\` with no body. In Spring, \`WebRequest.checkNotModified(etag)\` evaluates the precondition and sets the 304. \`Last-Modified\` with \`If-Modified-Since\` works too, but HTTP dates have one-second resolution, so two edits in the same second look identical.

Two production details. A version-based ETag lets me answer the 304 after reading one version number, without building the body, while \`ShallowEtagHeaderFilter\` hashes the body after the handler has run, so it saves bandwidth but no work. And when one URI serves several representations, the response needs \`Vary\` for the headers that select them, such as \`Accept\` or \`API-Version\`, or a CDN serves one client's representation to another.`,
    why: `The interviewer checks that you know storage rules from validators and think about personal data. A 3 explains ETags and 304; a 4 separates \`no-cache\` from \`no-store\`, derives the tag from a version, knows what \`ShallowEtagHeaderFilter\` does not save, and adds \`Vary\`. Trap: shared caching of personal responses, or caching headers left to defaults.`,
    followUps: [
      {
        q: 'Does a CDN cache a response to a request that carries an `Authorization` header?',
        a: `Not by default. RFC 9111 forbids a shared cache to store it unless the response explicitly allows it, for example with \`public\`, \`s-maxage\` or \`must-revalidate\`. So mark public catalogue responses deliberately, and never add \`public\` to anything personal.`,
      },
      {
        q: 'What does an ETag for a whole collection look like?',
        a: `A hash over the versions of the items on the page plus the cursor, so the app can revalidate a full price list with one \`If-None-Match\`. It must change when any item changes and when the page's membership changes, for example when a product is added or delisted.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'HTTP caching and ETags appear in REST question banks and in performance follow-ups, less often than status-code questions',
    modules: ['m04', 'm07'],
  },
  {
    id: 'iq-rest-08',
    cat: 'rest',
    q: 'Two store managers edit the price of `RR-SKU-0042` at the same time. How do you stop the second save from silently overwriting the first?',
    answer: `This is a lost update across requests, so I use optimistic concurrency over HTTP:

1. \`GET /products/RR-SKU-0042\` returns \`ETag: "v7"\`, a strong tag built from the row's \`@Version\`.
2. Manager A sends \`PUT\` with \`If-Match: "v7"\` and gets \`200\` with \`ETag: "v8"\`.
3. Manager B, still holding the old copy, sends \`If-Match: "v7"\` and gets \`412 Precondition Failed\`, with a problem detail naming the current version. Her screen reloads and shows what changed.
4. An update without \`If-Match\` gets \`428 Precondition Required\`, so no client can skip the check.

The key insight is that Hibernate's \`@Version\` alone only protects transactions that overlap. Manager B loaded the form minutes ago, in a transaction that ended long before, so the version has to travel to the client and come back. The check and the write must also be one atomic step, \`update product set ..., version = version + 1 where sku = :sku and version = :expected\` with a row-count check, because two requests can pass a separate comparison at the same moment. If the precondition check finds the mismatch, the answer is 412; if two requests passed it together and the flush then matches no row, \`ObjectOptimisticLockingFailureException\` becomes a 409 problem detail. Either way the client reloads rather than retrying blindly.

When only a child changes, such as a new order line, \`OPTIMISTIC_FORCE_INCREMENT\` bumps the root's version so the root's ETag still changes.`,
    why: `The interviewer checks that you see why a database lock cannot span a person's think time and why \`@Version\` alone does not cover edits across requests. A 3 mentions ETags; a 4 carries the version through the client, requires \`If-Match\` with 428, makes the check atomic and explains 412 against 409. Trap: comparing versions in Java, then saving without the version in the \`WHERE\` clause.`,
    followUps: [
      {
        q: 'Why not lock the product row while the manager edits it?',
        a: `The edit takes minutes and may never finish, because the manager can close the tab. A row lock would hold a connection and block every other writer, including the nightly pricing job, for all that time. Optimistic concurrency holds nothing and costs a reload only when a conflict really happens, which is rare for edits by people.`,
      },
      {
        q: 'Why must the ETag be strong for `If-Match`?',
        a: `RFC 9110 requires strong comparison for \`If-Match\`, so a weak tag such as \`W/"v7"\` never matches and every update fails with 412. Weak tags suit conditional \`GET\`s, where semantic equivalence is enough; anything a client may update needs a strong tag derived from the version.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Scenario',
    freq: 'Sometimes',
    freqNote: 'Lost updates over HTTP come up in API design and concurrency rounds, usually as a follow-up to optimistic locking',
    modules: ['m04', 'm06'],
  },
  {
    id: 'iq-rest-09',
    cat: 'rest',
    q: 'Importing a 40,000-row price list takes two minutes. How do you expose it over REST?',
    answer: `I do not hold a request thread and a client connection for two minutes: gateways and mobile networks time out long before that, and a retry would start a second import. The start request answers at once:

\`\`\`http
POST /price-imports HTTP/1.1
Idempotency-Key: "5b0f1c3e-8f5e-4a4b-9a57-2f0d3c1b7a10"

HTTP/1.1 202 Accepted
Location: /price-imports/imp-0001
Retry-After: 5
\`\`\`

\`202\` means "accepted, not done". A worker runs the job from a queue, and the status resource reports where it is: \`GET /price-imports/imp-0001\` returns \`{"status": "RUNNING", "processed": 12000, "total": 40000}\`, then \`SUCCEEDED\` with a summary, or \`FAILED\` with a problem detail and the rejected rows. When the result is a resource of its own, the finished status links to it.

The design details I would call out. The start request takes an idempotency key, so a retry after a timeout returns the same \`imp-0001\` instead of starting another import. The job records progress in the database, so a restarted worker resumes rather than repeats. The status resource belongs to the caller, so another merchandiser cannot read it, and finished jobs expire after a documented time. Polling every few seconds is simple and works for every client; when clients cannot poll, a webhook or an event such as \`PriceListImported\` replaces it, at the cost of retries and signatures of its own.`,
    why: `The interviewer checks that you know the limits of synchronous HTTP and that "accepted" is a promise you must keep observable. A 3 mentions 202 and polling; a 4 adds the states of the status resource, idempotency for the start request, resumable progress, ownership and expiry. Trap: returning 200 after spawning a thread, with no way for anyone to learn that the job failed.`,
    followUps: [
      {
        q: 'What does the status resource return while the job is still running?',
        a: `\`200\` with the current state, the progress and a \`Retry-After\` hint, not \`202\` again: the status resource exists and was read successfully. Only the original \`POST\` answers \`202\`, because only that request was accepted for later processing.`,
      },
      {
        q: 'How would a merchandiser cancel a running import?',
        a: `With \`POST /price-imports/imp-0001/cancellation\`. The worker checks a cancellation flag between batches, so the cancellation takes effect at a batch boundary, and the status then shows \`CANCELLED\` with the number of rows already applied, so nobody has to guess what changed.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'Long-running operations with 202 and a status resource appear in API design question banks and design rounds, usually as a follow-up',
    modules: ['m04', 'm10'],
  },
  {
    id: 'iq-rest-10',
    cat: 'rest',
    q: 'How do you validate an incoming order request in Spring Boot, including its nested lines?',
    answer: `I put the constraints on the request records and take \`@Valid @RequestBody PlaceOrder order\` in the controller:

\`\`\`java
record PlaceOrder(
    @NotNull @PinCode String pinCode,
    @NotNull @Size(min = 1, max = 30) List<@Valid OrderLine> lines,
    @Size(max = 5) List<@NotBlank @Size(max = 40) String> instructions) {}

record OrderLine(@NotBlank @Pattern(regexp = "RR-SKU-\\\\d{4}") String sku,
                 @NotNull @Positive @Max(20) Integer quantity) {}
\`\`\`

Four details decide whether this is complete. Validation only descends where I ask: without \`List<@Valid OrderLine>\`, a line with quantity -3 passes. Every constraint except the not-null family treats \`null\` as valid, so a required, formatted field needs \`@NotNull\` as well as its format. Every list the client controls has an upper bound, because an unbounded list lets one request do unbounded work. And I use \`Integer\`, not \`int\`: under Jackson 3 a missing primitive fails inside the converter with a generic 400, not a field error.

Spring MVC then raises \`MethodArgumentNotValidException\` with paths such as \`lines[1].quantity\`, which my advice turns into one 400 problem detail whose \`errors\` array holds JSON Pointers like \`#/lines/1/quantity\`, so the app can mark each field. Rules that need data, such as whether the Baner store serves this PIN code or whether \`RR-SKU-0042\` is in stock, run in the service inside its transaction and come back as 422 or 409.`,
    why: `The interviewer checks whether your validation is actually complete and whether you separate shape from business rules. A 3 puts annotations on fields; a 4 knows cascading needs \`@Valid\`, that most constraints accept \`null\`, bounds every collection and maps failures to a precise 400. Trap: tests that only send valid nested objects, so nobody notices the nested constraints never run.`,
    followUps: [
      {
        q: 'What happens if you put `@Validated` on the controller class?',
        a: `It switches the controller to Spring's method-validation proxy, so a failed constraint on a path variable surfaces as \`ConstraintViolationException\`, which ends as a 500 unless you map it. Since Framework 6.1 Spring MVC validates handler parameters itself and returns 400, so the class-level annotation is a habit to drop.`,
      },
      {
        q: 'How do you check that a delivery slot\'s start is before its end?',
        a: `With a class-level constraint on the record, such as \`@ValidSlot\`, whose validator compares the two fields and reports the violation on \`to\` with \`buildConstraintViolationWithTemplate(...).addPropertyNode("to")\`. The client still gets a field path, and the rule lives next to the data it checks.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Coding',
    freq: 'Very often',
    freqNote: 'Bean Validation with @Valid is a staple of Spring Boot REST screens; nested validation and error mapping are common follow-ups',
    modules: ['m04'],
  },
  {
    id: 'iq-rest-11',
    cat: 'rest',
    q: 'Why should your controllers return DTOs instead of JPA entities?',
    answer: `Because an entity is shaped by the schema and by Hibernate, while the API is a contract with clients. Returning one causes four separate problems:

- **Leaks.** Every getter becomes a JSON field, so internal columns such as the cost price or the supplier code reach the client. OWASP calls this broken object property level authorisation, API3:2023.
- **Mass assignment.** Binding a request body into an entity makes every setter writable, so a rename request can also set the price of toned milk to ₹1.
- **Lazy loading.** Jackson touches associations while it serialises, which throws \`LazyInitializationException\` or, with open-in-view on, quietly runs N+1 queries outside the transaction.
- **Coupling.** Every column rename becomes a breaking API change.

So I use one record per direction, \`RenameProduct\` in and \`ProductView\` out, and map explicitly in the service, inside the transaction, from a query that fetches what the view needs. Often the query returns the DTO directly: \`select new ProductView(p.sku, p.name, p.price) from Product p where ...\`. The cost is mapping code, which I keep boring and close to the use case. MapStruct is fine for large models, but hand-written mapping is easier to review for what it exposes, and an explicit field list is what a security reviewer can check at a glance.`,
    why: `The interviewer checks that you see the API as a contract and the entity as an implementation detail. A 3 says "decoupling"; a 4 names the concrete failures, data leaks, mass assignment, lazy loading during serialisation and schema coupling, and knows the OWASP category. Trap: \`@JsonIgnore\` on entity fields as the fix, which keeps the coupling and fails the first time someone adds a column.`,
    followUps: [
      {
        q: 'Isn\'t mapping every entity to a DTO a lot of boilerplate?',
        a: `Some, but records keep it small, and projections often remove it, because the query returns the DTO. The mapping is the price of a contract you change deliberately; the alternative is a contract that changes whenever someone renames a column or adds a sensitive field.`,
      },
      {
        q: 'Where should the mapping happen, in the controller or in the service?',
        a: `In the service, inside the transaction, so any association it needs can still load, and the service returns something safe to serialise. The controller then only translates HTTP into a method call and the result back into a response.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'Entity versus DTO is a common Spring Boot interview question and code-review topic in recent question banks',
    modules: ['m04', 'm06', 'm08'],
  },
  {
    id: 'iq-rest-12',
    cat: 'rest',
    q: 'Code-first or API-first OpenAPI: which would you pick, and how do you keep the contract honest in CI?',
    answer: `Both can keep code and contract aligned; they differ in which one leads.

Code first, with springdoc-openapi 3.3, makes the controllers the source of truth: \`/v3/api-docs\` is generated from the mappings and from Bean Validation constraints, which become \`pattern\`, \`maxLength\` and \`required\`. The risk is that the contract changes whenever someone refactors a DTO. API first makes \`openapi.yaml\` the source: it is reviewed in a pull request before any code exists, OpenAPI Generator's \`spring\` generator turns it into interfaces (\`interfaceOnly=true\`, \`useRecords=true\`, \`useSpringBoot4=true\`), and the server does not compile until it implements them. I pick API first when other teams, partners or the mobile app build against the API in parallel, and code first when one team owns server and clients and speed matters more.

Either way, three gates in CI keep it honest:

1. **Lint.** Spectral with house rules, such as "every error response uses \`application/problem+json\`" and "paths are kebab-case", failing the build on warnings.
2. **Diff.** Compare the document with the one on the main branch, with a tool such as oasdiff, and fail on breaking changes: removed fields, changed types, new required parameters, unless a new version comes with them.
3. **Verify.** Tests that check real responses against the schema, or consumer-driven contract tests with Pact, so document and behaviour cannot drift apart.

The reviewed document is published as a build artefact; production serves no Swagger UI.`,
    why: `The interviewer checks that you treat the contract as a reviewed artefact with automated gates, not as documentation that rots. A 3 names springdoc and a generator; a 4 says when each approach wins and describes lint, breaking-change diffs and verification in CI. Trap: generating the document and never reading it, so the mobile app is the first to discover a breaking change.`,
    followUps: [
      {
        q: 'How do you stop people editing the generated server interfaces by hand?',
        a: `Generate them into \`target/generated-sources\` during the build and never commit them, so every build regenerates them from the YAML. The implementations live in classes that implement the generated interfaces, so a contract change becomes a compile error exactly where the code must change.`,
      },
      {
        q: 'Should `/v3/api-docs` be reachable in production?',
        a: `Usually not on the public port, because it maps the attack surface, internal endpoints included. I switch it off with \`springdoc.api-docs.enabled=false\` and Swagger UI with \`springdoc.swagger-ui.enabled=false\`, and publish the reviewed document instead, or protect both like Actuator endpoints.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Sometimes',
    freqNote: 'Contract-first design and OpenAPI tooling come up in API design rounds and in take-home tasks built from a given specification',
    modules: ['m04', 'm09'],
  },
  {
    id: 'iq-rest-13',
    cat: 'rest',
    q: 'Which API changes are breaking? Is adding a response field or an enum value safe?',
    answer: `A change is breaking when a client that worked yesterday fails, or worse, silently misbehaves today.

Adding an optional response field is safe for tolerant readers, clients that ignore unknown fields as Jackson 3 does by default. Adding an endpoint, or an optional request field with a server-side default, is safe too.

Breaking changes remove or change meaning: removing or renaming a field; changing its type, such as \`price\` from \`30.00\` to an object with amount and currency; making a request field required; tightening validation so yesterday's valid request gets 400; changing a status code, a problem \`type\` or the default sort order. The most dangerous kind changes meaning without changing shape, such as rupees to paise in the same field: nothing fails, and the app shows ₹3,000 for milk.

A new enum value is the classic trap. It is additive on the server, but a client with an exhaustive \`switch\`, or a generated client that rejects unknown strings, fails on the first \`OUT_FOR_DELIVERY\`. So I document enums as open sets, ask clients to handle unknown values, and announce new values like any other change.

I evolve rather than version: add the new field beside the old one, move clients over, watch traffic per client version, and remove the old field only in the next major version. CI compares each OpenAPI change with the main branch to catch accidental breaks before release.`,
    why: `The interviewer checks that you think from the client's side and know the subtle cases. A 3 lists removals and renames; a 4 covers changes of meaning, tightened validation, enums meeting exhaustive clients, and an expand-and-contract path checked in CI. Trap: "adding things is always safe", without the enum and required-field cases.`,
    followUps: [
      {
        q: 'How do you know when it is safe to remove the old field?',
        a: `When the clients that need it are gone. Tag requests with client name and app version, watch the share of old builds, announce a date, and on public APIs send \`Deprecation\` and \`Sunset\` headers. Removal is a decision based on traffic data, not on the calendar alone.`,
      },
      {
        q: 'Is reordering the fields of a JSON response a breaking change?',
        a: `Not for any correct JSON parser, because object members are unordered; Jackson 3 even sorts the properties of ordinary classes alphabetically by default. A client that relies on field order has a bug. Formats such as CSV or fixed-width files are different: there the order is the contract.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'Backward compatibility is a regular part of API design and microservices rounds; the enum case is a favourite follow-up',
    modules: ['m04'],
  },
  {
    id: 'iq-rest-14',
    cat: 'rest',
    q: 'How should an API tell a client it is rate limited, and how do you enforce the limit across several pods?',
    answer: `The response is \`429 Too Many Requests\` (RFC 6585) with \`Retry-After\`, and a problem detail so the body has the same shape as every other error. Well-behaved clients wait, and the app shows "try again in a minute" instead of hammering the endpoint. The IETF's RateLimit header draft (draft 12, November 2026) adds \`RateLimit-Policy\` and \`RateLimit\` fields that advertise the quota and what remains; it is still a draft, so I treat those headers as optional. A 503 is different: it says the whole service is overloaded, not this client.

Enforcement needs shared state, because an in-memory limit is multiplied by the number of pods. I run a token bucket in Redis: a Lua script reads \`tokens\` and \`updated\` from a hash, refills \`elapsed × rate\` up to the capacity, takes one token or refuses, and reads the time with \`redis.call('TIME')\` so every pod uses the server's clock. Each check is one atomic round trip.

The design decisions matter more than the algorithm. I key buckets by API key or customer, not by IP address: behind a mobile carrier's NAT thousands of customers share one address. Limits differ per endpoint: OTP sends per phone number are a cost and abuse control, product reads are generous. I decide what happens when Redis is down: a product page fails open, an OTP endpoint fails closed. Coarse limits sit at the gateway and business limits in the service, and refusals per client are a metric with an alert.`,
    why: `The interviewer checks the client contract and the distributed part. A 3 says "return 429"; a 4 adds \`Retry-After\` and a problem detail, explains why limits need shared atomic state, and chooses the bucket key and the failure mode per endpoint. Trap: per-pod in-memory counters, or limits keyed by client IP behind a gateway or NAT.`,
    followUps: [
      {
        q: 'Fixed window, sliding log or token bucket?',
        a: `A fixed window, \`INCR\` plus \`EXPIRE\`, is one counter but allows twice the limit across a window boundary. A sliding log is exact but stores one entry per request. A token bucket stores one small hash, allows bursts up to its capacity and enforces a steady average, which is why I default to it.`,
      },
      {
        q: 'Should refused requests count against the client\'s quota?',
        a: `Usually not in a token bucket: a refused request takes no token, so a client that backs off recovers at the refill rate. I still count refusals per client as a metric, because a sudden rise in 429s often means a scraper or a broken retry loop in a new app release.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Design',
    freq: 'Often',
    freqNote: 'Rate limiting is a frequent API and system design question, often asked as a filter or gateway design exercise',
    modules: ['m07', 'm11', 'm04'],
  },
  {
    id: 'iq-rest-15',
    cat: 'rest',
    q: 'How do you make a payment `POST` idempotent?',
    answer: `I make the retry safe end to end, because after a timeout the client cannot know whether \`POST /payments\` charged Ananya's ₹60.00.

The client creates one \`Idempotency-Key\` per payment attempt, a UUID, and reuses it on every retry. The server scopes the key to the authenticated client and stores it with a fingerprint, a hash of the method, path and canonical body.

Step one is a short transaction: \`insert into idempotency_key ... on conflict do nothing\`. Exactly one request wins the insert and owns the work, because the database decides, not a select-then-insert. A loser reads the row: a different fingerprint gets \`422\`, \`IN_PROGRESS\` gets \`409\` with \`Retry-After\`, and \`COMPLETED\` replays the stored status and body.

The owner then calls PaySetu outside any database transaction and forwards the same key, so the provider deduplicates too. A second transaction writes the payment row, the stored response and \`COMPLETED\` together.

The crash window is the interesting part. If the service dies after PaySetu charged but before that commit, the row stays \`IN_PROGRESS\`. So the row carries a lease: once it expires, a retry or a recovery job asks PaySetu for the charge made with that key and completes the record instead of charging again. If the call failed before any money moved, I mark the key retryable. Behind all this sit a unique constraint allowing one captured payment per order, a daily reconciliation with PaySetu, and key expiry after 24 hours.`,
    why: `The interviewer checks whether "charge once" survives concurrency and crashes, not only one polite retry. A 3 stores the key and replays the response; a 4 lets a unique constraint pick the winner, keeps the remote call out of the transaction, handles the crash between charge and commit, and adds a business constraint and reconciliation. Trap: "check whether the key exists, then process", which charges twice when two retries arrive together.`,
    followUps: [
      {
        q: 'Why not keep idempotency keys only in Redis?',
        a: `\`SET idem:payments:<key> IN_PROGRESS NX PX 86400000\` is a fast guard, but Redis replication is asynchronous, so a failover can lose a key written moments earlier, and the next retry would charge again. The authoritative record belongs next to the payment rows in PostgreSQL, where the key and the result commit together.`,
      },
      {
        q: 'What should the fingerprint include?',
        a: `The method, the path and a canonical form of the body: sorted keys and fixed number formats, so \`60\` and \`60.00\` hash the same. Without that canonical form, a client library that reorders JSON fields turns an honest retry into a \`422\`, and support gets a confusing ticket.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Design',
    freq: 'Often',
    freqNote: 'Idempotent payment APIs are a recurring design question in fintech and e-commerce backend rounds and in 2026 API design question banks',
    modules: ['m04', 'm07', 'm11'],
    mustInclude: 15,
  },
  {
    id: 'iq-rest-16',
    cat: 'rest',
    q: 'How do you version a REST API, and what does Spring Framework 7 provide?',
    answer: `My first move is to avoid needing a version: additive changes such as a new optional field break nobody, so I version only breaking changes, like \`price\` turning from a string into an object.

When I do version, Spring Framework 7 makes the version a mapping condition. In Boot 4.2 I set where it travels with properties, for example \`spring.mvc.apiversion.use.header=API-Version\`, \`default=1.0\` and \`supported=1.0,2.0\`, and declare versions on the mappings:

\`\`\`java
@GetMapping(path = "/products/{sku}", version = "1.0")
ProductV1 productV1(@PathVariable String sku) { return catalogue.v1(sku); }

@GetMapping(path = "/products/{sku}", version = "2.0")
ProductV2 productV2(@PathVariable String sku) { return catalogue.v2(sku); }

@GetMapping(path = "/stores", version = "1.0+")
List<StoreView> stores() { return catalogue.stores(); }
\`\`\`

The strategy resolves the version from a header, query parameter, path segment or media type parameter, parses it semantically so \`1\`, \`1.0\` and \`v1\` are equal, and rejects unsupported versions with 400 through \`InvalidApiVersionException\`; a missing version raises \`MissingApiVersionException\` unless a default exists. \`1.0+\` is a baseline, so unchanged endpoints such as \`/stores\` need no copy per version. \`StandardApiVersionDeprecationHandler\` adds \`Deprecation\`, \`Sunset\` and \`Link\` headers to old versions.

The trade-offs: a header keeps URIs stable but needs \`Vary: API-Version\` behind a CDN, which Spring does not add; a path segment is visible and easy to route, but every path must then carry it. On the client side, \`RestClient\` sends the version through an \`ApiVersionInserter\`. Both versions map from one domain model, and the version is a metric tag, so I know who still calls 1.0 before its sunset.`,
    why: `The interviewer checks two things: that you prefer evolution to versions, and that you know the mechanics of your framework. A 3 compares path and header versioning; a 4 adds when not to version, fixed and baseline mappings, the 400s for bad versions, deprecation headers and the caching and client-side details. Trap: bumping the version for every additive change.`,
    followUps: [
      {
        q: 'What breaks if you use the path strategy while some endpoints have no version segment?',
        a: `The path resolver reads the configured segment of every request, so \`GET /products/RR-SKU-0042\` is parsed as version 42 and rejected with 400. Put every endpoint under \`/api/{version}\`, or use \`usePathSegment(index, predicate)\` (Framework 7.0.6 and later) to say which paths carry a version.`,
      },
      {
        q: 'How long do you keep an old version alive?',
        a: `As long as real clients need it, bounded by a published sunset date. Customer apps update slowly, so Rasoi Rush keeps the previous major version for at least six months after the next one ships, watches per-version traffic, contacts the owners of the remaining clients, and only then removes the mappings.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'API versioning is a standard API design question; built-in versioning in Framework 7 is new material in 2026 Spring guides',
    modules: ['m04', 'm10'],
    mustInclude: 16,
  },
  {
    id: 'iq-rest-17',
    cat: 'rest',
    q: 'How do you return consistent errors with RFC 9457 problem details?',
    answer: `Consistency comes from one format, one catalogue of problems and one place that maps exceptions. The format is RFC 9457: \`application/problem+json\` with \`type\`, \`title\`, \`status\`, \`detail\` and \`instance\`, plus extension members. For Rohan's order to the Baner store:

\`\`\`json
{ "type": "https://api.rasoirush.in/problems/delivery-not-available",
  "title": "Delivery not available", "status": 422,
  "detail": "Store PNQ-BANER does not deliver to PIN code 560102",
  "instance": "urn:rasoirush:correlation:7f3c9a10",
  "storeCode": "PNQ-BANER", "pinCode": "560102" }
\`\`\`

Clients branch on \`type\`, so the catalogue gives every problem a permanent URI and title. \`detail\` describes this occurrence with facts the client can use, never exception messages, class names or host names.

In Spring, domain exceptions extend \`ErrorResponseException\`, or a \`@RestControllerAdvice\` maps them to \`ProblemDetail\`. That advice extends \`ResponseEntityExceptionHandler\`, so framework errors such as 405, 415 and validation failures come out in the same shape; a bare \`@ExceptionHandler(Exception.class)\` would turn them into 500s. Boot's \`spring.mvc.problemdetails.enabled\` covers framework exceptions only. On Framework 7.1 I add \`renderUnhandledExceptions(true)\` as the safety net, which renders anything unmapped as a 500 without \`detail\`, and an \`ErrorResponse.Interceptor\` that sets \`instance\` from the correlation ID, because 7.1 no longer fills it with the request path.

To keep every service identical, the catalogue and the advice live in a small shared starter, the gateway answers in the same format, and dashboards count errors by \`type\`, a low-cardinality tag.`,
    why: `The interviewer checks whether errors are designed as part of the contract. A 3 shows a \`@ControllerAdvice\` returning a JSON body; a 4 names the RFC members and who reads each, keeps a stable catalogue of types, covers framework and unhandled exceptions, and keeps internals out of \`detail\`. Trap: a catch-all handler that turns 405 and 415 into 500s, or \`ex.getMessage()\` in the response.`,
    followUps: [
      {
        q: 'How do you report ten validation errors at once?',
        a: `One 400 problem detail with an \`errors\` extension: an array whose entries carry a JSON Pointer, such as \`#/lines/1/quantity\`, and a \`detail\`, the pattern RFC 9457 suggests for several problems in one response. The client can mark each field without parsing messages.`,
      },
      {
        q: 'Should `type` URIs resolve to a web page?',
        a: `They need not resolve, but a page that documents the problem, its causes and the fix helps developers. What matters is that a \`type\` is permanent: never reuse it for another meaning and never change its title, because clients branch on it like a field name.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'Global exception handling with @RestControllerAdvice is a staple of Spring Boot question banks; 2026 API design guides now name RFC 9457',
    modules: ['m04'],
    mustInclude: 17,
  },
  {
    id: 'iq-rest-18',
    cat: 'rest',
    q: 'Design a returns API for Rasoi Rush: a customer returns two items from a delivered order and gets a refund.',
    answer: `I start from the resources and the state machine. A return belongs to an order and has lines: \`POST /orders/RR-PNQ-2027-000123/returns\` with an \`Idempotency-Key\` and a body such as \`{"lines": [{"sku": "RR-SKU-0311", "quantity": 1, "reason": "DAMAGED"}]}\`, answered with \`201 Created\` and \`Location: /returns/ret-000045\`. Its states are \`REQUESTED\`, \`APPROVED\`, \`PICKED_UP\` and \`REFUNDED\`, or \`REJECTED\`, modelled as a sealed \`ReturnState\`.

Each rule maps to a status code. The order must be delivered and inside the return window, otherwise \`422\` with a catalogue type. Nobody may return more than was delivered minus earlier returns, also \`422\`. A return for another customer's order is \`404\`. Staff approve with \`POST /returns/ret-000045/approval\`, and the rider app records the pickup the same way, each guarded by \`If-Match\` on the return's version.

The refund is asynchronous, because PaySetu settles a UPI refund later. Approval writes a \`ReturnApproved\` event to the outbox in the same transaction; \`payment-service\` then creates \`POST /payments/pay-000001/refunds\` with its own idempotency key, and the return shows \`"refund": {"status": "PENDING"}\` until the webhook confirms it.

The schema is \`return_request(id, order_id, state, version, created_at)\` and \`return_line(return_id, order_line_id, quantity, reason)\` with \`check (quantity > 0)\`. Creating a return locks the order row \`FOR UPDATE\` before summing earlier returns, so two concurrent requests cannot exceed the delivered quantity. \`GET /customers/me/returns\` uses keyset cursors.`,
    why: `The interviewer checks structure under ambiguity: resources, states, rules, failure handling and data. A 3 lists endpoints; a 4 drives the design from the state machine, maps each rule to a status code, makes creation idempotent, keeps the refund asynchronous through an outbox and closes the concurrency hole. Trap: one \`PATCH /orders/{id}\` that edits status fields directly and leaves the refund to chance.`,
    followUps: [
      {
        q: 'How do you stop two simultaneous requests from returning the same curd twice?',
        a: `Serialise them on the order: lock the order row \`FOR UPDATE\`, sum the delivered minus already returned quantity per line, then insert the return. The second request waits, sees the first return and gets \`422\`. A check constraint cannot enforce this, because the rule spans several rows.`,
      },
      {
        q: 'Why not refund synchronously inside the approval request?',
        a: `The refund depends on PaySetu, which can be slow or answer later through a webhook. Holding the approval transaction open across that call would hold locks and a connection, and failing an approval because PaySetu timed out would be wrong too. The outbox makes "approved" and "refund requested" one atomic decision.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'Open-ended "design the API for this feature" questions are standard in backend design rounds; returns and refunds are a common e-commerce variant',
    modules: ['m04', 'm05', 'm11'],
  },
  {
    id: 'iq-rest-19',
    cat: 'rest',
    q: 'What is HATEOAS, and do you use it in your APIs?',
    answer: `HATEOAS, "hypermedia as the engine of application state", is the REST constraint in which responses carry links that tell the client what it can do next, so the client follows links instead of building URIs itself. In the Richardson maturity model it is level 3: level 1 introduces resources, level 2 adds proper methods and status codes, level 3 adds hypermedia.

Most production JSON APIs, including the ones I build, sit at level 2 with selected links. I always return links where they remove guesswork: \`Location\` on a \`201\`, \`next\` and \`prev\` cursors or a \`Link: <...>; rel="next"\` header for pagination, \`Location\` to the status resource after a \`202\`, and a link to the migration guide in deprecation headers. Spring Data's \`PagedModel\` and the Spring HATEOAS project can render richer links when a team wants them.

Full hypermedia pays off when clients are generic, such as API browsers or long-lived partner integrations that must survive URI changes, and when the available actions depend on state: an order offers a \`cancel\` link only while it is still \`PLACED\`. It costs payload size and client discipline. Most mobile and web clients are written against documentation and an OpenAPI file, and they ignore links unless the team agrees to follow them, so I add hypermedia where it changes client behaviour rather than everywhere.`,
    why: `The interviewer checks that you know the term and can take an honest, practical position. A 3 defines HATEOAS; a 4 places it in the maturity model, says where links really help, such as pagination, \`Location\` and state-dependent actions, and why most JSON APIs stop at level 2. Trap: claiming every API you built was "fully RESTful" without knowing what level 3 requires.`,
    followUps: [
      {
        q: 'What is the difference between REST and "an HTTP API that returns JSON"?',
        a: `REST is an architectural style with constraints: client-server, statelessness, cacheability, a uniform interface, layering and hypermedia. Most JSON APIs adopt resources, methods and status codes but skip hypermedia, which makes them level-2 HTTP APIs. The label matters less than consistent, documented behaviour.`,
      },
      {
        q: 'What does a state-dependent link look like for an order?',
        a: `While the order is \`PLACED\`, the response includes \`"_links": {"cancel": {"href": "/orders/RR-PNQ-2027-000123/cancellation"}}\`; once it is out for delivery, the link disappears. The app shows a cancel button only when the link is present, so the cancellation rule lives on the server.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'HATEOAS and the Richardson maturity model appear in the REST question banks reviewed, mostly as early screening questions',
    modules: ['m04'],
  },
];
