# Model: JWT and access-rule tester (`jwt-tester`, lesson 8.5)

The simulator in `src/widgets/jwt-tester.js` decodes a JSON Web Token with base64url and evaluates
eight requests against the two resource servers of `labs/m08-security`: `order-service` and
`catalogue-service`, as the lab's **solution** configures them and as its **starter** (the first draft)
does. It reproduces the decisions of Spring Boot 4.2.1 with Spring Security 7.2.1; it never verifies a
signature. Checked on 29 December 2026.

## 1. What the page does and does not do

- **Decoding only.** The header and payload are base64url-decoded and parsed as JSON in the page. The
  signature segment of a sample token is a stand-in of the right length (256 bytes for RS256, 32 for
  HS256) made from a hash of the header and payload: nothing is signed and nothing is verified. The
  learner chooses what the signature *would* be (published key, unpublished key, edited claims,
  `alg: none`, HS256), and the model applies what Nimbus would then decide.
- **Pasted tokens** are decoded in memory only. They are never saved with `ctx.save`, never put in a
  URL, a log or an announcement, and the text box is cleared when the simulator is destroyed. The model
  treats a pasted token's signature as valid and its `kid` as published, and says so in the trace.
- **Edits** to a sample token act as if the issuer had signed a token with those claims, as the lab's
  `TestIssuer` does. Choosing "Claims edited after signing" keeps the signature of the original claims,
  so any edit then fails as a forgery; with no edit the signature still matches.

## 2. The data, from the lab

| Item | Value | Where |
|---|---|---|
| Issuer | `http://localhost:8180/realms/rasoi-rush` | `TestIssuer.ISSUER`, `application.properties` (`issuer-uri`) |
| Ananya, Rohan, Meera | `sub` `8d3e3c5a-6f1b-4f7e-9a51-2c0f4b7e0042`, `5b1f0e2c-3d4a-4c8e-8f6b-7a2d9c0b0456`, `c7a4e9d1-2b3f-4e6a-9d8c-1f5e3a7b0789` | `labs/infra/keycloak/rasoi-rush-realm.json`, `TestIssuer` |
| Kavya (on call) | `sub` `4a2c9e10-7f3b-4d5a-b6c8-0d1e2f3a4b5c`, realm role `ops` | `ActuatorLockdownTest` (the test mints her token) |
| Catalogue back office | `sub` `2f0c5a1e-9b7d-4e3a-8c6f-5d4b3a2c1e0f`, `aud` `catalogue-service`, `scope` `catalogue:write`, `azp` `catalogue-admin` | `TestIssuer.catalogueAdminToken()` |
| A customer's token (`rasoi-web`) | `aud` `order-service`, `catalogue-service`; `scope` `openid profile orders:read orders:write`; `realm_access.roles` `customer`; five minutes | `TestIssuer.token(subject)` |
| Orders | `RR-PNQ-2027-000123` and `-000124` Ananya's, `RR-BLR-2027-000456` Rohan's, `RR-HYD-2027-000789` Meera's | `db/demo/V2__demo_orders.sql` |
| Signing key | `kid` `rr-2026-12` published, `rr-2027-01` not yet | lesson 8.5's recorded rotation (`TokenMint.java`); the lab's `TestIssuer` uses a random `kid` |

## 3. The decoder (both configurations)

In the order Spring Security applies them:

1. **No `Authorization` header**: `BearerTokenAuthenticationFilter` does nothing; the request continues as
   anonymous.
2. **`alg: none`**: 401, `error_description="Unsupported algorithm of none"` (recorded in lesson 8.5 and
   in the lab).
3. **Algorithm or key not in the JWK Set** (HS256, or `kid` `rr-2027-01`): 401, `An error occurred while
   attempting to decode the Jwt: Signed JWT rejected: Another algorithm expected, or no matching key(s)
   found` (recorded). `jws-algorithms` is `RS256` in both configurations (the solution states it, the
   starter inherits the default).
4. **Edited claims**: 401, `... Signed JWT rejected: Invalid signature` (recorded: "rohan's token, sub
   edited to ananya's").
5. **Validators**, run in this order and reported by the first failure
   ([`JwtValidators.createDefaultWithValidators`](https://github.com/spring-projects/spring-security/blob/7.2.1/oauth2/oauth2-jose/src/main/java/org/springframework/security/oauth2/jwt/JwtValidators.java)
   puts the type and timestamp validators first; Boot 4.2.1's `JwtDecoderConfiguration.getValidator()`,
   read with `javap` from `spring-boot-security-oauth2-resource-server-4.2.1.jar`, adds the issuer
   validator and then the audience validator):
   - `typ` must be `JWT` (in any case), absent or blank: `the given typ value needs to be one of [JWT]`
     ([`JwtTypeValidator`](https://github.com/spring-projects/spring-security/blob/7.2.1/oauth2/oauth2-jose/src/main/java/org/springframework/security/oauth2/jwt/JwtTypeValidator.java)).
     Only pasted tokens can fail this; it was not part of a recorded run.
   - `exp` and `nbf` with 60 seconds of clock skew: `Jwt expired at <exp>` when now − 60 s is after `exp`,
     `Jwt used before <nbf>` when now + 60 s is before `nbf`; a missing `exp` or `nbf` is allowed
     ([`JwtTimestampValidator`](https://github.com/spring-projects/spring-security/blob/7.2.1/oauth2/oauth2-jose/src/main/java/org/springframework/security/oauth2/jwt/JwtTimestampValidator.java):
     `DEFAULT_MAX_CLOCK_SKEW` 60 s, `allowEmptyExpiryClaim` true). Recorded: 30 s past `exp` passed, 2
     minutes past failed.
   - Solution only: `iss` must equal `issuer-uri` (`The iss claim is not valid`) and `aud` must contain the
     service's own name (`The aud claim is not valid`). The starter sets neither property, so it accepts
     any issuer and any audience whose token is signed with a published key (recorded in the starter run).
   Each failure is a 401 with `WWW-Authenticate: Bearer error="invalid_token", error_description="An error
   occurred while attempting to decode the Jwt: <reason>"`.
6. **An invalid token on an open endpoint** is still a 401: the filter calls its failure handler as soon
   as authentication fails, before any URL rule is consulted
   ([`BearerTokenAuthenticationFilter`](https://github.com/spring-projects/spring-security/blob/7.2.1/oauth2/oauth2-resource-server/src/main/java/org/springframework/security/oauth2/server/resource/web/authentication/BearerTokenAuthenticationFilter.java)).
7. **Authorities**: `scope` (or `scp`) becomes `SCOPE_` authorities. The solution's `keycloakConverter()`
   adds `ROLE_` plus the upper-cased realm roles; the starter uses the default converter, without roles.
   `FACTOR_BEARER` is added in both, as the recorded output shows. The principal name is `sub`.

## 4. The rules

| Request | Lab solution | Lab starter |
|---|---|---|
| `GET /orders/mine` | `SCOPE_orders:read`; returns only orders whose `customer_id` is the token's `sub` | any valid token; the same owner-filtered list |
| `GET /orders/{orderNumber}` | `SCOPE_orders:read`, then the owner-scoped query: someone else's order is `404` problem `order-not-found` | any valid token; any order (the BOLA of lesson 8.1) |
| `PATCH /orders/{orderNumber}/delivery-note` | `SCOPE_orders:write`, owner-scoped: `404` for someone else's order | any valid token; any order |
| `GET /actuator/health` | Actuator chain, `permitAll()` | the single chain: a valid token is required |
| `GET /actuator/env` | Actuator chain, `hasRole("OPS")`: `403` for customers (values masked for operators) | any valid token; values masked (`show-values` defaults to `never`) |
| `GET /products/{sku}` | `permitAll()` | a valid token is required |
| `PUT /products/{sku}/price` | `SCOPE_catalogue:write` | any valid token |

A missing authority is `403` with `error="insufficient_scope"`; `BearerTokenAccessDeniedHandler` reports
that for every denial, a missing role included (noted in the lab's step 6). An anonymous request to a
protected URL is `401` with a bare `WWW-Authenticate: Bearer`.

## 5. Cross-check against the lab's tests

`tests/widgets/jwt-tester.spec.mjs` runs the widget's model on each case below and expects the lab's
answer. The solution column is what the lab's 25 security tests require (`./verify.sh solution`); the
starter column is what the untouched starter answered in the recorded `./verify.sh` run. CORS (3 tests)
is not modelled.

| Lab case | Request | Solution | Starter |
|---|---|---|---|
| no token | `GET /orders/mine` | 401 | 401 |
| expired 2 minutes ago | `GET /orders/mine` | 401 `Jwt expired at ...` | 401 |
| expired 30 seconds ago (lesson 8.5) | `GET /orders/mine` | 200 | 200 |
| `iss` `https://login.example.com/...` | `GET /orders/mine` | 401 `The iss claim is not valid` | 200 |
| `aud` `payment-service` | `GET /orders/mine` | 401 `The aud claim is not valid` | 200 |
| `alg none` | `GET /orders/mine` | 401 `Unsupported algorithm of none` | 401 |
| signed with a key the JWK Set lacks | `GET /orders/mine` | 401 `... no matching key(s) found` | 401 |
| Rohan's token, `sub` edited to Ananya's | `GET /orders/mine` | 401 `... Invalid signature` | 401 |
| scope `openid profile` | `GET /orders/mine` | 403 | 200 |
| no `orders:write` | `PATCH .../delivery-note` | 403 | 200 |
| Ananya | `GET /orders/RR-PNQ-2027-000123` | 200 | 200 |
| Ananya | `GET /orders/mine` | 200, two orders | 200 |
| Rohan | `GET /orders/RR-PNQ-2027-000123` | 404 | 200 |
| Rohan | `PATCH /orders/RR-PNQ-2027-000123/delivery-note` | 404 | 200 |
| anonymous | `GET /actuator/health` | 200 | 401 |
| Ananya | `GET /actuator/env` | 403 | 200 |
| Kavya (`ops`) | `GET /actuator/env` | 200, values masked | 200 |
| Ananya | `PUT /products/RR-SKU-0042/price` | 403 | 200 |
| catalogue back office | `PUT /products/RR-SKU-0042/price` | 200 | 200 |
| no token | `PUT /products/RR-SKU-0042/price` | 401 | 401 |
| anonymous | `GET /products/RR-SKU-0042` | 200 | 401 |
| catalogue back office, expired 2 minutes ago | `PUT /products/RR-SKU-0042/price` | 401 | 401 |
| catalogue back office, `aud` `order-service` | `PUT /products/RR-SKU-0042/price` | 401 `The aud claim is not valid` | 200 |
| catalogue back office's token on order-service (live check) | `GET /orders/mine` | 401 `The aud claim is not valid` | 200 |

## 6. Not modelled

Real signature verification, JWK Set downloads and cache timing during a key rotation (lesson 8.5's
recorded run shows them), CORS preflights, opaque tokens, multi-issuer setups and the content of the
Actuator responses beyond their status.
