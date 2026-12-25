// Lesson 8.1 · Threats to APIs
export default {
  id: 'l8-1',
  num: '8.1',
  title: 'Threats to APIs',
  minutes: 60,
  label: 'Core',
  prereqs: ['l4-2', 'l4-4'],
  simple:
    'Authentication proves who is calling; authorisation decides what that caller may see or change. Most API leaks are not stolen passwords but signed-in users asking for data that is not theirs, for example by changing an order number in a URL. A threat model is a short written list of what you protect, who could attack it, and how each path is closed and tested.',
  analogy: {
    text:
      'At the pickup counter of the Baner dark store, a rider shows a Rasoi Rush badge and asks for packet 000123. Checking the badge is authentication. A careful packer also checks that packet 000123 is assigned to this rider before handing it over, which is authorisation at the level of the object. The launch-week API behaved like a packer who looked at the badge and then handed over any packet whose number the rider read out, label, phone number and all.',
    limit:
      'The analogy breaks at scale: a packer would notice one rider collecting hundreds of packets, while an API happily serves a script that walks through every order number in seconds unless you limit and watch it.',
  },
  how: `#### Authentication, authorisation and the leaked order list

*Authentication* turns credentials (a password, a signed token, a client certificate) into a *principal*: the verified identity behind the request. *Authorisation* takes that principal and answers a narrower question for every request: may this caller perform this action on this object? HTTP reports the two failures differently. \`401 Unauthorized\` means "I do not know who you are" and carries a \`WWW-Authenticate\` challenge; \`403 Forbidden\` means "I know who you are, and the answer is no". A \`404 Not Found\` is often the better answer for somebody else's object, because it does not confirm that the object exists.

Three weeks after launch, a Rasoi Rush customer in Bengaluru reported that changing the number in the order-tracking URL showed him another customer's order: name, phone number and delivery address in Baner. Every endpoint of \`order-service\` required a login, so the team had assumed it was safe. It was authenticated, but nothing checked that the order belonged to the caller. The worked example replays that release.

#### Sessions versus tokens

Once a caller has authenticated, later requests must prove it again without resending the password. Two families of credentials do that, and the choice decides which attacks you must defend against later in this module.

| | Server session and cookie | Bearer token (usually a JWT) |
|---|---|---|
| State | the server stores the session (memory, Redis); the cookie holds only its ID | the token carries signed claims; the server stores nothing |
| Who attaches it | the browser, automatically, on every matching request | client code, in the \`Authorization: Bearer\` header |
| Revocation | delete the session, effective at once | wait for expiry, or introspect or deny-list it |
| Cross-site request forgery | exposed, because cookies ride along (lesson 8.6) | not exposed, because no browser attaches the header for an attacker |
| Script injection (XSS) | an \`HttpOnly\` cookie cannot be read by scripts | a token kept in JavaScript can be stolen |
| Good fit | browser apps, through a backend for frontend | service-to-service calls, mobile apps, public APIs |

Neither is "more secure". A token is a bearer instrument, like cash: whoever holds it can spend it until it expires. Rasoi Rush uses both: the web shop keeps a session cookie in a backend for frontend (lesson 8.6), and the services accept short-lived JWTs (lesson 8.5).

#### The OWASP API Top 10 items a developer owns

The OWASP API Security Top 10 (2023 edition, still the current one in December 2026) lists the ten most common API failures. Four of them are decided almost entirely in your own code, so you cannot hand them to a gateway or a firewall.

| Risk | What it looked like at Rasoi Rush | The fix | Lesson |
|---|---|---|---|
| API1 Broken object level authorisation (BOLA) | \`GET /orders/{orderNumber}\` returned any order to any signed-in user | load objects through the caller's identity; test with two users | 8.3 |
| API3 Broken object property level authorisation (BOPLA) | the response exposed \`paymentRef\` and \`riderPhone\`; a \`PATCH\` could set \`status\` and \`totalPaise\` | response and request DTOs that list allowed fields | 8.1, 4.2 |
| API4 Unrestricted resource consumption | \`size=100000\` returned 2,502 orders and 696 KB in one call | cap page sizes, timeouts, rate limits, cost limits on SMS | 8.1, 8.7 |
| API7 Server-side request forgery (SSRF) | the image import fetched any URL a merchant typed, including internal ones | filter destination addresses at connection time | 8.7 |

The neighbours matter too. *Broken function level authorisation* (API5) is a customer calling a staff-only function such as a refund, which URL rules catch (lesson 8.3). *Broken authentication* (API2) covers weak token validation (lesson 8.5). *Security misconfiguration* (API8) includes an open Actuator (lesson 8.7), and *improper inventory management* (API9) is the forgotten \`v1\` endpoint that still answers.

{{diagram:l8-1-dfd}}

#### A threat model in 30 minutes

A threat model answers four questions from the OWASP cheat sheet: what are we working on, what can go wrong, what are we going to do about it, and did we do a good enough job? For a single service, 30 minutes with the people who wrote it is enough.

1. Draw the data flow: callers, services, stores, third parties such as PaySetu, and the trust boundaries between them, as in the diagram above.
2. List the assets and their owners: order history (personal data), addresses, payment references, refund rights, the PaySetu signing secret.
3. For every entry point, ask: who can call it, which identifiers does the caller control, which fields can the caller set, what could the server be made to fetch, and how much work can one request cause?
4. Walk the STRIDE prompts (spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege) over each flow that crosses a boundary.
5. Write each threat as one row: threat, mitigation, and the test that proves it. A threat with no test is a hope.

Keep the table next to the code and update it in the same pull request as the feature. The BOLA row for Rasoi Rush reads: "a customer reads another customer's order by changing the number; mitigation: owner-scoped lookup returning 404; test: Rohan's token gets 404 for Ananya's order".`,
  diagrams: [
    {
      id: 'l8-1-dfd',
      type: 'flow',
      title: 'Threat-model data flow for order history and image import',
      desc:
        'The Rasoi Rush web app and mobile app call the gateway over the internet, which is the first trust boundary. The gateway forwards to order-service and catalogue-service inside the Rasoi Rush network. order-service reads the orders database, which holds names, phones, addresses and payment references, and calls the PaySetu UPI sandbox outside the network. catalogue-service fetches product images from merchant-supplied URLs outside the network. Each arrow that crosses the network boundary is an entry point to question: who can call it, which IDs they control, what the server can be made to fetch, and how much work one request can cause.',
      cols: 3,
      rows: 4,
      cellW: 200,
      nodes: [
        { id: 'app', label: 'Web and mobile app', sub: 'Ananya, Rohan', kind: 'actor', at: [0, 0] },
        { id: 'gw', label: 'gateway', sub: 'TLS, rate limits', kind: 'gateway', at: [0, 1] },
        { id: 'order', label: 'order-service', sub: 'owner checks', kind: 'service', at: [0, 2] },
        { id: 'db', label: 'orders DB', sub: 'names, phones, addresses', kind: 'store', at: [0, 3] },
        { id: 'cat', label: 'catalogue-service', sub: 'image import', kind: 'service', at: [1, 2] },
        { id: 'merchant', label: 'Merchant URL', sub: 'fetched by the server', kind: 'external', at: [2, 2] },
        { id: 'paysetu', label: 'PaySetu', sub: 'UPI sandbox', kind: 'external', at: [2, 3] },
      ],
      edges: [
        { from: 'app', to: 'gw', label: 'HTTPS + bearer token', style: 'call' },
        { from: 'gw', to: 'order', label: '/orders/{id}', style: 'call' },
        { from: 'order', to: 'db', label: 'SQL', style: 'call' },
        { from: 'gw', to: 'cat', label: 'image URL', style: 'call', dx: 34 },
        { from: 'cat', to: 'merchant', style: 'call' },
        { from: 'order', to: 'paysetu', label: 'UPI payments', style: 'call' },
      ],
      groups: [{ label: 'Rasoi Rush', from: [0, 1], to: [1, 3] }],
    },
  ],
  example: {
    intro:
      'The same five requests, sent as Rohan (a signed-in customer from HSR Layout), against two builds of `order-service`: the launch-week controller and the patched one. Authentication is identical in both, so every difference you see comes from authorisation and from what the controller binds and returns. The tests use MockMvc with `spring-security-test` and print each request and a summary of the response.',
    tabs: [{ label: 'Launch week, then patched', example: 'm08/l8-1/order-leak' }],
    after:
      'In the launch-week run Rohan, a signed-in customer, lists Ananya\'s orders by putting her name in a query parameter, reads her phone number and address, sees internal fields (`paymentRef`, `riderPhone`) on his own order, marks his own order `REFUNDED` with a total of 0, and pulls 2,502 orders (696 KB) in one call. That is BOLA twice, BOPLA twice and unrestricted resource consumption. The patched controller fixes all five without touching the security configuration: the list ignores `customer` and uses the principal, a foreign order is a `404`, the response is an `OrderView` record with five fields, the `PATCH` body is a record with only `deliveryNote` so `status` and `totalPaise` are never bound, and `@Max(50)` turns the huge page into a `400`.',
  },
  tryIt: [
    {
      id: 'l8-1-t1',
      type: 'predict',
      prompt:
        'Against the patched release, Rohan sends `GET /orders/RR-HYD-2026-000002`, an order that belongs to Meera. What does he get, and why is that the better answer?',
      options: [
        { text: '`403 Forbidden`, because Rohan is not the owner', correct: false, why: 'A 403 is honest but confirms that the order exists, which lets a script map valid order numbers. The patched controller filters by owner, so it never reaches a "forbidden" decision.' },
        { text: '`404 Not Found`, because the lookup is scoped to the caller and a foreign order looks the same as a missing one', correct: true, why: 'Right. `store.find(...).filter(o -> o.getCustomer().equals(me.getName()))` returns empty, and `ResponseEntity.of` turns empty into 404, exactly as for `RR-PNQ-2027-000123` in the recorded run.' },
        { text: '`401 Unauthorized`, because his token is for a different city', correct: false, why: '401 means the caller is not authenticated. Rohan is authenticated; the question is about which objects he may read.' },
        { text: '`200 OK` with Meera\'s order, because Rohan is a customer too', correct: false, why: 'That was the launch-week behaviour: role checks alone cannot express "only your own orders".' },
      ],
    },
    {
      id: 'l8-1-t2',
      type: 'fixbug',
      prompt:
        'This endpoint lists a customer\'s recent orders for the mobile app. A penetration tester downloaded every customer\'s orders with it. Click the line that causes the leak.',
      code: `@GetMapping("/orders")
List<OrderView> recent(@RequestHeader("X-Customer-Id") String customerId,
                       @RequestParam(defaultValue = "20") @Max(50) int size,
                       Principal me) {
    return orders.findRecent(customerId, size)
                 .stream().map(OrderView::of).toList();
}`,
      bugLines: [5],
      fix: 'Load the orders for `me.getName()` (the authenticated principal) and drop the header: `orders.findRecent(me.getName(), size)`. Identity must come from the verified credential, never from a value the client chose.',
      why: 'The header is set by the app, so a tester can set it to any customer ID. Line 2 declares the header, but the leak happens on line 5, where the query trusts it instead of the principal it was handed on line 4.',
    },
    {
      id: 'l8-1-t3',
      type: 'design',
      prompt:
        'Meera\'s family shares one Rasoi Rush account plan, and her husband should see the household\'s orders too. Where do you enforce "who may read order X"?',
      options: [
        { text: 'In `order-service`, when loading the order: a query or an authorisation check that joins the caller to the order\'s household', correct: true, why: 'Only the service that owns the data knows who owns each order. The rule lives next to the data, and a two-user test (one inside the household, one outside) proves it.' },
        { text: 'In the mobile app, by hiding orders that belong to other households', correct: false, why: 'The app is under the attacker\'s control; anyone can call the API directly with curl.' },
        { text: 'At the gateway, with a rule that matches `/orders/**`', correct: false, why: 'A gateway sees paths and tokens, not who owns `RR-HYD-2026-000002`. It can require authentication and rate-limit, but it cannot decide object ownership.' },
        { text: 'Switch order numbers to random UUIDs so nobody can guess them', correct: false, why: 'Unguessable IDs slow enumeration but leak through links, logs and screenshots. They are defence in depth, never the access check.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Believing that "every endpoint requires a login" makes an API safe.',
      fix: 'Authentication only identifies the caller. Every endpoint that takes an object identifier needs an object-level check, plus a test that a second user cannot reach the first user\'s object.',
    },
    {
      mistake: 'Taking the caller\'s identity from a request parameter, a path segment or a header such as `X-Customer-Id`.',
      fix: 'Use the authenticated principal (`Principal`, `Authentication.getName()`, or the token\'s `sub` claim). Treat any identity the client sends as untrusted input.',
    },
    {
      mistake: 'Returning JPA entities or other internal objects as response bodies, and binding request bodies onto them.',
      fix: 'Use response records that list the fields the caller may see and request records that list the fields the caller may change. Mass assignment of `status` or `totalPaise` cannot happen when the field does not exist on the request type.',
    },
    {
      mistake: 'Using unguessable IDs (UUIDs) instead of an ownership check.',
      fix: 'Random IDs are fine as defence in depth, but they leak through URLs, logs and shared screenshots. Keep the check.',
    },
    {
      mistake: 'Leaving list endpoints, filters and expensive actions (sending an SMS code, exporting a report) without limits.',
      fix: 'Cap page sizes with validation (`@Max(50)`), set server and client timeouts, and rate-limit per user and per IP address, with tighter limits where each call costs money (lesson 8.7).',
    },
  ],
  production:
    'When a BOLA reaches production, the first questions are about evidence: which objects were read, by whom, and since when. That is only answerable if access logs carry the principal and the object identifier (never the token), so log `user=rohan order=RR-PNQ-2027-000123 status=200` in structured form and keep the logs long enough. Then come the obligations. A leak of names, phone numbers and addresses is a personal-data breach, which can require notifying the data protection regulator and the affected customers in India and in the EU; bring in the privacy officer early instead of deciding alone. To prevent repeats, teams put the threat model in the repository, add a security section to the pull-request template ("which identifiers does this endpoint accept, and where is the ownership check?"), and keep an authorisation test matrix in CI: every endpoint, every role, the owner and a non-owner. Gateways help with rate limits, request-size limits and TLS, but they cannot fix BOLA or BOPLA. Periodic penetration tests and bug-bounty reports are the safety net, not the plan. Finally, keep an inventory of deployed API versions: the forgotten v1 endpoint without the new checks is a classic way to lose the same data twice.',
  deeper:
    'BOLA is the API-era name for IDOR (insecure direct object reference). OWASP separates it from broken function level authorisation: BOLA is the right function on the wrong object, BFLA is the wrong function altogether, such as a customer calling `POST /orders/{id}/refund`. Ownership checks get harder when data is shared: households, corporate accounts with buyers and approvers, store managers who see one dark store. Role-based access control cannot express "Meera\'s husband may read this household\'s orders", so teams move to attribute-based rules (compare attributes of the user and the object) or relationship-based authorisation, where a dedicated service stores tuples such as `household:42#member@user:meera` and answers "can this user read that object?" in a few milliseconds; Google\'s Zanzibar paper and open-source systems such as OpenFGA follow this model. Whatever the engine, the enforcement point stays in the service that loads the object, and the tests stay the same: one user inside the relationship, one outside.',
  interview: {
    answer:
      'Authentication tells me who is calling, authorisation tells me what they may do, and BOLA is the gap between them: a signed-in user changes an ID in the request and gets someone else\'s object. In our order service, every endpoint required a token, yet changing the order number in the URL returned another customer\'s address. I prevent it in the service that owns the data: I load the object through the caller\'s identity, so a foreign order looks exactly like a missing one and returns 404. I never take identity from a parameter or header. I also return DTOs with only the allowed fields, cap page sizes, and prove each rule with a test where a second user tries the first user\'s ID.',
    followUps: [
      {
        q: 'Why return 404 instead of 403 for another customer\'s order?',
        a: 'A 403 confirms the object exists, which lets a script map valid order numbers. A 404 makes foreign and missing orders indistinguishable. Staff tools can still show a 403 where confirming existence is harmless.',
      },
      {
        q: 'Would switching to UUIDs for order IDs have prevented the leak?',
        a: 'It would slow enumeration, not stop it. IDs leak through URLs, logs, emails and screenshots, and one leaked link is enough. UUIDs are defence in depth; the ownership check is the control.',
      },
    ],
  },
  recall: {
    line: 'Authenticated is not authorised: check ownership where the data is loaded (404 for foreign objects), bind only allowed fields, cap every list, and record each threat with its test.',
    cards: [
      { front: 'What is BOLA (OWASP API1:2023)?', back: 'Broken object level authorisation: an authenticated caller reaches another user\'s object by changing its identifier in the path, query or body, because the API checks the login but not the ownership.' },
      { front: 'What does BOPLA (API3:2023) combine?', back: 'Excessive data exposure (returning fields the caller should not see) and mass assignment (accepting fields the caller should not set), both failures of authorisation at the level of object properties.' },
      { front: 'Which status code should a customer get for another customer\'s order, and why?', back: '404, because the lookup is scoped to the caller. A 403 would confirm that the order exists and help an attacker enumerate valid IDs.' },
      { front: 'What are the four threat-modelling questions?', back: 'What are we working on? What can go wrong? What are we going to do about it? Did we do a good enough job?' },
    ],
  },
  quick: [
    {
      id: 'l8-1-q1',
      type: 'single',
      prompt: 'A request carries a valid token, but the token\'s user may not perform the action on any object. Which status fits?',
      options: [
        { text: '`403 Forbidden`', correct: true, why: 'The caller is known and refused. This is a function-level refusal, for example a customer calling a staff refund endpoint.' },
        { text: '`401 Unauthorized`', correct: false, why: '401 means the request is not authenticated and carries a `WWW-Authenticate` challenge to try again with credentials.' },
        { text: '`400 Bad Request`', correct: false, why: '400 is for malformed or invalid input, not for permission decisions.' },
      ],
    },
    {
      id: 'l8-1-q2',
      type: 'multi',
      prompt: 'Which failures from the launch-week run are BOPLA (object property level)? Select all that apply.',
      options: [
        { text: 'The response for Rohan\'s own order included `paymentRef` and `riderPhone`', correct: true, why: 'Excessive data exposure: the object was his, but some properties were not for him.' },
        { text: 'The `PATCH` set `status` to `REFUNDED` and `totalPaise` to 0', correct: true, why: 'Mass assignment: the request bound properties a customer must never set.' },
        { text: 'Rohan read Ananya\'s order by its number', correct: false, why: 'That is BOLA: the whole object belonged to someone else.' },
        { text: '`size=100000` returned 2,502 orders', correct: false, why: 'That is unrestricted resource consumption (API4).' },
      ],
    },
    {
      id: 'l8-1-q3',
      type: 'short',
      prompt: 'Which OWASP API Security Top 10 (2023) risk covers a server fetching a URL chosen by the caller, for example an internal address? Give its abbreviation.',
      accept: ['SSRF', 'server-side request forgery', 'server side request forgery', '/^(api7(:2023)?\\s*)?ssrf$/i'],
      answer: 'SSRF, server-side request forgery (API7:2023).',
      why: 'The image-import endpoint in catalogue-service is the Rasoi Rush example; lesson 8.7 closes it with an `InetAddressFilter`.',
    },
  ],
  refs: [
    { title: 'OWASP API Security Top 10, 2023 edition', url: 'https://api-security.owasp.org/editions/2023/en/0x11-t10' },
    { title: 'OWASP API1:2023 Broken Object Level Authorization', url: 'https://api-security.owasp.org/editions/2023/en/0xa1-broken-object-level-authorization' },
    { title: 'OWASP Threat Modeling Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html' },
  ],
};
