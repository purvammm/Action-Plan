# Checkpoint practical: Two endpoints from an OpenAPI spec

Module 4 checkpoint (cp-m04) · 45 minutes · folder `labs/m04-checkpoint`

This README and the checkpoint page in the course app have the same content.

## The task

The Android team ships its scheduled-delivery screen next week, and it wrote the contract first: `openapi.yaml`, reviewed and agreed. Customers who order a meal kit pick a half-hour evening slot, and the app needs two operations from `order-service`. `listDeliverySlots` returns today's slots of a dark store for a PIN code; `reserveDeliverySlot` takes a place in one of them for an order. The app's error screens branch on the problem `type`, so every status code, type, title and message in the specification matters.

Your task, in 45 minutes:

1. Read the whole of `openapi.yaml` first: both operations, every response, and the descriptions of `ValidationFailed` and `ValidationProblem`, which list the exact messages.
2. Implement both operations, with Bean Validation on every input and RFC 9457 problem details for every failure, exactly as specified.
3. Run `./verify.sh` in the lab folder until it prints `PASS`.

Work in `labs/m04-checkpoint/starter` (or `m04-checkpoint/starter` from the zip on this page) with JDK 25; there is no database and no container. `SlotBook` already holds the four stores, today's slots (six from 18:00, three places each) and the reservations, and it throws one exception per failure: `UnknownStoreException`, `UnknownSlotException`, `SlotFullException` and `DeliveryNotAvailableException`. `Problems.problem(status, slug, title, detail)` builds a problem detail with the catalogue's base URI. `DeliverySlotController`, `ApiErrors` and `ProblemConfig` are skeletons, and the 19 acceptance tests in `src/test` encode the specification: 7 for `listDeliverySlots`, 9 for `reserveDeliverySlot`, and 3 that apply to every problem detail. `verify.sh` also checks that `openapi.yaml` and the tests are unchanged: you implement the contract, you do not edit it. Be ready to explain why a PIN code the store does not serve is a `422` and not a `400`.

## Setup

You need JDK 25 and a terminal; on Windows 11, work inside WSL 2 (lesson 1.1). No containers are needed. Start in the skeleton and run the acceptance tests:

```console
$ cd labs/m04-checkpoint/starter
$ ./mvnw test
```

The application starts, so every test gets an answer, and 17 of the 19 fail: the two operations do not exist yet, so every request ends in a `404` from Spring MVC. In PowerShell on Windows outside WSL, use `.\mvnw.cmd` and `pwsh .\verify.ps1`. To try the service by hand, `./mvnw spring-boot:run` starts it on port 8083.

## Guidance (open a hint only when you are stuck)

<details><summary>Read the specification as a checklist</summary>

Before you write code, list for each operation every status code and, for each error, its `type`, `title`, `detail` and extensions. Both operations share the `ValidationFailed` response, whose description lists every message, and the `ValidationProblem` schema, which fixes the `detail` texts ("2 field(s) are invalid", "1 parameter(s) are invalid") and the sort order of `errors`. The examples are exact: the tests compare whole bodies with `isStrictlyEqualTo` wherever the specification gives one. Then map schemas to records, one record per schema, never `SlotBook`'s own records (lesson 4.2).

</details>

<details><summary>Validation: where each message comes from</summary>

`@PinCode` is a composed constraint like `@Sku` in the lab: `@Pattern(regexp = "[1-9][0-9]{5}")`, `@ReportAsSingleViolation` and `@Constraint(validatedBy = {})`, with the message "must be a 6-digit PIN code" (lesson 4.3). "must not be blank", "must not be null" and "size must be between 0 and 100" are Hibernate Validator's defaults for `@NotBlank`, `@NotNull` and `@Size(max = 100)`; the store code and the order ID need `@Pattern` with the specification's messages. Put the constraints for `storeCode` and `pinCode` on the handler parameters themselves; Spring MVC validates them without `@Validated` on the class. A missing `pinCode` never reaches validation: Spring raises `MissingServletRequestParameterException` first.

</details>

<details><summary>Problem details: one mapping per type</summary>

In `ApiErrors`, add an `@ExceptionHandler` for each exception that `SlotBook` throws, built with `Problems.problem(...)` and `setProperty` for the extensions. For Spring's own exceptions, override the methods of `ResponseEntityExceptionHandler` and call `handleExceptionInternal` with your `ProblemDetail`: `handleMethodArgumentNotValid` for the body, `handleHandlerMethodValidationException` for path variables and query parameters, `handleMissingServletRequestParameter` for "is required", and `handleHttpMessageNotReadable` for `malformed-body` (lesson 4.4). Ask yourself for each case what the client can do next: fix the request (`400`), choose another slot (`409`), or accept that the store does not deliver there (`422`).

</details>

<details><summary>The trap: a body validated by method validation</summary>

`reserveDeliverySlot` has a constraint on its path variable and a `@Valid` body. When a handler method has constraints on its parameters, Spring MVC runs method validation and validates the `@Valid` body in the same step, so a broken body arrives in `handleHandlerMethodValidationException`, not in `handleMethodArgumentNotValid`. The body's errors are a `ParameterErrors` among `ex.getParameterValidationResults()`; turn its `getFieldErrors()` into pointers with `pointer(...)`, and the other results into `parameter` entries. If your body errors come out as `{"parameter": "request", ...}`, this is why.

</details>

<details><summary>instance on every problem detail</summary>

The specification puts `urn:rasoirush:correlation:{id}` into every problem detail when `X-Correlation-Id` has a safe shape, framework problems included. One place sees them all: an `ErrorResponse.Interceptor`, registered in `ProblemConfig` through `addErrorResponseInterceptors`. Its Framework 7.1 method `handleError(detail, errorResponse, request)` receives the request (lesson 4.4). Accept only 8 to 64 letters, digits or dashes, as the correlation-ID starter of lab 3 does; a value such as `<script>` is left out.

</details>

## Checklist

- [ ] `./verify.sh` prints `PASS`: 7 of 7, 9 of 9 and 3 of 3 acceptance tests, with `openapi.yaml` and the tests unchanged.
- [ ] `@PinCode` is a composed constraint (`@Pattern` plus `@ReportAsSingleViolation`), used on the query parameter and on the address.
- [ ] A malformed request gets `400` `validation-failed`, with `errors` sorted and pointing at the field or naming the parameter; a body that is not JSON gets `malformed-body`.
- [ ] A PIN code the store does not serve is `422` `delivery-not-available`, a full slot `409` `slot-full`, an unknown store or slot `404`, each with the extensions the specification names.
- [ ] No body contains a stack trace, an exception name or a class name, and `renderUnhandledExceptions(true)` stays on for failures nobody mapped.
- [ ] Every problem detail carries a safe `X-Correlation-Id` as `instance`, and an unsafe one is left out.
- [ ] You can say in one sentence each why the PIN code rule is `422` and not `400`, and why the full slot is `409`.

## Verify

From the lab folder, `./verify.sh` checks `starter/`: JDK 25, that `openapi.yaml` and the four test files are as given (by SHA-256, with line endings normalised), the build, and the acceptance tests of each operation. `./verify.sh solution` checks the model solution; this is a real run of it:

```console
$ ./verify.sh solution
[PASS] Java 25 (25.0.5.1)
[PASS] openapi.yaml and the 4 acceptance test files are as given
[PASS] ./mvnw verify: BUILD SUCCESS in 11 s
[PASS] listDeliverySlots, GET /stores/{storeCode}/delivery-slots: 7 of 7 acceptance tests pass
[PASS] reserveDeliverySlot, POST /stores/{storeCode}/slot-reservations: 9 of 9 acceptance tests pass
[PASS] every problem detail (problem+json, instance, no internals): 3 of 3 acceptance tests pass
PASS
```

`pwsh ./verify.ps1` prints the same lines in PowerShell 7. Against the untouched skeleton, the script prints `0 of 7`, `0 of 9` and `2 of 3`, each with the first failing test and its message, for example `aSlotWithNoPlaceLeftIsStillListed: [HTTP status code] expected: 200 but was: 404`.

## Model solution

<details><summary>Open after your attempt</summary>

#### The records and the constraint

One record per schema of `openapi.yaml`, in `DeliverySlotApi.java`, with the constraints that produce the specification's messages:

```java title="DeliverySlotApi.java (the request records)"
record Address(@NotBlank @Size(max = 100) String line1, @NotNull @PinCode String pinCode) {
}

record SlotReservationRequest(
        @NotBlank String slotId,
        @NotNull @Pattern(regexp = "RR-(PNQ|BLR|HYD)-[0-9]{4}-[0-9]{6}",
                message = "must be an order ID such as RR-PNQ-2027-000123") String orderId,
        @NotNull @Valid Address deliverTo) {
}
```

`@Valid` on `deliverTo` makes validation descend into the address; without it, `#/deliverTo/pinCode` is never checked. `@PinCode` is `@Pattern(regexp = "[1-9][0-9]{5}")` with `@ReportAsSingleViolation` and its own message, so the pattern's text never reaches a client. The response records (`SlotView`, `SlotList`, `SlotReservation`) copy what the app needs from `SlotBook`'s records and format times with `LocalTime.toString()`, which gives `18:00`.

#### The two operations

```java title="DeliverySlotController.java"
@GetMapping("/delivery-slots")
SlotList listDeliverySlots(
        @PathVariable @Pattern(regexp = STORE_CODE, message = STORE_CODE_MESSAGE) String storeCode,
        @RequestParam @PinCode String pinCode) {
    return new SlotList(storeCode, pinCode, this.book.slotsToday(storeCode, pinCode).stream().map(SlotView::of).toList());
}

@PostMapping("/slot-reservations")
ResponseEntity<SlotReservation> reserveDeliverySlot(
        @PathVariable @Pattern(regexp = STORE_CODE, message = STORE_CODE_MESSAGE) String storeCode,
        @Valid @RequestBody SlotReservationRequest request) {
    SlotBook.Reservation reservation = this.book.reserve(storeCode, request.slotId(), request.orderId(),
            request.deliverTo().line1(), request.deliverTo().pinCode());
    URI location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}")
            .buildAndExpand(reservation.reservationId()).toUri();
    return ResponseEntity.created(location).body(SlotReservation.of(reservation));
}
```

The controller holds no rules: `SlotBook` decides, in the order the specification implies (store, slot, address, capacity), and the controller only translates between HTTP and the domain.

#### One problem type per failure

Each `SlotBook` exception gets a handler, for example:

```java title="ApiErrors.java (a business rule)"
@ExceptionHandler
ProblemDetail deliveryNotAvailable(DeliveryNotAvailableException e) {
    ProblemDetail problem = Problems.problem(HttpStatus.UNPROCESSABLE_CONTENT, "delivery-not-available",
            "Delivery not available", "Store " + e.storeCode() + " does not deliver to PIN code " + e.pinCode());
    problem.setProperty("storeCode", e.storeCode());
    problem.setProperty("pinCode", e.pinCode());
    return problem;
}
```

`560102` is a well-formed PIN code; the request breaks a business rule that depends on data, so it is `422` with the facts the app needs to explain it. A full slot is `409`: the request conflicts with the current state, and the same request may succeed for another slot. Spring's own exceptions come through `ResponseEntityExceptionHandler`: the solution overrides `handleMethodArgumentNotValid`, `handleHandlerMethodValidationException`, `handleMissingServletRequestParameter` (the "is required" entry) and `handleHttpMessageNotReadable` (`malformed-body`), and builds every validation problem in one method, so the `detail` texts and the sort order cannot drift apart.

The trap of guidance 4 is in `handleHandlerMethodValidationException`:

```java title="ApiErrors.java (body errors inside method validation)"
for (ParameterValidationResult result : ex.getParameterValidationResults()) {
    if (result instanceof ParameterErrors errors) {   // the @Valid body, validated in the same step
        fields.addAll(fields(errors.getFieldErrors()));
        continue;
    }
    for (MessageSourceResolvable error : result.getResolvableErrors()) {
        parameters.add(new InvalidParameter(String.valueOf(result.getMethodParameter().getParameterName()),
                String.valueOf(error.getDefaultMessage())));
    }
}
```

#### instance, for every problem

`ProblemConfig` keeps `renderUnhandledExceptions(true)` and adds an `ErrorResponse.Interceptor` whose `handleError(detail, errorResponse, request)` sets `instance` to `urn:rasoirush:correlation:{id}` when the header matches `[A-Za-z0-9-]{8,64}`. Because the interceptor runs for every `ErrorResponse`, the `404` of an unknown store and the `400` of a missing parameter carry it too, as `everyProblemCarriesTheGatewaysCorrelationIdAsInstance` checks.

#### The result, by hand

Recorded with the model solution on a free port (43743; `./mvnw spring-boot:run` uses 8083): Meera's slots at Gachibowli, a reservation, and Rohan's PIN code asked at the wrong store.

```console
$ curl -s 'localhost:8083/stores/HYD-GACHI/delivery-slots?pinCode=500032'
{"storeCode":"HYD-GACHI","pinCode":"500032","slots":[{"slotId":"HYD-GACHI-1800","start":"18:00","end":"18:30","available":3},{"slotId":"HYD-GACHI-1830","start":"18:30","end":"19:00","available":3},{"slotId":"HYD-GACHI-1900","start":"19:00","end":"19:30","available":3},{"slotId":"HYD-GACHI-1930","start":"19:30","end":"20:00","available":3},{"slotId":"HYD-GACHI-2000","start":"20:00","end":"20:30","available":3},{"slotId":"HYD-GACHI-2030","start":"20:30","end":"21:00","available":3}]}
$ curl -s -i -H 'Content-Type: application/json' -d '{"slotId":"HYD-GACHI-1930","orderId":"RR-HYD-2027-000123","deliverTo":{"line1":"Flat 12, Gachibowli","pinCode":"500032"}}' localhost:8083/stores/HYD-GACHI/slot-reservations | tr -d '\r' | grep -E '^HTTP|^Location|^\{'
HTTP/1.1 201 
Location: http://localhost:43743/stores/HYD-GACHI/slot-reservations/SR-000001
{"reservationId":"SR-000001","storeCode":"HYD-GACHI","slotId":"HYD-GACHI-1930","orderId":"RR-HYD-2027-000123","start":"19:30","end":"20:00"}
$ curl -s -H 'X-Correlation-Id: c-7f3a9c21-hsr' 'localhost:8083/stores/HYD-GACHI/delivery-slots?pinCode=560102'
{"detail":"Store HYD-GACHI does not deliver to PIN code 560102","instance":"urn:rasoirush:correlation:c-7f3a9c21-hsr","status":422,"title":"Delivery not available","type":"https://api.rasoirush.in/problems/delivery-not-available","storeCode":"HYD-GACHI","pinCode":"560102"}
```

In production you would generate the interfaces and models from `openapi.yaml` with OpenAPI Generator's `spring` generator instead of writing the records by hand, so that the code cannot drift from the contract (lesson 4.7); the acceptance tests would stay, because a generated interface checks shapes, not behaviour.

</details>

## Clean up

This practical starts no containers. `./mvnw -q clean` in `starter/` removes the build output (`target/`).
