// Lesson 4.7 · Contracts and HTTP concurrency
export default {
  id: 'l4-7',
  num: '4.7',
  title: 'Contracts and HTTP concurrency',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l4-6'],
  simple:
    'An OpenAPI file is the written contract of an API: every path, field, status code and error shape that clients may rely on. You either generate it from the code or write it first and generate code from it, and in both cases a linter checks it in the build. ETags let two people edit the same product safely: each update names the version it was based on, and the server refuses it with 412 if someone else changed the product first.',
  analogy: {
    text:
      'A government tender is published to every supplier before work starts, and a reviewer checks it against the department\'s house rules before it goes out: that is an OpenAPI file and its linter. At the ration shop, the shared stock register has a stamped page number. Before writing an entry, the clerk checks that the stamp still matches the one on the copy they read; if a colleague wrote in between, the clerk reads the page again before writing.',
    limit:
      'The clerk checks the stamp out of habit. HTTP checks it only when the client sends `If-Match`, so an API that does not insist on it, with `428`, still lets clients overwrite each other blindly.',
  },
  how: `#### OpenAPI: code first or API first

An OpenAPI 3.1 document describes every path and operation, its parameters, request body, responses and schemas, which in 3.1 are full JSON Schema. Clients generate code from it, tests check against it, and reviewers read it. There are two ways to keep it true.

*Code first* with springdoc-openapi 3.3.1 (\`springdoc-openapi-starter-webmvc-api\`, or \`-webmvc-ui\` to add Swagger UI) scans the MVC mappings at start-up and serves the document at \`/v3/api-docs\`. Use 3.3.1 or later: it fixes advisory GHSA-x95v-pjqx-w86x, in which concurrent requests could put the server URL built from one request's \`Host\` header into the document another client received. The recorded document is OpenAPI \`3.1.0\`. springdoc reads Bean Validation constraints into the schema (\`CreateProduct\` came out with \`pattern\`, \`maxLength\`, \`minimum\` and \`required\`), declares \`application/problem+json\` for handlers that return \`ProblemDetail\`, and takes descriptions from \`@Operation\`, \`@ApiResponse\`, \`@Tag\` and \`@OpenAPIDefinition\`. \`GroupedOpenApi\` beans split one service into several documents, \`/v3/api-docs/{group}\`; the recorded run produced a bare and a documented one. Without \`produces\`, springdoc declares success responses as \`*/*\`.

*API first* reverses the order: write \`openapi.yaml\`, review it like code, then generate server interfaces with OpenAPI Generator's \`spring\` generator (options such as \`interfaceOnly=true\`, \`useSpringBoot4=true\`, \`useJackson3=true\`, \`useRecords=true\`, and \`springApiVersion\` for Framework 7's \`version\` attribute), and implement them. The checkpoint at the end of this module works this way: two endpoints from a given specification.

| | Code first (springdoc) | API first (generator) |
|---|---|---|
| Source of truth | the controllers | the YAML file |
| Drift | impossible, but the contract changes whenever the code does | impossible, because the code compiles against it |
| Review | after implementation, in the generated file | before implementation, in a pull request |
| Best for | one team owns server and clients | several teams, partners, or the mobile app built in parallel |

#### Linting with Spectral

A contract can be valid and still poor: no descriptions, verbs in paths, home-made error bodies. Spectral 6.17.1 checks a document against rules: \`npx @stoplight/spectral-cli lint openapi.json --ruleset .spectral.yaml --fail-severity=warn\`. The recorded ruleset \`extends: ["spectral:oas"]\`, which supplies rules such as \`operation-description\` and \`operation-tag-defined\`, and adds two house rules: \`rasoi-problem-json\` (error responses must use \`application/problem+json\`) and \`rasoi-kebab-case-paths\`. Each rule selects nodes with a JSONPath expression (\`given\`) and applies a function (\`truthy\`, \`pattern\`). The bare document failed with 3 errors and 7 warnings and exit code 1; the documented one passed with exit code 0. In CI, that exit code is the gate, and the lab adds a second check: the v1 to v2 difference must be additive only (lesson 4.6).

#### ETags and conditional requests

An *entity tag* (ETag) is a validator for one representation of a resource. A strong ETag such as \`"v3"\`, taken from the row version (\`@Version\`, lesson 6.1), changes whenever the product changes; a weak one, \`W/"..."\`, only claims semantic equivalence. Two kinds of request use it.

A *conditional GET* sends \`If-None-Match: "v3"\`; if nothing changed, the answer is \`304\` without a body (recorded). It saves bandwidth and client work.

A *conditional update* prevents lost updates between people. Packer A and packer B both read version 3; A saves with \`If-Match: "v3"\` and gets \`"v4"\`; B saves from the stale copy with \`If-Match: "v3"\` and gets \`412 Precondition Failed\` (recorded, with a problem detail naming \`"v4"\`). An update without \`If-Match\` gets \`428 Precondition Required\` (RFC 6585), so nobody can skip the check.

{{diagram:l4-7-lost-update}}

\`WebRequest.checkNotModified(etag)\` evaluates the preconditions in the order RFC 9110 prescribes: \`If-Match\`, \`If-Unmodified-Since\`, \`If-None-Match\`, \`If-Modified-Since\`. For \`GET\` and \`HEAD\` a matching \`If-None-Match\` sets \`304\`; for unsafe methods a failed \`If-Match\` sets \`412\`. \`If-Match\` uses strong comparison, so weak ETags never match it. The check and the write must be one atomic step, or a second request can slip in between: in SQL, \`UPDATE product SET ..., version = version + 1 WHERE sku = :sku AND version = :expected\` and check that one row changed; with JPA, let \`@Version\` do it (lesson 6.6). The recorded service compares the version again inside \`computeIfPresent\` for the same reason.

\`ShallowEtagHeaderFilter\` is a different tool. It buffers the response, computes an MD5 hash of the body as the ETag (recorded \`"03c82d070b18a8101142350557fe63432"\`) and answers \`304\` when it matches. The handler still runs: the recorded price list was built twice for one \`200\` and one \`304\`. It saves bandwidth, not work, and it cannot protect writes.

#### The binding nesting limit (7.1)

Spring binds request parameters into objects for \`@ModelAttribute\` arguments, for example \`?order.customer.address.country.region.name=Maharashtra\`. Since Framework 7.1.1, \`WebDataBinder\` limits the nesting depth of a parameter name, the number of intermediate properties, to 5 by default (\`DEFAULT_MAX_NESTED_PATH_DEPTH\`). A deeper name that starts with a property of the target object is rejected with \`400\` (recorded: \`ServletRequestBindingException: Nesting depth of request parameter exceeds the maximum\`); other parameters are still ignored. Raise it where needed with \`binder.setMaxNestedPathDepth(6)\` in an \`@InitBinder\` method, called before any other binder configuration, or for all controllers through \`ConfigurableWebBindingInitializer\`. Constructor binding into records has its own limit, \`setMaxNestedConstructorDepth\`, 100 by default, which is why the record version accepted depth 6. The limit applies to parameter names, not to JSON bodies, where Jackson's \`StreamReadConstraints\` allows a nesting depth of 500. In 7.1.0 the default was 100 for all binding.`,
  diagrams: [
    {
      id: 'l4-7-lost-update',
      type: 'sequence',
      title: 'If-Match stops a lost update',
      desc:
        'Packer A and packer B both read product RR-SKU-0042 and receive ETag "v3". Packer A sends PUT with price 32.00 and If-Match "v3"; catalogue-service accepts it and returns ETag "v4". Packer B then sends PUT with price 28.00 and If-Match "v3", based on the stale copy; catalogue-service answers 412 Precondition Failed because the current ETag is "v4". Packer B must read the product again, see A\'s change and decide before retrying with If-Match "v4".',
      actors: [
        { id: 'a', label: 'Packer A', kind: 'actor' },
        { id: 'b', label: 'Packer B', kind: 'actor' },
        { id: 'svc', label: 'catalogue-service', kind: 'service' },
      ],
      steps: [
        { from: 'a', to: 'svc', label: 'GET /products/RR-SKU-0042' },
        { from: 'svc', to: 'a', label: '200, ETag "v3"', style: 'reply' },
        { from: 'b', to: 'svc', label: 'GET /products/RR-SKU-0042' },
        { from: 'svc', to: 'b', label: '200, ETag "v3"', style: 'reply' },
        { from: 'a', to: 'svc', label: 'PUT price 32.00, If-Match "v3"' },
        { from: 'svc', to: 'a', label: '200, ETag "v4"', style: 'reply' },
        { from: 'b', to: 'svc', label: 'PUT price 28.00, If-Match "v3"' },
        { from: 'svc', to: 'b', label: '412: it is now "v4"', style: 'bad' },
        { note: 'B reads again before retrying', over: ['b'] },
      ],
    },
  ],
  example: {
    intro:
      'Three recorded runs. The first plays the two packers against `catalogue-service`, then compares a version-based ETag with `ShallowEtagHeaderFilter`. The second generates two OpenAPI documents with springdoc 3.3.0 and lints both with Spectral 6.17.1, as a CI step would. The third is a `MockMvcTester` test of the binding nesting limit of Framework 7.1.1.',
    tabs: [
      { label: 'ETag, If-Match and 412', example: 'm04/l4-7/etag-if-match' },
      { label: 'springdoc and Spectral', example: 'm04/l4-7/openapi-lint' },
      { label: 'Binding nesting limit (MockMvcTester)', example: 'm04/l4-7/nesting-limit' },
    ],
    after:
      'In the first run, the second packer\'s update failed with `412` and a detail that names the current version, and an update without `If-Match` got `428`, so no client can skip the check. The shallow ETag produced a `304` too, yet the build counter says the price list was computed twice. In the lint run, the bare document broke the house rule three times through its home-made `ErrorBody`: the scoped `LegacyErrors` advice added a `409` without `application/problem+json` to every bare operation. It also missed descriptions and global tags; the documented document passed. Exit codes 1 and 0 are what a pipeline acts on. In the binding test, depth 5 bound, depth 6 was rejected with `400`, the `@InitBinder` controller accepted it, and the record-based form accepted it under the separate constructor limit.',
  },
  tryIt: [
    {
      id: 'l4-7-t1',
      type: 'predict',
      prompt:
        'Both packers read `RR-SKU-0042` with `ETag: "v3"`. Packer A saves successfully and receives `"v4"`. Packer B now sends `PUT` with `If-Match: "v3"`. What does B receive?',
      options: [
        { text: '`412 Precondition Failed`', correct: true, why: 'Right. `If-Match` names a version that is no longer current, so `checkNotModified` reports the failed precondition, as in the recorded run.' },
        { text: '`409 Conflict`', correct: false, why: '409 fits a conflict the server detects on its own, such as a `@Version` mismatch without preconditions. Here the client sent a precondition, and its failure is 412.' },
        { text: '`200`, and B\'s price overwrites A\'s', correct: false, why: 'That is the lost update the precondition exists to prevent.' },
        { text: '`304 Not Modified`', correct: false, why: '304 answers a conditional GET; for an update the failed precondition is 412.' },
      ],
    },
    {
      id: 'l4-7-t2',
      type: 'fixbug',
      prompt:
        'Price edits still get lost sometimes, although the endpoint supports ETags. Click the line that lets an update skip the check.',
      code: `@PutMapping("/products/{sku}")
ResponseEntity<Product> update(@PathVariable String sku, @RequestBody ProductUpdate update,
        @RequestHeader(name = "If-Match", required = false) String ifMatch, WebRequest request) {
    Product current = products.get(sku);
    if (ifMatch != null && request.checkNotModified(current.etag())) {
        throw problem(HttpStatus.PRECONDITION_FAILED, "Product changed since you read it");
    }
    Product saved = products.saveIfVersion(sku, update, current.version());
    return ResponseEntity.ok().eTag(saved.etag()).body(saved);
}`,
      bugLines: [5],
      fix: 'Require the precondition: when `ifMatch == null`, throw a `428 Precondition Required` problem detail, then call `checkNotModified` unconditionally, as the recorded `ProductController` does.',
      why: 'A client that omits `If-Match`, for example an old admin tool, skips the check entirely and overwrites whatever changed since it read the product.',
    },
    {
      id: 'l4-7-t3',
      type: 'fill',
      prompt: 'Complete the CI step so that Spectral uses the repository\'s ruleset and fails the build on warnings as well as errors.',
      code: 'npx @stoplight/spectral-cli@6.17.1 lint target/openapi.json --ruleset ___ --fail-severity=___',
      blanks: [['.spectral.yaml', './.spectral.yaml', '.spectral.yml'], ['warn']],
      why: '`--ruleset` points at the rules (built-in `spectral:oas` plus house rules), and `--fail-severity=warn` makes Spectral exit with 1 when any warning or error is found; the default threshold is `error`.',
    },
  ],
  mistakes: [
    {
      mistake: 'Generating an OpenAPI document but never linting, reviewing or diffing it.',
      fix: 'Lint it in CI with Spectral, review changes to it in pull requests, and fail the build on breaking differences against the main branch.',
    },
    {
      mistake: 'Leaving `/v3/api-docs` and Swagger UI open on the production port.',
      fix: 'Switch them off in production (`springdoc.api-docs.enabled=false`, `springdoc.swagger-ui.enabled=false`) and publish the reviewed document instead, or protect them like Actuator endpoints.',
    },
    {
      mistake: 'Using `ShallowEtagHeaderFilter` to protect updates.',
      fix: 'It hashes the body after the handler has run, so it only saves bandwidth on reads. Use a version-based ETag with `If-Match` and an atomic version check for writes.',
    },
    {
      mistake: 'Checking `If-Match`, then saving without re-checking the version in the same atomic step.',
      fix: 'Put the version in the write: `UPDATE ... WHERE sku = :sku AND version = :expected` with a row-count check, or JPA `@Version`, so two updates that both passed the check cannot both win.',
    },
    {
      mistake: 'Sending weak ETags (`W/"v3"`) from endpoints that accept `If-Match`.',
      fix: '`If-Match` uses strong comparison, so every update would fail with 412. Use strong ETags derived from the version for anything clients may update.',
    },
    {
      mistake: 'Raising `setMaxNestedPathDepth` globally after the 7.1.1 upgrade broke one search form.',
      fix: 'Raise it only in that controller\'s `@InitBinder`, or flatten the form object; the limit exists to stop deep parameter paths from walking object graphs.',
    },
  ],
  production:
    'In the Rasoi Rush pipeline, each service publishes its OpenAPI document as a build artefact; CI lints it with the shared Spectral ruleset, compares it with the main branch, and blocks merges that remove fields or change types without a new version. The mobile team generates its client from the published file, so a red lint result costs minutes, while a broken app release costs a week. Keep internal endpoints out of the public document with springdoc groups, and do not serve Swagger UI in production. ETags earn their keep twice. On the read side, a CDN or the app revalidates prices with `If-None-Match` and receives `304`s instead of full bodies during the evening peak. On the write side, store managers and the pricing job no longer overwrite each other: a `412` tells the admin screen to reload and show what changed. Track `412` and `428` rates, since a spike after a release usually means a client stopped sending `If-Match`. When upgrading to Framework 7.1.1, search the code for `@ModelAttribute` forms with deep paths, because the new default depth of 5 turns them into `400`s.',
  deeper:
    'OpenAPI 3.1 aligned its schemas with JSON Schema 2020-12, so `nullable: true` became `type: [string, "null"]` and `examples` replaced `example` in schemas; check that your generator and linter support 3.1, as springdoc 3.3.0 and Spectral 6.17.1 do. To publish the document at build time without starting the service by hand, springdoc offers a Maven plugin that runs the application during the `integration-test` phase and downloads `/v3/api-docs`. Spectral rulesets can also load custom functions written in JavaScript, which is how teams enforce rules such as "every list endpoint takes a `limit`". On the HTTP side, `If-Match: *` means "only if the resource exists", which turns a `PUT` into a safe update of an existing product rather than a create. `If-Unmodified-Since` with `Last-Modified` works too, but HTTP dates have one-second resolution, so two edits within a second look identical; ETags do not have that problem. A collection can carry an ETag as well, for example a hash of the page\'s item versions, which lets the app revalidate a whole price list. Finally, `ShallowEtagHeaderFilter` buffers the whole response in memory before writing it, which also disables streaming for the URLs it covers.',
  interview: {
    answer:
      'I use optimistic concurrency over HTTP. Every product response carries a strong ETag built from the row version, like "v3". An update must send If-Match with the ETag it was based on: a missing header gets 428 Precondition Required, and a stale one gets 412 Precondition Failed, so the admin screen reloads and shows what changed instead of silently overwriting it. The check and the write are one atomic step, an UPDATE with "where version = expected" or JPA\'s @Version, because two requests can pass a check at the same moment. The same ETag gives conditional GETs: If-None-Match returns 304 without a body. I do not use ShallowEtagHeaderFilter for this; it hashes the body after the handler ran, so it saves bandwidth but protects nothing.',
    followUps: [
      {
        q: 'Code-first or API-first OpenAPI?',
        a: 'Code first with springdoc when one team owns the server and its clients, because the document cannot drift from the code. API first with a generator when partners or the mobile team work in parallel, because the contract is reviewed before anything is built. Either way, lint it with Spectral and diff it in CI.',
      },
      {
        q: 'What is the difference between 409 and 412 for a conflicting update?',
        a: '412 means a precondition the client sent, usually `If-Match`, failed. 409 means the server found a conflict on its own, for example a JPA `@Version` mismatch on an update that carried no precondition. With `If-Match` required, clients see 412.',
      },
    ],
  },
  recall: {
    line: 'OpenAPI 3.1 is the contract: springdoc (code first) or a generator (API first), linted by Spectral in CI; strong version ETags: If-None-Match gives 304, If-Match stale gives 412, missing gives 428, check and write atomically; ShallowEtagHeaderFilter saves bandwidth only; 7.1.1 binding depth 5 (constructor binding 100).',
    cards: [
      { front: 'What does `428 Precondition Required` tell a client?', back: 'That this endpoint requires a conditional request, usually `If-Match` with the ETag it read; it was defined in RFC 6585 to stop blind overwrites.' },
      { front: 'Why does `ShallowEtagHeaderFilter` not prevent lost updates?', back: 'It computes an MD5 hash of the response body after the handler has run, so it can answer 304 on reads but cannot check a precondition before a write.' },
      { front: 'What is the default maximum nesting depth for web data binding in Framework 7.1.1?', back: '5 for request parameters bound through setters (`WebDataBinder.DEFAULT_MAX_NESTED_PATH_DEPTH`); deeper paths into the target object get 400. Constructor binding has a separate limit of 100.' },
      { front: 'Which command lints an OpenAPI file with Spectral and fails on warnings?', back: '`npx @stoplight/spectral-cli lint openapi.json --ruleset .spectral.yaml --fail-severity=warn`; the exit code is 1 when results at or above that severity exist.' },
    ],
  },
  quick: [
    {
      id: 'l4-7-q1',
      type: 'single',
      prompt: 'What does `GET /products/RR-SKU-0042` with `If-None-Match: "v3"` return when the current ETag is `"v3"`?',
      options: [
        { text: '`304 Not Modified` without a body', correct: true, why: 'The client\'s copy is current; the recorded run returned 304 with the ETag header only.' },
        { text: '`412 Precondition Failed`', correct: false, why: '412 is for failed preconditions on unsafe methods or `If-Match`; a matching `If-None-Match` on GET gives 304.' },
        { text: '`200` with the body', correct: false, why: 'That is the answer when the ETags differ.' },
        { text: '`204 No Content`', correct: false, why: '204 is a successful response with no content, not a cache revalidation.' },
      ],
    },
    {
      id: 'l4-7-q2',
      type: 'multi',
      prompt: 'Which statements about springdoc-openapi 3.3.1 on Boot 4.2 are true? Select all that apply.',
      options: [
        { text: 'It serves an OpenAPI 3.1.0 document at `/v3/api-docs`.', correct: true, why: 'Recorded: `jq -r .openapi` printed 3.1.0.' },
        { text: 'It turns `@Size(max = 80)` into `maxLength: 80`.', correct: true, why: 'Bean Validation constraints become JSON Schema keywords, as the recorded `CreateProduct` schema shows.' },
        { text: '`GroupedOpenApi` beans produce several documents from one service.', correct: true, why: 'The recorded run served `/v3/api-docs/bare` and `/v3/api-docs/documented`.' },
        { text: 'It lints the document and fails the build on missing descriptions.', correct: false, why: 'springdoc only generates; Spectral did the linting in the recorded run.' },
      ],
    },
    {
      id: 'l4-7-q3',
      type: 'short',
      prompt: 'Which `WebDataBinder` method raises the 7.1.1 nesting limit for one controller\'s `@InitBinder`?',
      accept: ['setMaxNestedPathDepth', 'setMaxNestedPathDepth(6)', 'binder.setMaxNestedPathDepth', '/^(binder\\.)?setmaxnestedpathdepth(\\(\\d+\\))?;?$/i'],
      answer: '`binder.setMaxNestedPathDepth(6)`, called before any other binder configuration.',
      why: 'The recorded `DeepReportController` used it to accept a depth-6 parameter that the default limit of 5 rejected.',
    },
  ],
  refs: [
    { title: 'springdoc-openapi documentation', url: 'https://springdoc.org/' },
    { title: 'Spectral documentation (Stoplight)', url: 'https://docs.stoplight.io/docs/spectral/674b27b261c3c-overview' },
    { title: 'RFC 9110, section 13: Conditional Requests', url: 'https://www.rfc-editor.org/rfc/rfc9110.html#name-conditional-requests' },
  ],
};
