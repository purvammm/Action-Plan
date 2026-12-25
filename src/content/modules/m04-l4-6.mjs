// Lesson 4.6 · API versioning and evolution
export default {
  id: 'l4-6',
  num: '4.6',
  title: 'API versioning and evolution',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l4-5'],
  simple:
    'Apps already installed on phones keep calling an API in its old shape for months, so a change must not break them. Most changes can be additive, such as a new optional field or a new endpoint, and need no new version. When a change would break existing clients, you publish a new version beside the old one, announce when the old one will be switched off, and remove it only once its traffic has gone.',
  analogy: {
    text:
      'Indian Railways change timetables without stranding passengers. A new train is added under a new number and the old trains keep running, which is an additive change. When a route must change in a way that would strand regular travellers, the new route runs under a new number, and for weeks notices and tickets announce the date on which the old number stops. Passengers move across at their own pace, and the old train is withdrawn only after the date.',
    limit:
      'Passengers read notices; most API clients never read `Deprecation` or `Sunset` headers. You still need traffic metrics per version and direct messages to the teams that own the remaining clients.',
  },
  how: `#### Breaking and additive changes

A change is *breaking* when a client that worked yesterday fails or, worse, silently misbehaves today.

| Change | Breaking? | Why |
|---|---|---|
| Add an optional response field | no | clients that ignore unknown fields carry on (Jackson 3 does by default) |
| Add an endpoint, or an optional request field with a default | no | nobody depended on it |
| Remove or rename a field | yes | clients read \`name\` and get nothing |
| Change a field's type: \`price\` from \`30.00\` to \`{"amount": "30.00", "currency": "INR"}\` | yes | parsing fails; this is the recorded v1 to v2 change |
| Change meaning or units in place: rupees to paise | yes, silently | the app shows ₹3,000 for milk |
| Make a request field required, or tighten validation | yes | yesterday's valid requests now get \`400\` |
| Add an enum value | often | clients with an exhaustive \`switch\` fail |
| Change status codes, problem types or default sorting | yes | clients branch on them |

Prefer evolution to versions: add the new field beside the old one, migrate clients, and remove the old field later (*expand and contract*). Version only what cannot evolve.

#### What Framework 7 provides

Spring Framework 7 added first-class API versioning to Spring MVC. An \`ApiVersionStrategy\` does four jobs on every request:

1. **Resolve**: an \`ApiVersionResolver\` reads the raw version from a header, a query parameter, a path segment or a media type parameter; the first resolver that finds one wins.
2. **Parse**: \`SemanticApiVersionParser\` turns it into major, minor and patch numbers, skipping leading non-digits, so \`1\`, \`1.0\` and \`v1\` all mean 1.0.0 (recorded: \`API-Version: 1\` was served by the 1.0 method).
3. **Validate**: the version must be supported, that is configured or used in a mapping (\`detect-supported\` is true by default), or the request fails with \`InvalidApiVersionException\` and \`400\` (recorded: "Invalid API version: '3.0.0'."). A request without a version fails with \`MissingApiVersionException\`, "API version is required.", unless a default is configured, as recorded in the query-parameter run.
4. **Deprecate**: an \`ApiVersionDeprecationHandler\` can add headers to responses for old versions.

{{diagram:l4-6-resolution}}

Controllers declare versions on the mapping. \`@GetMapping(path = "/products/{sku}", version = "1.0")\` is a *fixed* version; \`version = "1.0+"\` is a *baseline* that serves 1.0 and every later version until a higher mapping for the same endpoint takes over, so unchanged endpoints such as the recorded \`/stores\` need no copy per version. Spring picks the highest mapping that matches. A \`version\` attribute without any configured resolver stops start-up with "API version specified, but no ApiVersionStrategy configured", also recorded.

#### Boot 4.2 properties

Boot 4.2 exposes the configuration under \`spring.mvc.apiversion\` (checked in \`WebMvcProperties\`):

| Property | Effect |
|---|---|
| \`use.header=API-Version\` | read the version from that request header |
| \`use.query-parameter=api-version\` | read it from \`?api-version=2\` |
| \`use.path-segment=1\` | read path segment 1, as in \`/api/v2/products\` |
| \`use.media-type-parameter[application/json]=v\` | read \`v\` from \`Accept: application/json;v=2\` |
| \`default=1.0\` | version for requests without one; makes the version optional |
| \`required\` | require a version; true by default when no default is set |
| \`supported=1.0,2.0\` and \`detect-supported\` | the supported list, and whether mapped versions are added to it |

Boot also passes any \`ApiVersionResolver\`, \`ApiVersionParser\` and \`ApiVersionDeprecationHandler\` beans to the configuration. To combine strategies in a chosen order, override \`WebMvcConfigurer.configureApiVersioning(ApiVersionConfigurer)\` instead.

#### Choosing where the version travels

| Strategy | Strengths | Costs |
|---|---|---|
| Path, \`/api/v2/products/RR-SKU-0042\` | visible in logs and links; easy to route and cache | the product's URI changes per version; every path must carry the segment |
| Header, \`API-Version: 2.0\` | stable URIs; clean links | invisible in a browser; caches need \`Vary: API-Version\`, which Spring did not add in the recorded run |
| Query parameter, \`?api-version=2\` | easy to try in a browser | mixes with filters; part of every cache key |
| Media type, \`Accept: application/json;v=2\` | fits content negotiation | awkward for clients and tooling |

The path strategy has a trap, recorded: \`PathApiVersionResolver\` reads segment 1 of every request, so \`GET /products/RR-SKU-0042\` became version 42 (the parser skipped "RR-SKU-" and read "0042") and failed with \`400\`. Keep every endpoint under \`/api/{version}\`, or configure \`usePathSegment(1, predicate)\` (Framework 7.0.6 and later) to say which paths are versioned. Rasoi Rush uses the header for its public catalogue API and tells CDN owners to vary on it.

#### Deprecation and sunset hints

\`StandardApiVersionDeprecationHandler\` implements RFC 9745 and RFC 8594. Declared as a bean with \`configureVersion("1.0")\`, a deprecation date, a link and a sunset date, it added three headers to every 1.0 response and none to 2.0, as recorded: \`Deprecation: @1799951400\`, a structured-field date in seconds since 1970 (15 January 2027, 00:00 IST); \`Link: <https://developer.rasoirush.in/catalogue/migrate-to-v2>; rel="deprecation"; type="text/html"\`; and \`Sunset: Wed, 30 Jun 2027 18:30:00 GMT\`, an HTTP date (1 July 2027 IST). After the sunset, remove the 1.0 mappings; old clients then get \`400\` with a problem detail, which should link to the migration guide.

On the client side, \`RestClient\` sends versions with an \`ApiVersionInserter\` (lesson 10.2), and MockMvc request builders accept \`.apiVersion("2.0")\` in tests.`,
  diagrams: [
    {
      id: 'l4-6-resolution',
      type: 'layers',
      title: 'How Spring MVC resolves an API version',
      desc:
        'A request GET /products/RR-SKU-0042 with the header API-Version: 2.0 passes through five steps. The header resolver reads the raw value 2.0. SemanticApiVersionParser turns it into version 2.0.0. Validation checks that 2.0.0 is supported, either configured or detected from mappings; an unknown version such as 3.0 ends here with 400 Invalid API version. The handler mapping picks the highest matching mapping, version 2.0 rather than 1.0, while a baseline mapping such as 1.0+ would also match. Finally the deprecation handler adds Deprecation, Link and Sunset headers, but only for version 1.0, and the controller method runs.',
      layers: [
        { label: 'GET /products/RR-SKU-0042', sub: 'API-Version: 2.0', kind: 'muted' },
        { label: 'Resolve', sub: 'HeaderApiVersionResolver reads "2.0"', kind: 'box' },
        { label: 'Parse', sub: 'SemanticApiVersionParser: 2.0.0', kind: 'box' },
        { label: 'Validate', sub: 'supported? else 400 Invalid API version', kind: 'danger' },
        { label: 'Map', sub: 'highest match: version = "2.0" over "1.0"; "1.0+" baselines', kind: 'accent' },
        { label: 'Deprecation handler', sub: 'Deprecation, Link, Sunset for 1.0 only', kind: 'box' },
        { label: 'productV2(...)', sub: 'the controller method', kind: 'accent' },
      ],
      caption: 'No version and no default: validation answers 400, "API version is required."',
    },
  ],
  example: {
    intro:
      'Two recorded runs against real servers. The first configures the header strategy with Boot properties, maps `/products/{sku}` for 1.0 and 2.0 and `/stores` with the baseline `1.0+`, and deprecates 1.0 with dates and a link. The second starts the same controllers four times: with a query parameter, a media type parameter, a path segment, and no strategy at all.',
    tabs: [
      { label: 'Header versions and deprecation', example: 'm04/l4-6/header-versions' },
      { label: 'Query, media type, path, none', example: 'm04/l4-6/strategies' },
    ],
    after:
      'In the first run, a request without a header got the default 1.0, and so did `API-Version: 1`, both with the three deprecation headers. Version 2.0 returned the new price object and no deprecation headers, version 3.0 failed validation, and `/stores` answered 2.0 through its `1.0+` mapping. In the second run, the query-parameter set-up had no default, so a request without a version got "API version is required." The media type set-up read `v=2` from `Accept`. The path set-up served `/api/v2/...` and `/api/v1/...`, then misread a SKU as version 42 on an unversioned path. With no strategy, the application did not start.',
  },
  tryIt: [
    {
      id: 'l4-6-t1',
      type: 'predict',
      prompt:
        'With the header strategy, `spring.mvc.apiversion.default=1.0`, mappings for 1.0 and 2.0, and a deprecation handler for 1.0, a client sends `API-Version: 1`. What does it get?',
      options: [
        { text: 'The 1.0 representation, with `Deprecation`, `Link` and `Sunset` headers', correct: true, why: 'Right. `SemanticApiVersionParser` reads `1` as 1.0.0, so the 1.0 method serves it and the deprecation handler adds its headers, as recorded.' },
        { text: '`400 Invalid API version: \'1\'`', correct: false, why: 'Missing minor and patch numbers default to 0, so `1` equals the supported 1.0.0.' },
        { text: 'The 2.0 representation, because it is the latest', correct: false, why: 'The latest version is used only when a request has no version and none is required; this request has one.' },
        { text: 'The 1.0 representation without deprecation headers, because the request did not say "1.0"', correct: false, why: 'The handler compares parsed versions, so 1 and 1.0 are the same version.' },
      ],
    },
    {
      id: 'l4-6-t2',
      type: 'fill',
      prompt: 'Configure Boot 4.2 so that the version comes from the `API-Version` header and requests without it are treated as 1.0.',
      code: `spring.mvc.apiversion.use.___=API-Version
spring.mvc.apiversion.___=1.0`,
      blanks: [['header'], ['default']],
      why: '`use.header` adds a `HeaderApiVersionResolver`; `default` gives versionless requests a version and therefore makes the header optional. These are the two lines of the recorded `application.properties`.',
    },
    {
      id: 'l4-6-t3',
      type: 'multi',
      prompt: 'v1 of the product API returns `{"sku", "name", "price": 30.00}`. Which of these changes need a new version (or a migration) because they break v1 clients? Select all that apply.',
      options: [
        { text: 'Return `price` as `{"amount": "30.00", "currency": "INR"}`', correct: true, why: 'A type change makes existing parsers fail; it is the recorded reason for 2.0.' },
        { text: 'Add an optional `packSize` field to the response', correct: false, why: 'Additive: clients that ignore unknown fields are unaffected.' },
        { text: 'Rename `name` to `title`', correct: true, why: 'Clients reading `name` get nothing. Expand and contract instead: send both, then retire `name`.' },
        { text: 'Return `price` in paise as `3000` with the same field name', correct: true, why: 'Breaking and silent: the type still parses, so the app shows a hundred times the price.' },
        { text: 'Add `GET /products/{sku}/nutrition`', correct: false, why: 'A new endpoint breaks nobody.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Bumping the version for every change, including additive ones.',
      fix: 'Version only breaking changes; add optional fields and endpoints to the current version. Every live version is code, tests and documentation to maintain.',
    },
    {
      mistake: 'Adding `version = "2.0"` to mappings without configuring how the version is read.',
      fix: 'Start-up fails with "API version specified, but no ApiVersionStrategy configured". Set one `spring.mvc.apiversion.use.*` property or implement `configureApiVersioning`.',
    },
    {
      mistake: 'Using the path strategy while some endpoints have no version segment.',
      fix: 'The resolver reads that segment from every path, as the recorded "version 42" shows. Put every endpoint under `/api/{version}`, or use `usePathSegment(index, predicate)`.',
    },
    {
      mistake: 'Changing units or meaning in place, for example rupees to paise in the same field.',
      fix: 'Add a new field (`pricePaise`) or a new version. A silent semantic change is the most dangerous kind, because nothing fails.',
    },
    {
      mistake: 'Versioning by header behind a CDN without `Vary: API-Version`.',
      fix: 'Add the header (Spring does not), or the cache serves v1 bodies to v2 clients. Alternatively version by path for cacheable endpoints.',
    },
    {
      mistake: 'Announcing a sunset date without knowing who still calls the old version.',
      fix: 'Record the version in logs or as a metric tag, watch traffic per client, and contact the owners before the date. Headers alone change no one\'s plans.',
    },
  ],
  production:
    'At Rasoi Rush the store tablets update within a day, but customer apps take months, because many people turn automatic updates off. So `catalogue-service` keeps the previous major version for at least six months after the next one ships, and both versions map from one domain model to two record DTOs, which keeps the cost of a version to a mapping class and its tests. The version is a field in the structured logs and a low-cardinality tag on request metrics, so the team can see which app builds still call 1.0 before the sunset date. A gateway can route by version, but keep the decision in one place: either the gateway or the service picks the handler. Publish one OpenAPI document per version (springdoc groups, lesson 4.7) and run the additive-change check in CI for changes within a version. For security, an old version is old code: it must receive the same fixes, which is a strong reason to retire versions on schedule. Finally, never let a version silently fall back to the latest one in production; a default version or a required header is explicit, a guess is not.',
  deeper:
    '`ApiVersionConfigurer` offers more than the properties. `setSupportedVersionPredicate` replaces the supported-version check entirely, `detectSupportedVersions(false)` limits validation to the configured list, and `setVersionParser` accepts your own `ApiVersionParser`, for example one that parses date-based versions such as `2027-01-15` into a `LocalDate`, which is `Comparable` and therefore works with baselines. When a request carries no version and none is required, the highest version wins the mapping, which is convenient in development and risky for public clients. Fixed and baseline mappings interact: given `1.2+` and `1.5`, a request for 1.6 matches both as baselines, Spring selects 1.5 as the higher one, and then rejects it because a fixed version must match exactly, so the client gets `400`. Functional endpoints use `RequestPredicates.version("1.1+")`. On the client side, `ApiVersionInserter.useHeader("API-Version")` on the `RestClient` builder plus `.apiVersion("2.0")` per request inserts the version, and the same inserter idea exists in MockMvc request builders. The Deprecation header of RFC 9745 is a structured-field date (`@` plus epoch seconds), unlike the HTTP-date of RFC 8594\'s Sunset header, which is why the two look so different in the recorded output.',
  interview: {
    answer:
      'First I avoid versions: adding optional fields or endpoints breaks nobody, so I version only breaking changes such as a field changing type. Spring Framework 7 has versioning built in. A version strategy resolves the version from a header, query parameter, path segment or media type parameter, parses it semantically, validates it against the supported versions, and can add deprecation headers. Controllers declare version equals 1.0 for a fixed version, or 1.0 plus as a baseline that also serves later versions. In Boot 4.2 I configure it with spring.mvc.apiversion properties, for example use.header=API-Version and default=1.0. For old versions, StandardApiVersionDeprecationHandler sends Deprecation, Sunset and Link headers, and I watch per-version traffic before removing anything.',
    followUps: [
      {
        q: 'Header or path versioning?',
        a: 'Header keeps URIs stable and links clean, but needs `Vary: API-Version` for caches and is invisible in a browser. Path is visible and easy to cache and route, but the resource URI changes with the version and every path must carry it. I use the header for a public JSON API behind a CDN that varies on it, and path when gateways route by version.',
      },
      {
        q: 'What happens when a client sends an unknown version?',
        a: 'Validation fails with `InvalidApiVersionException` and Spring answers 400, as a problem detail when problem details are enabled. A missing version gives `MissingApiVersionException`, also 400, unless a default version is configured.',
      },
    ],
  },
  recall: {
    line: 'Evolve additively, version only breaking changes; Framework 7: resolve (header, query, path, media type), parse (semantic, 1 = 1.0.0), validate (400 unknown or missing), map (fixed "1.0" or baseline "1.0+"), deprecate (Deprecation, Sunset, Link); Boot: spring.mvc.apiversion.use.*, default, required, supported.',
    cards: [
      { front: 'Which Boot 4.2 property reads the API version from a request header?', back: '`spring.mvc.apiversion.use.header=<header name>`, for example `API-Version`. Siblings: `use.query-parameter`, `use.path-segment`, `use.media-type-parameter[<type>]`.' },
      { front: 'What does `version = "1.0+"` on a mapping mean?', back: 'A baseline: the method serves 1.0 and every later version until a mapping with a higher version for the same endpoint takes over.' },
      { front: 'Which headers does `StandardApiVersionDeprecationHandler` send?', back: '`Deprecation` (RFC 9745, `@` plus epoch seconds), `Sunset` (RFC 8594, an HTTP date) and `Link` headers with `rel="deprecation"` or `rel="sunset"`, only for the versions you configure.' },
      { front: 'What fails if mappings declare `version` but no strategy is configured?', back: 'Start-up: "API version specified, but no ApiVersionStrategy configured".' },
    ],
  },
  quick: [
    {
      id: 'l4-6-q1',
      type: 'single',
      prompt: 'With `spring.mvc.apiversion.use.query-parameter=api-version` and no default, what does `GET /products/RR-SKU-0042` without the parameter return?',
      options: [
        { text: '`400` with "API version is required."', correct: true, why: 'Versioning makes a version required unless a default is set; recorded in the strategies run.' },
        { text: 'The highest version', correct: false, why: 'That happens only when the version is not required, for example with `required=false`.' },
        { text: 'The lowest version', correct: false, why: 'Spring never falls back to the lowest version by itself.' },
        { text: '`404`, because no mapping matches', correct: false, why: 'Validation fails before mapping selection, with `MissingApiVersionException`.' },
      ],
    },
    {
      id: 'l4-6-q2',
      type: 'multi',
      prompt: 'Which statements about Framework 7 API versioning are true? Select all that apply.',
      options: [
        { text: '`v2`, `2` and `2.0` parse to the same version.', correct: true, why: '`SemanticApiVersionParser` skips leading non-digits and defaults missing parts to 0.' },
        { text: 'Spring adds `Vary: API-Version` to responses automatically.', correct: false, why: 'It did not in the recorded run; add it yourself when caches sit in front.' },
        { text: 'An unsupported version gets `400`.', correct: true, why: '`InvalidApiVersionException` maps to 400.' },
        { text: 'Versions used in `@RequestMapping` count as supported by default.', correct: true, why: '`detect-supported` is true by default.' },
      ],
    },
    {
      id: 'l4-6-q3',
      type: 'short',
      prompt: 'Which response header, defined by RFC 8594, tells clients the date after which a version stops working?',
      accept: ['Sunset', '/^sunset:?$/i'],
      answer: '`Sunset`, for example `Sunset: Wed, 30 Jun 2027 18:30:00 GMT` in the recorded run.',
      why: '`Deprecation` says the version is deprecated (since when); `Sunset` says when it will be switched off.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: API versioning', url: 'https://docs.spring.io/spring-framework/reference/web/webmvc-versioning.html' },
    { title: 'Spring Boot reference: Servlet web applications (API versioning)', url: 'https://docs.spring.io/spring-boot/reference/web/servlet.html' },
    { title: 'RFC 9745: The Deprecation HTTP Response Header Field', url: 'https://www.rfc-editor.org/rfc/rfc9745.html' },
  ],
};
