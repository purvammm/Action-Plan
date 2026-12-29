// Lab pages for module 8 and the module 8 checkpoint practical (cp-m08). The lab folders'
// README.md files carry the same content.
export default {
  labs: [
    {
      id: 'lab-m08-security',
      title: 'Securing two services with Keycloak',
      after: 'l8-7',
      minutes: 60,
      dir: 'labs/m08-security',
      project: 'P2',
      goal: `Three weeks after launch, Rohan changed the number in the order-tracking URL and saw Ananya's order: her address in Baner and what she bought. Every endpoint of \`order-service\` asked for a token, so the team had believed it was safe ([lesson 8.1](#/learn/m08/l8-1)). In this lab you secure two Spring Boot 4.2.1 services as OAuth 2 resource servers for the Keycloak realm \`rasoi-rush\`: \`order-service\`, where customers may see only their own orders, and \`catalogue-service\`, where anyone may browse but only the back office may change a price.

The starter is the first draft a colleague wrote: Spring Security 7.2.1 checks each token's signature against the realm's JWK Set, and nothing else. You add the checks that draft is missing, in the order the lessons taught them: issuer and audience validation, one rule per endpoint with the \`orders:read\`, \`orders:write\` and \`catalogue:write\` scopes, an ownership check against the token's \`sub\` claim, CORS for the web shop's origin, and a locked-down Actuator.

25 security tests prove each rule, and the starter already has all of them. Most decode real signed JWTs: a small test helper, \`TestIssuer\`, generates an RSA key, serves its JWK Set on a local port and signs tokens shaped like Keycloak's, so the tests need no running Keycloak. Then \`verify.sh\` runs both services against a real Keycloak 26.8.4 and repeats the important checks with real tokens for Ananya, Rohan and the catalogue back office.`,
      setup: `You need JDK 25 (\`java -version\` prints 25), Docker, curl and a clone of the course repository. On Windows 11, work in the WSL 2 Ubuntu terminal with the repository in the Linux file system (for example under \`~/rasoi-rush\`, not \`/mnt/c\`), and switch on Docker Desktop's WSL integration for Ubuntu. On macOS and Linux, use a normal terminal. The commands are the same on all three.

\`\`\`terminal
$ cd labs/m08-security
$ java -version
$ docker compose version
\`\`\`

| Path | What it is |
|---|---|
| \`starter/\` | your project: one Maven build with the modules \`test-issuer\`, \`order-service\` and \`catalogue-service\`, and one \`./mvnw\`; the gaps are marked \`// STEP 2\` to \`// STEP 6\` |
| \`solution/\` | the reference solution, for after you have tried |
| \`compose.yaml\` | PostgreSQL 19 with an \`orders\` database (profile \`db\`) and Keycloak 26.8.4 on port 8180 (profile \`auth\`) |
| \`../infra/keycloak/rasoi-rush-realm.json\` | the realm Keycloak imports at start-up; \`compose.yaml\` mounts that folder, so work in a clone of the repository rather than in the zip alone |
| \`token.sh\` | prints a real access token for \`ananya\`, \`rohan\`, \`meera\` or \`catalogue-admin\` |
| \`verify.sh\`, \`verify.ps1\` | the checks; \`./verify.sh\` checks \`starter/\` |
| \`.env.example\` | local ports and passwords; copy it to \`.env\` to change them |

The realm holds four clients and three users. The passwords are for this local realm only:

| Client or user | What it is | What its tokens carry |
|---|---|---|
| \`rasoi-web\` | the web shop: a public client, authorisation code with PKCE (S256), redirect \`http://localhost:5173/callback\` | \`aud\`: \`order-service\`, \`catalogue-service\`; \`scope\`: \`openid profile orders:read orders:write\`; \`realm_access.roles\`: \`customer\` |
| \`catalogue-admin\` | the catalogue back office: a confidential client with client credentials (secret \`catalogue-admin-local-only\`) | \`aud\`: \`catalogue-service\`; \`scope\`: \`catalogue:write\` |
| \`order-service\`, \`catalogue-service\` | the two resource servers; they only name the audiences | |
| \`ananya\`, \`rohan\`, \`meera\` | customers with fixed user IDs, so \`sub\` matches the owners in the demo orders; passwords \`ananya-local-only\` and so on | |

Inside \`starter/\`, \`order-service\` keeps its orders in PostgreSQL (\`JdbcClient\`, Flyway, four demo orders in \`db/demo\`), and \`catalogue-service\` keeps the canonical catalogue in memory. The code you change is in each service's \`SecurityConfig\` and \`application.properties\`, and in \`OrderRepository\` and \`OrderController\`. The tests are \`TokenValidationTest\`, \`OrderScopeTest\`, \`OwnershipTest\`, \`OrderCorsTest\` and \`ActuatorLockdownTest\` in \`order-service\`, and \`CatalogueTokenValidationTest\`, \`CatalogueScopeTest\` and \`CatalogueCorsTest\` in \`catalogue-service\`.

The tests need PostgreSQL but no Keycloak. \`./mvnw verify\` starts \`postgres:19\` with Testcontainers, so Docker must be running; the first run also downloads Maven 3.10.3, the dependencies and the image. \`./verify.sh\` instead starts \`compose.yaml\` and sets \`RR_EXTERNAL_SERVICES=true\`, which makes the tests' \`ContainersConfig\` back off. The same switch saves a container start on every test run you make yourself:

\`\`\`terminal
$ docker compose --profile db up -d --wait
$ export RR_EXTERNAL_SERVICES=true SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/orders
\`\`\``,
      steps: [
        {
          title: 'Run the starter: 11 tests pass, 14 fail, and Rohan reads Ananya\'s order',
          body: `Run the checks against the untouched starter. The first run takes a few minutes while Maven and the images download, and Keycloak needs 30 to 90 seconds to start.

\`\`\`terminal
$ ./verify.sh
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 49943; Keycloak: http://localhost:33061
[FAIL] ./mvnw verify: 25 tests, 14 failed, 0 skipped (16 s); first problems:
        ActuatorLockdownTest.aCustomerCannotReadTheEnvironment:42 [HTTP status code] expected: 403 but was: 200
        ActuatorLockdownTest.healthIsOpenButShowsNoDetails:31 [HTTP status code] expected: 200 but was: 401
        OrderCorsTest.aPreflightFromAnotherOriginIsRefused:36 [HTTP status code] expected: 403 but was: 401
[FAIL] tokens: no token, expired, wrong audience, wrong issuer, unpublished key, edited payload and unsigned tokens get 401: 3 of 9 tests fail (step 2): aCatalogueWriteTokenForAnotherAudienceIs401, aTokenFromAnotherIssuerIs401, aTokenForAnotherAudienceIs401
[FAIL] scopes: orders:read, orders:write and catalogue:write enforced with 403; the catalogue stays public: 4 of 6 tests fail (step 3): aCustomersTokenCannotChangeAPrice, anyoneCanReadAProductWithoutAToken, changingADeliveryNoteWithoutTheOrdersWriteScopeIs403, readingOrdersWithoutTheOrdersReadScopeIs403
[FAIL] ownership: Rohan gets 404 for Ananya's order and cannot change its delivery note; lists show only the caller's orders: 2 of 4 tests fail (step 4): rohanGets404ForAnanyasOrder, rohanCannotChangeTheDeliveryNoteOfAnanyasOrder
[FAIL] CORS: preflight from http://localhost:5173 allowed, from https://evil.example refused; catalogue readable cross-origin: 3 of 3 tests fail (step 5): theWebShopMayReadTheCatalogueCrossOrigin, aPreflightFromTheWebShopIsAllowed, aPreflightFromAnotherOriginIsRefused
[FAIL] Actuator: health open without details, env 403 for customers, values masked for operators: 2 of 3 tests fail (step 6): healthIsOpenButShowsNoDetails, aCustomerCannotReadTheEnvironment
[PASS] 25 security tests in all (15 or more required)
[FAIL] Actuator exposure is '*' in application.properties: list the endpoints instead (step 6)
[PASS] Keycloak at http://localhost:33061: tokens for ananya and rohan (authorisation code with PKCE) and catalogue-admin (client credentials)
[FAIL] live ownership: ananya 200 and rohan 200 on RR-PNQ-2027-000123 (want 200, 404); rohan's list 200 with 1 order(s) (want 1); his PATCH of her note 200 (want 404)
[FAIL] live scopes and audience: price change 200 for ananya (want 403), 200 for catalogue-admin (want 200); catalogue-admin's token on order-service 200 (want 401, aud)
FAIL
\`\`\`

This run was recorded in the course build sandbox, where PostgreSQL and Keycloak come from local binaries on random ports; on your laptop the first line says that Docker Compose started them. The last two lines are the Rohan incident with real Keycloak tokens: his token read Ananya's order and changed its delivery note.

Eleven tests already pass, and they show what Spring Security gives you for free. Each test prints one line per request; here is the starter's view of two test classes:

\`\`\`terminal
$ cd starter
$ ./mvnw -q test -Dtest='OwnershipTest,TokenValidationTest' -Dsurefire.failIfNoSpecifiedTests=false | grep '>>'
>> ananya GET /orders/RR-PNQ-2027-000123          200 {"orderNumber":"RR-PNQ-2027-000123","storeCode":"PNQ-BANER","sta...
>> ananya GET /orders/mine                        200 [{"orderNumber":"RR-PNQ-2027-000124","storeCode":"PNQ-BANER","st...
>> rohan GET /orders/RR-PNQ-2027-000123           200 {"orderNumber":"RR-PNQ-2027-000123","storeCode":"PNQ-BANER","sta...
>> rohan PATCH RR-PNQ-2027-000123/delivery-note   200 {"orderNumber":"RR-PNQ-2027-000123","storeCode":"PNQ-BANER","sta...
>> rohan's token, sub edited to ananya's          401 invalid_token: Signed JWT rejected: Invalid signature
>> signed with a key the JWK Set lacks            401 invalid_token: Signed JWT rejected: Another algorithm expected, or no matching key(s) found
>> expired 2 minutes ago                          401 invalid_token: Jwt expired at 2026-12-29T07:43:16Z
>> no token                                       401 Bearer challenge without an error: no token was sent
>> iss https://login.example.com/...              200 [{"orderNumber":"RR-PNQ-2027-000124","storeCode":"PNQ-BANER","st...
>> alg none (no signature)                        401 invalid_token: Unsupported algorithm of none
>> aud payment-service                            200 [{"orderNumber":"RR-PNQ-2027-000124","storeCode":"PNQ-BANER","st...
\`\`\`

The defaults reject a missing token, a broken or foreign signature, an unsigned token and an expired one (\`JwtTimestampValidator\`, with 60 seconds of clock skew). They accept a token from any issuer and for any audience, as long as its key is in the JWK Set, and they never ask who owns order \`RR-PNQ-2027-000123\`.

Now open \`starter/test-issuer/src/main/java/in/rasoirush/testing/TestIssuer.java\`. It plays Keycloak: it generates an RSA key pair in memory (no private key is ever committed), serves the public key as a JWK Set on a free loopback port at Keycloak's path \`/realms/rasoi-rush/protocol/openid-connect/certs\`, and signs tokens with the same claims Keycloak puts in a \`rasoi-web\` token. Each service's \`LocalKeycloak\` test configuration points only \`jwk-set-uri\` at it, through a \`DynamicPropertyRegistrar\` bean, so every other setting the tests exercise comes from your \`application.properties\`.`,
        },
        {
          title: 'Check who issued the token and for whom',
          body: `In \`starter/order-service/src/main/resources/application.properties\`, find \`# STEP 2\` and add three properties; do the same in \`catalogue-service\`, with \`audiences=catalogue-service\`:

\`\`\`properties title="order-service: application.properties"
spring.security.oauth2.resourceserver.jwt.issuer-uri=\${rasoi.keycloak.url}/realms/rasoi-rush
spring.security.oauth2.resourceserver.jwt.audiences=order-service
spring.security.oauth2.resourceserver.jwt.jws-algorithms=RS256
\`\`\`

With \`jwk-set-uri\` alone, Boot builds a \`NimbusJwtDecoder\` that checks the signature and the timestamps. \`issuer-uri\` adds a \`JwtIssuerValidator\`, and because \`jwk-set-uri\` is also set, Boot skips the discovery call and still validates \`iss\` ([lesson 8.5](#/learn/m08/l8-5)). \`audiences\` adds the check that teams forget: without it, a token minted for \`payment-service\` opens \`order-service\` too. \`jws-algorithms\` is \`RS256\` by default; writing it down keeps a later change from widening it.

\`\`\`terminal
$ ./mvnw -q test -Dtest='*TokenValidationTest' -Dsurefire.failIfNoSpecifiedTests=false | grep '>>'
>> rohan's token, sub edited to ananya's          401 invalid_token: Signed JWT rejected: Invalid signature
>> signed with a key the JWK Set lacks            401 invalid_token: Signed JWT rejected: Another algorithm expected, or no matching key(s) found
>> expired 2 minutes ago                          401 invalid_token: Jwt expired at 2026-12-29T07:42:11Z
>> no token                                       401 Bearer challenge without an error: no token was sent
>> iss https://login.example.com/...              401 invalid_token: The iss claim is not valid
>> alg none (no signature)                        401 invalid_token: Unsupported algorithm of none
>> aud payment-service                            401 invalid_token: The aud claim is not valid
>> PUT price, catalogue-admin, expired 2 min ago  401 invalid_token: Jwt expired at 2026-12-29T07:42:15Z
>> PUT price, catalogue-admin, aud order-service  401 invalid_token: The aud claim is not valid
\`\`\`

All nine are refused, each with its reason in the \`WWW-Authenticate\` header (RFC 6750). Keycloak's audiences come from audience mappers on the clients in the realm file: \`rasoi-web\` adds \`order-service\` and \`catalogue-service\`, \`catalogue-admin\` adds only \`catalogue-service\`.`,
        },
        {
          title: 'One rule per endpoint, and Keycloak\'s roles',
          body: `In each \`SecurityConfig\`, find \`// STEP 3\` and replace \`anyRequest().authenticated()\` with explicit rules, the most specific first ([lesson 8.3](#/learn/m08/l8-3)):

\`\`\`java title="order-service: SecurityConfig.java"
http.authorizeHttpRequests(auth -> auth
        .requestMatchers("/error").permitAll()   // the error dispatch after a 400 or 404
        .requestMatchers(HttpMethod.GET, "/orders/mine", "/orders/{orderNumber}").hasAuthority("SCOPE_orders:read")
        .requestMatchers(HttpMethod.PATCH, "/orders/{orderNumber}/delivery-note").hasAuthority("SCOPE_orders:write")
        .anyRequest().denyAll())
    .oauth2ResourceServer(oauth2 -> oauth2.jwt(jwt -> jwt.jwtAuthenticationConverter(keycloakConverter())))
\`\`\`

In \`catalogue-service\`, \`GET /products\` and \`/products/{sku}\` are \`permitAll()\`, \`PUT /products/{sku}/price\` needs \`SCOPE_catalogue:write\`, and anything else is \`denyAll()\`. Ending with \`denyAll()\` turns a forgotten endpoint into a failing test instead of an open door.

The default converter turns the \`scope\` claim into \`SCOPE_\` authorities. Keycloak puts realm roles in \`realm_access.roles\`, which no property maps, so add a static \`keycloakConverter()\` method that returns a \`JwtAuthenticationConverter\`: keep the default \`JwtGrantedAuthoritiesConverter\` for the scopes and add \`ROLE_\` plus the upper-cased name of every realm role ([lesson 8.5](#/learn/m08/l8-5) shows the code). Leave the principal name as \`sub\`. Step 6 needs the roles.

\`\`\`terminal
$ ./mvnw -q test -Dtest='*ScopeTest' -Dsurefire.failIfNoSpecifiedTests=false | grep '>>'
>> PATCH delivery note, no orders:write           403 insufficient_scope
>> GET /orders/mine, scope openid profile         403 insufficient_scope
>> PUT price, ananya (no catalogue:write)         403 insufficient_scope
>> PUT price, catalogue-admin                     200 {"sku":"RR-SKU-0042","name":"Toned milk 500 ml","price":32.00}
>> PUT price, no token                            401 Bearer challenge without an error: no token was sent
>> anonymous GET /products/RR-SKU-0107            200 {"sku":"RR-SKU-0107","name":"Paneer 200 g","price":95.00}
\`\`\`

A valid token without the scope gets \`403\` with \`error="insufficient_scope"\`, not \`401\`: authentication worked, the permission is missing. Ananya's token is meant for \`catalogue-service\` too, so only the scope rule stops her from changing the price of milk.`,
        },
        {
          title: 'Close the BOLA: load orders through the token\'s sub',
          body: `Ananya and Rohan both hold valid tokens with \`orders:read\`, so no URL rule can tell them apart. The ownership check belongs where the order is loaded. In \`OrderRepository.java\`, find \`// STEP 4\`:

1. Replace \`findByOrderNumber(orderNumber)\` with \`findByOrderNumberAndCustomer(orderNumber, customerId)\`, whose SQL ends \`where order_number = :number and customer_id = :customer\`.
2. Give \`updateDeliveryNote\` a \`customerId\` parameter and add \`and customer_id = :customer\` to its \`UPDATE\`; it already returns whether one row changed.

In \`OrderController.java\`, pass \`jwt.getSubject()\` to both calls. The owner comes from the verified token, never from the request: \`customer_id\` holds Keycloak's \`sub\`, a stable user ID that the realm file fixes for the three users, while \`preferred_username\` and \`email\` can change.

\`\`\`terminal
$ ./mvnw -q test -Dtest=OwnershipTest -Dsurefire.failIfNoSpecifiedTests=false | grep '>>'
>> ananya GET /orders/RR-PNQ-2027-000123          200 {"orderNumber":"RR-PNQ-2027-000123","storeCode":"PNQ-BANER","sta...
>> ananya GET /orders/mine                        200 [{"orderNumber":"RR-PNQ-2027-000124","storeCode":"PNQ-BANER","st...
>> rohan GET /orders/RR-PNQ-2027-000123           404 problem order-not-found
>> rohan PATCH RR-PNQ-2027-000123/delivery-note   404 problem order-not-found
\`\`\`

Rohan's request now looks exactly like a request for an order that does not exist, so the answer does not even confirm that Ananya's order number is real. The owner-scoped query is the first row of the table in lesson 8.3: one query, no extra lookup, and no caller can forget the check. The \`PATCH\` test also reads the row back to prove that the note did not change.`,
        },
        {
          title: 'Let the web shop call the services from the browser',
          body: `The web shop at \`http://localhost:5173\` calls \`order-service\` with an \`Authorization\` header, so the browser first sends a preflight: an \`OPTIONS\` request with \`Origin\`, \`Access-Control-Request-Method\` and \`Access-Control-Request-Headers\`, and no token. In the starter that preflight met authentication and got \`401\`, which the browser reports as a CORS error ([lesson 8.6](#/learn/m08/l8-6)).

In each \`SecurityConfig\`, find \`// STEP 5\` and declare a \`UrlBasedCorsConfigurationSource\` bean. For \`order-service\`: the origin from \`@Value("\${rasoi.web-origin}")\`, methods \`GET\` and \`PATCH\`, headers \`Authorization\` and \`Content-Type\`, \`setMaxAge(Duration.ofMinutes(30))\`, registered for \`/orders/**\`. For \`catalogue-service\`: the same origin, \`GET\` only, registered for \`/products/**\`. Spring Security 7 finds the bean and adds its \`CorsFilter\` before authentication; you do not call \`http.cors(...)\`.

\`\`\`terminal
$ ./mvnw -q test -Dtest='*CorsTest' -Dsurefire.failIfNoSpecifiedTests=false | grep '>>'
>> preflight from http://localhost:5173           200 Access-Control-Allow-Origin: http://localhost:5173
>> preflight from https://evil.example            403 Access-Control-Allow-Origin: none
>> GET /products from http://localhost:5173       200 Access-Control-Allow-Origin: http://localhost:5173
\`\`\`

List exact origins. CORS only tells browsers which pages may read a response; curl ignores it, so it never replaces the checks of steps 2 to 4.`,
        },
        {
          title: 'Lock down the Actuator',
          body: `The starter exposes every Actuator endpoint to any valid token (\`management.endpoints.web.exposure.include=*\`), and \`/actuator/health\` needs a token, which load balancers do not send. In each \`application.properties\`, find \`# STEP 6\` and replace the \`*\` ([lesson 8.7](#/learn/m08/l8-7)):

\`\`\`properties title="application.properties"
management.endpoints.web.exposure.include=health,info,env
management.endpoint.health.show-details=when-authorized
management.endpoint.health.roles=OPS
management.endpoint.env.show-values=never
\`\`\`

Then, in each \`SecurityConfig\`, add a second chain for the Actuator and put it first with \`@Order(1)\` (the API chain becomes \`@Order(2)\`): \`securityMatcher(EndpointRequest.toAnyEndpoint())\`, \`EndpointRequest.to(HealthEndpoint.class, InfoEndpoint.class)\` \`permitAll()\`, everything else \`hasRole("OPS")\`, with the same resource-server, CSRF and session settings as the API chain. \`hasRole("OPS")\` works only because the converter from step 3 maps \`realm_access.roles\`.

\`\`\`terminal
$ ./mvnw -q test -Dtest=ActuatorLockdownTest -Dsurefire.failIfNoSpecifiedTests=false | grep '>>'
>> anonymous GET /actuator/health                 200 {"groups":["liveness","readiness"],"status":"UP"}
>> ananya GET /actuator/env                       403 insufficient_scope
>> kavya (ops) GET env spring.datasource.password 200 value ******
\`\`\`

Health answers without a token and without details. Ananya's token is refused with \`403\`; note that \`BearerTokenAccessDeniedHandler\` reports \`insufficient_scope\` for every denial, even one caused by a missing role. Kavya, an on-call engineer with the realm role \`ops\` (the test mints her token), may read the environment, and still sees \`******\` for the database password.`,
        },
        {
          title: 'Try it with real Keycloak tokens',
          body: `Start PostgreSQL and Keycloak, wait until the realm answers, build both jars and start them in the background from \`starter/\`:

\`\`\`terminal
$ docker compose -f ../compose.yaml --profile db --profile auth up -d --wait
$ curl -s -o /dev/null -w '%{http_code}\\n' localhost:8180/realms/rasoi-rush/.well-known/openid-configuration
$ ./mvnw -q -DskipTests package
$ java -jar order-service/target/order-service-0.1.0-SNAPSHOT.jar > order.log 2>&1 &
$ java -jar catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar > catalogue.log 2>&1 &
\`\`\`

Repeat the \`curl\` until it prints \`200\`: the realm answers once Keycloak has started and imported \`rasoi-rush-realm.json\`, 11 to 28 seconds after start in the recorded runs on the build machine. Then get real tokens with \`token.sh\`, which drives the same authorisation code flow with PKCE as the web shop (it fetches Keycloak's login page, posts the form, and exchanges the code with the verifier, [lesson 8.4](#/learn/m08/l8-4)), and call both services:

\`\`\`terminal
$ curl -s localhost:8081/products/RR-SKU-0042; echo
{"sku":"RR-SKU-0042","name":"Toned milk 500 ml","price":30.00}
$ ../token.sh --claims rohan
{"exp":1798531104,"iat":1798530804,"auth_time":1798530804,"jti":"onrtac:70675aa7-d4d6-7d3b-549b-fed561dc9688","iss":"http://localhost:8180/realms/rasoi-rush","aud":["order-service","catalogue-service"],"sub":"5b1f0e2c-3d4a-4c8e-8f6b-7a2d9c0b0456","typ":"Bearer","azp":"rasoi-web","sid":"tcAWc7rm2FFeoFoR3p96CtxB","realm_access":{"roles":["customer"]},"scope":"openid orders:write orders:read profile","preferred_username":"rohan"}
$ ROHAN=$(../token.sh rohan); ANANYA=$(../token.sh ananya); ADMIN=$(../token.sh catalogue-admin)
$ curl -s -H "Authorization: Bearer $ROHAN" localhost:8083/orders/mine; echo
[{"orderNumber":"RR-BLR-2027-000456","storeCode":"BLR-HSR","status":"PLACED","total":185.00,"deliverTo":"House 7, 27th Main, HSR Layout, Bengaluru 560102","deliveryNote":null,"placedAt":"2027-10-29T14:05:00Z"}]
$ curl -s -w ' -> %{http_code}\\n' -H "Authorization: Bearer $ROHAN" localhost:8083/orders/RR-PNQ-2027-000123
{"detail":"No order RR-PNQ-2027-000123","status":404,"title":"Order not found","type":"https://api.rasoirush.in/problems/order-not-found"} -> 404
$ curl -s -o /dev/null -w '%{http_code}\\n' -H "Authorization: Bearer $ANANYA" localhost:8083/orders/RR-PNQ-2027-000123
200
$ curl -s -D - -o /dev/null -X PUT -H "Authorization: Bearer $ANANYA" -H 'Content-Type: application/json' -d '{"price": 32.00}' localhost:8081/products/RR-SKU-0042/price | grep -oE '^HTTP/1.1 [0-9]+|error="[a-z_]+"|error_description="[^"]+"'
HTTP/1.1 403
error="insufficient_scope"
error_description="The request requires higher privileges than provided by the access token."
$ curl -s -w ' -> %{http_code}\\n' -X PUT -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"price": 32.00}' localhost:8081/products/RR-SKU-0042/price
{"sku":"RR-SKU-0042","name":"Toned milk 500 ml","price":32.00} -> 200
$ curl -s -D - -o /dev/null -H "Authorization: Bearer $ADMIN" localhost:8083/orders/mine | grep -oE '^HTTP/1.1 [0-9]+|error="[a-z_]+"|error_description="[^"]+"'
HTTP/1.1 401
error="invalid_token"
error_description="An error occurred while attempting to decode the Jwt: The aud claim is not valid"
\`\`\`

Recorded in the course build sandbox with the solution's jars and Keycloak on port 8180. Ports 8081 and 8083 belong to other processes there, so the two services ran with \`CATALOGUE_PORT=18081\` and \`ORDER_PORT=18083\`, and the commands said 18081 and 18083; everything else is as recorded. Rohan's \`sub\` is the fixed ID from the realm file, his \`aud\` names both services, and the \`401\` for the back office's token is the audience check from step 2 at work. Stop both services with \`kill %1 %2\`.`,
        },
        {
          title: 'Verify',
          body: `From the lab folder, run the checks against your starter:

\`\`\`terminal
$ cd ..
$ ./verify.sh
\`\`\`

Every line must be \`[PASS]\`, and the last line must be \`PASS\`. If you have no Docker but a PostgreSQL and a Keycloak of your own, set \`RR_EXTERNAL_SERVICES=true\`, \`RR_PG_PORT\` and \`RR_KEYCLOAK_URL\`; the script imports the realm through Keycloak's admin API when it is missing.`,
        },
      ],
      expected: `\`./verify.sh solution\`, recorded in the course build sandbox (8 vCPU) with PostgreSQL 19.0 and Keycloak 26.8.4 provided from outside on random ports. On your laptop the first line reads \`PostgreSQL 19 and Keycloak 26.8.4 started with Docker Compose (ports 5432 and 8180)\`, the Keycloak URL is \`http://localhost:8180\`, and the build time differs.

\`\`\`terminal
$ ./verify.sh solution
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 50689; Keycloak: http://localhost:51961
[PASS] ./mvnw verify: 25 tests in catalogue-service and order-service, 0 failed, 0 skipped (15 s)
[PASS] tokens: no token, expired, wrong audience, wrong issuer, unpublished key, edited payload and unsigned tokens get 401 (9 of 9 tests)
[PASS] scopes: orders:read, orders:write and catalogue:write enforced with 403; the catalogue stays public (6 of 6 tests)
[PASS] ownership: Rohan gets 404 for Ananya's order and cannot change its delivery note; lists show only the caller's orders (4 of 4 tests)
[PASS] CORS: preflight from http://localhost:5173 allowed, from https://evil.example refused; catalogue readable cross-origin (3 of 3 tests)
[PASS] Actuator: health open without details, env 403 for customers, values masked for operators (3 of 3 tests)
[PASS] 25 security tests in all (15 or more required)
[PASS] Keycloak at http://localhost:51961: tokens for ananya and rohan (authorisation code with PKCE) and catalogue-admin (client credentials)
[PASS] live ownership: ananya 200 and rohan 404 on RR-PNQ-2027-000123; rohan's list holds 1 order (RR-BLR-2027-000456); rohan's PATCH of her delivery note 404
[PASS] live scopes and audience: price change 403 for ananya (error="insufficient_scope"), 200 for catalogue-admin; catalogue-admin's token on order-service 401 (aud claim is not valid)
PASS
\`\`\`

The same output is in \`expected-output.txt\`.`,
      verify: `\`./verify.sh\` checks \`starter/\` and \`./verify.sh solution\` checks the reference solution. On Windows without WSL, PowerShell 7 runs the same checks with \`pwsh ./verify.ps1\` or \`pwsh ./verify.ps1 solution\`; in the recorded runs it printed the same lines as \`verify.sh\`. \`token.sh\` is for bash only.

The script starts \`compose.yaml\` (PostgreSQL and Keycloak), sets \`RR_EXTERNAL_SERVICES=true\` and \`SPRING_DATASOURCE_URL\` for the build, and runs \`./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true\`, so that both modules report their tests and the jars exist even while tests fail. Then it gets real tokens from Keycloak, starts both jars on free ports against it, and calls them. It always ends with \`docker compose down -v\` and stops the two services.

| Line | What it checks |
|---|---|
| \`./mvnw verify\` | the build and all 25 tests pass |
| \`tokens\` | \`TokenValidationTest\` and \`CatalogueTokenValidationTest\`: no token, expired, wrong audience, wrong issuer, unpublished key, edited payload and unsigned tokens get \`401\` |
| \`scopes\` | \`OrderScopeTest\` and \`CatalogueScopeTest\`: \`403\` without \`orders:read\`, \`orders:write\` or \`catalogue:write\`; public catalogue reads; the back office changes a price |
| \`ownership\` | \`OwnershipTest\`: Ananya sees her two orders, Rohan gets \`404\` for hers and cannot change its note |
| \`CORS\` | \`OrderCorsTest\` and \`CatalogueCorsTest\`: preflights from the web shop allowed with a 30-minute cache, from another origin refused |
| \`Actuator\` | \`ActuatorLockdownTest\` and the exposure list in both \`application.properties\` files (no \`*\`) |
| \`security tests in all\` | at least 15 security tests ran (25 in the solution) |
| \`Keycloak\`, \`live ownership\`, \`live scopes and audience\` | real tokens from the authorisation code flow with PKCE (Ananya, Rohan) and client credentials (\`catalogue-admin\`) against both running services; skipped only when no Keycloak is available |

The numbers come from the Surefire reports of both modules and from the live calls.`,
      failures: [
        {
          symptom: 'Every real token gets `401` with `The iss claim is not valid`, while the tests pass',
          fix: `The issuer in the token is the URL you asked Keycloak for the token, and it must match \`issuer-uri\` exactly. In a recorded run, \`order-service\` started with \`KEYCLOAK_URL=http://127.0.0.1:8180\` refused a token that \`token.sh\` had fetched from \`http://localhost:8180\`. Use the same host everywhere (\`localhost\` in this lab). In Docker networks the same trap appears when one side says \`keycloak:8080\` and the other \`localhost:8180\`; production fixes it with Keycloak's \`hostname\` setting.`,
        },
        {
          symptom: 'Ananya gets `403 insufficient_scope` for her own order although her token has `orders:read`',
          fix: `The rule says \`hasAuthority("orders:read")\`. The default converter adds the prefix \`SCOPE_\`, so the authority is \`SCOPE_orders:read\`; in the recorded run every order read became \`403\`, and \`OwnershipTest\` failed on Ananya's own requests. Write \`hasAuthority("SCOPE_orders:read")\`, and use \`hasRole("OPS")\` only for roles, which your converter maps to \`ROLE_OPS\`.`,
        },
        {
          symptom: 'The preflight still gets `401` after you configured CORS',
          fix: `CORS was declared to Spring MVC only, with \`addCorsMappings\` in a \`WebMvcConfigurer\` or with \`@CrossOrigin\`. The preflight carries no token, so the security chain answers it first; in the recorded run both \`OrderCorsTest\` preflights got \`401\`. Publish a \`UrlBasedCorsConfigurationSource\` bean instead, so that Spring Security's \`CorsFilter\` handles the preflight before authentication.`,
        },
        {
          symptom: 'Ananya\'s list is `[]` and her own order is `404`',
          fix: `The controller passes \`jwt.getClaimAsString("preferred_username")\` as the owner, but \`customer_id\` holds Keycloak's \`sub\`. In the recorded run, \`OwnershipTest\` failed with \`Expected 2 values but got 0\`. Use \`jwt.getSubject()\`: usernames and e-mail addresses can change or be reused, the user ID cannot.`,
        },
        {
          symptom: '`Could not find a valid Docker environment`, or `realm rasoi-rush not available at http://localhost:8180 after 180 s`',
          fix: `The first comes from Testcontainers when \`./mvnw test\` cannot reach Docker: start Docker Desktop (on Windows 11, tick Settings, Resources, WSL integration, Ubuntu) or Docker Engine, or use the external-database shortcut from the setup. The second comes from \`verify.sh\` when Keycloak did not import the realm: check \`docker compose -f compose.yaml --profile auth logs keycloak\` for \`Realm 'rasoi-rush' imported\`, make sure \`../infra/keycloak/rasoi-rush-realm.json\` exists (it is not in the zip of this page), and free port 8180 or set \`KEYCLOAK_PORT\` in \`.env\`.`,
        },
      ],
      cleanup: `Stop the two services if they still run, then stop and delete the containers and see what Docker keeps on disk:

\`\`\`terminal
$ kill %1 %2
$ docker compose --profile db --profile auth down -v
$ docker system df
\`\`\`

\`verify.sh\` already ends with \`docker compose down -v\` and stops the services it started, and Testcontainers removes its own containers when the test JVM exits. Delete the build output with \`./mvnw clean\` in \`starter/\` and \`solution/\`. The Keycloak image is about half a gigabyte; remove it with \`docker image rm quay.io/keycloak/keycloak:26.8.4\` when you need the space. Nothing here runs in the cloud, so there is no bill to stop.`,
      reflection: `Rohan's token was correctly signed, meant for \`order-service\`, unexpired and carried \`orders:read\`, and still had to be refused. Which of the checks you added could a gateway in front of \`order-service\` do for you, which can only \`order-service\` itself do, and what would you write in the threat-model row for \`GET /orders/{orderNumber}\`?`,
      done: `\`./verify.sh\` ends with \`PASS\`: all 25 security tests pass (tokens 9, scopes 6, ownership 4, CORS 3, Actuator 3), and the live check with real Keycloak tokens shows Rohan getting \`404\` for Ananya's order, \`403\` for a price change without \`catalogue:write\`, and \`401\` for a token meant for another service.`,
    },
  ],
  practical: {
    title: 'A planted N+1 and a BOLA bug',
    dir: 'labs/m08-checkpoint',
    minutes: 35,
    brief: `Two complaints about \`order-service\` reached support on the same evening. Customers with a long order history say the order screen of the web shop takes seconds to open, and a customer in HSR Layout says he saw somebody else's order after changing the number in the URL. The service is small: \`GET /orders\` lists the signed-in customer's orders with their lines, \`GET /orders/{id}\` shows one order, and both run on Spring Data JPA and PostgreSQL 19 as a resource server for the \`rasoi-rush\` realm. The demo data gives Ananya 20 orders, Rohan 3 and Meera 2.

Your task, in 35 minutes, test first each time:

1. Write a test that counts the SQL statements \`GET /orders\` sends for Ananya and allows at most 3. Watch it fail, then fix the N+1 until it passes, with the page still complete: 20 orders and every line.
2. Write a two-user test: Ananya gets \`200\` for one of her orders, and Rohan gets \`404\` for the same order, as if it did not exist. Watch it fail, then fix the BOLA on \`GET /orders/{id}\` until it passes.

The bugs are not marked in the files. Work in \`labs/m08-checkpoint/starter\` (or \`m08-checkpoint/starter\` from the zip on this page) with JDK 25 and Docker, or with a PostgreSQL of your own (see the folder's README). The starter's test folder gives you two helpers: \`StatementLog\`, which records the SQL a piece of work sends with datasource-proxy 1.11.2, and \`Customers\`, which signs a request in as Ananya, Rohan or Meera with spring-security-test's \`jwt()\`, so no Keycloak is needed. When \`./verify.sh\` in the lab folder prints \`PASS\`, you are done. It brings its own probe for both bugs and also looks for your two tests. Be ready to explain both bugs and their fixes in two sentences each.`,
    steps: [
      {
        title: 'Make the N+1 visible before you fix it',
        body: `Wrap the request in \`StatementLog.record(() -> mvc.get().uri("/orders").with(signedIn(ANANYA)).exchange())\` and print \`count()\` and \`breakdown()\`: the shape of the statements tells you which association is loaded one by one ([lesson 6.3](#/learn/m06/l6-3)). Assert the page too, 20 orders with their lines, so that a "fix" that stops loading the lines fails your test.`,
      },
      {
        title: 'Load the lines with the orders',
        body: `The list touches \`order.getLines()\` once per order inside one transaction. An \`@EntityGraph(attributePaths = "lines")\` on the repository method, a \`left join fetch\` in a \`@Query\`, or \`@BatchSize\` on the collection all reach the limit; the m06 lab compared them ([lesson 6.6](#/learn/m06/l6-6)).`,
      },
      {
        title: 'Two users, one order',
        body: `\`Customers.signedIn(ROHAN)\` is a request from Rohan with \`orders:read\`. Find the ID of one of Ananya's orders with \`JdbcClient\`, assert \`200\` for Ananya and \`404\` for Rohan. The test is the two-user ownership test of [lesson 8.3](#/learn/m08/l8-3).`,
      },
      {
        title: 'Where the owner check belongs',
        body: `The token says who is asking; \`GET /orders/{id}\` never asks. Load the order through the caller's \`sub\` claim, so that somebody else's order looks exactly like a missing one. A \`@PostAuthorize\` or a custom \`AuthorizationManager\` would answer \`403\`, which confirms that the order exists ([lesson 8.1](#/learn/m08/l8-1)).`,
      },
    ],
    checklist: [
      'A test of yours counts the SQL statements of `GET /orders` for Ananya and fails on the starter with 21 (1 x orders, 20 x order_line).',
      'After your fix the same test passes with 3 or fewer statements, and the page still lists all 20 orders with every line.',
      'A test of yours signs in two users: Ananya gets `200` for her order and Rohan `404` for the same order; it fails on the starter with `200`.',
      '`GET /orders/{id}` loads the order through the token\'s `sub` claim (an owner-scoped query), so a foreign order looks like a missing one.',
      'You can say why the starter\'s `OrderApiTest` passed with both bugs in place.',
      'You can say why the N+1 grows with each customer\'s order history, and what a fetch join costs instead (one row per line).',
      '`./verify.sh` prints `PASS`.',
    ],
    model: `#### Bug 1: an N+1 on the order list

\`OrderQueries.mine()\` loads Ananya's orders with \`findByCustomerIdOrderByPlacedAtDesc\`, then \`OrderView.from()\` touches \`order.getLines()\` for each of them. \`lines\` is a lazy \`@OneToMany\`, so every order costs one more query: 1 for the orders and 20 for their lines. The count grows with the customer's history, which is why only customers with many orders noticed.

The test, written first:

\`\`\`java title="OrderListQueryCountTest.java"
@Test
void ananyasTwentyOrdersTakeAtMostThreeStatements() {
    Recording<MvcTestResult> listing = StatementLog.record(() -> mvc.get().uri("/orders").with(signedIn(ANANYA)).exchange());

    System.out.printf(">> GET /orders as ananya: %d SQL statement(s): %s%n", listing.count(), listing.breakdown());
    // The page must still be complete: a "fix" that stops loading the lines is not a fix.
    assertThat(listing.result()).hasStatusOk().bodyJson().extractingPath("$.length()").isEqualTo(20);
    assertThat(listing.result()).bodyJson().extractingPath("$[*].lines.length()").asArray().hasSize(20);
    assertThat(listing.count())
            .as("SQL statements for GET /orders, by shape: %s", listing.breakdown())
            .isLessThanOrEqualTo(3);
}
\`\`\`

Run against the starter, together with the ownership test below, both fail as intended:

\`\`\`terminal
$ ./mvnw -q test -Dtest='OrderListQueryCountTest,OrderOwnershipTest'
>> GET /orders as ananya: 21 SQL statement(s): 1 x orders; 20 x order_line
[ERROR] Failures:
[ERROR]   OrderListQueryCountTest.ananyasTwentyOrdersTakeAtMostThreeStatements:31 [SQL statements for GET /orders, by shape: 1 x orders; 20 x order_line]
Expecting actual:
  21
to be less than or equal to:
  3
[ERROR]   OrderOwnershipTest.rohanGets404ForAnanyasOrderWhileAnanyaGets200:31 [HTTP status code]
expected: 404
 but was: 200
[ERROR] Tests run: 3, Failures: 2, Errors: 0, Skipped: 0
\`\`\`

The fix is one annotation on the repository method:

\`\`\`java title="OrderRepository.java"
@EntityGraph(attributePaths = "lines")
List<Order> findByCustomerIdOrderByPlacedAtDesc(String customerId);
\`\`\`

These are recorded runs of the same test with other fixes in the starter:

| Fix | Statements for Ananya's 20 orders |
|---|---|
| none | 21 (1 x orders, 20 x order_line) |
| \`@EntityGraph(attributePaths = "lines")\` | 1 (orders join order_line) |
| \`@Query("select o from Order o left join fetch o.lines where ...")\` | 1 (orders join order_line) |
| \`@BatchSize(size = 32)\` on \`Order.lines\` | 2 (1 x orders, 1 x order_line) |
| \`spring.jpa.properties.hibernate.default_batch_fetch_size=10\` | 3 (1 x orders, 2 x order_line) |

The join returns one row per order line (41 rows for 20 orders here) and cannot be combined with a database-side page limit without care ([lesson 6.3](#/learn/m06/l6-3)); batch fetching keeps one row per order and costs one more statement per batch. Either is fine for one customer's history; the test pins the limit, whichever you choose.

#### Bug 2: a BOLA on GET /orders/{id}

\`OrderController.one()\` passed only the ID to \`OrderQueries.one()\`, which called \`findById(id)\`. Every signed-in customer could read every order, and the IDs are consecutive numbers, so walking through them takes one loop. The verify probe did exactly that: Rohan read 20 of Ananya's 20 orders. Spring Security had done its job: the token was valid and carried \`orders:read\`. Nothing asked whose order it was.

The test, written first:

\`\`\`java title="OrderOwnershipTest.java"
@Test
void rohanGets404ForAnanyasOrderWhileAnanyaGets200() {
    long ananyasOrder = jdbc.sql("select min(id) from orders where customer_id = ?").param(ANANYA).query(Long.class).single();

    assertThat(mvc.get().uri("/orders/{id}", ananyasOrder).with(signedIn(ANANYA))).hasStatusOk();
    assertThat(mvc.get().uri("/orders/{id}", ananyasOrder).with(signedIn(ROHAN)))
            .hasStatus(HttpStatus.NOT_FOUND)
            .hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
}
\`\`\`

The fix loads the order through its owner, the token's \`sub\` claim:

\`\`\`java title="OrderRepository.java, OrderQueries.java, OrderController.java"
@EntityGraph(attributePaths = "lines")
Optional<Order> findByIdAndCustomerId(Long id, String customerId);

@Transactional(readOnly = true)
public OrderView one(Long id, String customerId) {
    return orders.findByIdAndCustomerId(id, customerId)
            .map(OrderView::from)
            .orElseThrow(() -> new OrderNotFoundException(id));
}

@GetMapping("/{id}")
OrderView one(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
    return queries.one(id, jwt.getSubject());
}
\`\`\`

Rohan's request now gets the same \`404\` problem detail as a request for an order that does not exist, so the answer reveals nothing. Random UUIDs instead of numbers would make guessing harder but are no fix: IDs leak through URLs, logs and screenshots, and the check must stay.

#### Why the starter's tests stayed green

\`OrderApiTest\` checked what the pages show for their owner: 20 orders, the right lines, \`401\` without a token. It never asked how many statements a page costs, and never asked a second user. Both bugs live exactly in those two blind spots, which is why each fix starts with a test that looks there.

#### The proof

\`\`\`terminal
$ ./verify.sh solution
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 57237
[PASS] ./mvnw verify: your 6 tests in 3 test classes pass (15 s)
[PASS] N+1: GET /orders as ananya lists 20 orders and 41 lines in 1 SQL statement(s) (limit 3): 1 x orders
[PASS] BOLA: rohan got 404 for all 20 of ananya's orders on GET /orders/{id}; ananya 200 for her own
[PASS] your tests: a query-count test (OrderListQueryCountTest) and a two-user ownership test (OrderOwnershipTest)
PASS
\`\`\`

Recorded in the course build sandbox with PostgreSQL 19.0 provided from outside; on a laptop the first line says that Docker Compose started it.`,
  },
};
