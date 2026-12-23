// Lesson 1.5 · Exceptions, time and money
export default {
  id: 'l1-5',
  num: '1.5',
  title: 'Exceptions, time and money',
  minutes: 55,
  label: 'Core',
  prereqs: ['l1-2'],
  simple:
    'Three things go wrong in almost every business system: errors handled in the wrong place, times stored in the wrong zone, and money stored as floating-point numbers. Java has precise tools for each: exceptions with try-with-resources, `Instant` and `ZonedDateTime` with an injected `Clock`, and `BigDecimal` with an explicit rounding mode.',
  analogy: {
    text:
      'Money in `double` is like a kirana shop scale that rounds every item to the nearest few grams and never tells you: each sale looks right, but after a day of sales the till and the stock book disagree. `BigDecimal` is the shopkeeper\'s ledger in paise, written by hand, where every rounding decision is a rule you can point to.',
    limit:
      'A paper ledger is slow; `BigDecimal` is slower than `double` too, but only by microseconds, which never matters next to a database call.',
  },
  how: `#### Checked vs unchecked exceptions

A *checked* exception (a subclass of \`Exception\` that is not a \`RuntimeException\`) must be caught or declared with \`throws\`; an *unchecked* one (\`RuntimeException\` and \`Error\`) need not be. The useful rule: throw checked exceptions only for recoverable conditions the immediate caller can act on, and unchecked ones for programming errors and failures that should travel up to a central handler. Modern Spring code is almost entirely unchecked: \`DataAccessException\`, \`ResponseStatusException\` and your own \`OrderNotFound extends RuntimeException\`, mapped to HTTP responses in one place (\`@RestControllerAdvice\`, lesson 4.4). Spring's \`@Transactional\` also rolls back on unchecked exceptions only, unless you configure otherwise (lesson 6.5).

Handling rules that survive code review: catch where you can do something (retry, fall back, add context), otherwise let it propagate; when you wrap, pass the cause (\`new PaymentFailed("UPI declined", e)\`) so the stack trace keeps the root; never swallow (\`catch (Exception e) {}\`); and log an exception once, where it is handled, not at every layer.

#### try-with-resources

Anything that implements \`AutoCloseable\` (a JDBC \`Connection\`, a file, an \`ExecutorService\` since JDK 19) can be declared in \`try (var c = ...)\`. It is closed automatically in reverse order, even when the body throws. If both the body and \`close()\` throw, the body's exception wins and the close failure is attached with \`getSuppressed()\`, so no error is lost. This replaces the error-prone \`finally { if (c != null) c.close(); }\`.

#### Time: Instant, ZonedDateTime and an injected Clock

| Type | Meaning | Use it for |
|---|---|---|
| \`Instant\` | A point on the global timeline (UTC) | Timestamps you store and compare: \`placedAt\`, \`deliveredAt\` |
| \`ZonedDateTime\` | An instant viewed in a time zone with its rules (\`Asia/Kolkata\`) | Showing a time to a person, "9 pm in the store's city" |
| \`OffsetDateTime\` | An instant with a fixed offset (\`+05:30\`) | JSON and database columns with an offset |
| \`LocalDate\` / \`LocalTime\` | A date or time with no zone | Birthdays, a store's opening hour "07:00 local" |
| \`Duration\` / \`Period\` | Time-based amount (minutes) / date-based amount (days, months) | SLA checks, subscription lengths |

Store instants (PostgreSQL \`timestamptz\`, lesson 5.1) and convert to a zone only at the edges. India has one zone without daylight saving, which hides bugs that appear the day the service runs for Amsterdam, where clocks jump twice a year.

Code that asks "is this order late?" depends on *now*. If it calls \`Instant.now()\` directly, the test must wait or be flaky. Inject a \`java.time.Clock\` instead: production passes \`Clock.systemUTC()\`, tests pass \`Clock.fixed(...)\` or \`Clock.offset(...)\`, as the example does. Spring makes this a one-line bean.

#### Money: BigDecimal with an explicit scale and rounding

\`double\` stores binary fractions, so 0.1 has no exact representation and errors accumulate. \`BigDecimal\` stores an unscaled integer and a scale (\`30.00\` is 3000 with scale 2), so decimal amounts are exact. The rules:

1. Create from strings or integers: \`new BigDecimal("30.00")\` or \`BigDecimal.valueOf(3000, 2)\`, never \`new BigDecimal(0.1)\`, which captures the binary error exactly.
2. Compare with \`compareTo\`, not \`equals\`: \`30.0\` and \`30.00\` are equal in value but have different scales, so \`equals\` returns \`false\`. That also makes \`BigDecimal\` a poor \`HashMap\` key unless you normalise the scale.
3. Every division needs a scale and a \`RoundingMode\`; otherwise \`100 / 3\` throws \`ArithmeticException\`.
4. Choose the rounding mode deliberately. \`HALF_UP\` is "school rounding". \`HALF_EVEN\` ("banker's rounding") rounds ties to the even digit, so over many transactions the rounding errors cancel instead of drifting upwards: \`1.005\` becomes \`1.00\` but \`1.015\` becomes \`1.02\`. The tax rules of a real jurisdiction decide which mode applies; in this course tax rates are illustrative configuration.
5. Round at defined points (per line, or per invoice, as the business rule says) and keep the full precision in between. In the database, use \`numeric(12,2)\` rupees or \`bigint\` paise (lesson 5.1).

#### Immutability

\`BigDecimal\`, \`Instant\`, \`String\` and records are immutable: operations return new objects. \`total.add(tax)\` does not change \`total\`; forgetting to use the result is a classic bug. Immutable values are safe to share between threads without locks (lesson 1.6) and safe as map keys (lesson 1.3).`,
  diagrams: [
    {
      id: 'l1-5-time',
      type: 'flow',
      title: 'Store instants, convert at the edges',
      desc:
        'An order is placed at an Instant in UTC, which is stored in a timestamptz column and published in events. At the edges it is converted to a ZonedDateTime for display: 23:55 in Asia/Kolkata for Ananya in Pune and 19:25 in Europe/Amsterdam. Business rules such as the 20-minute promise compare Instants from an injected Clock.',
      cols: 4,
      rows: 2,
      nodes: [
        { id: 'api', label: 'API request', sub: 'JSON with offset', kind: 'actor', at: [0, 0] },
        { id: 'inst', label: 'Instant (UTC)', sub: '2027-03-14T18:25:00Z', kind: 'service', at: [1, 0] },
        { id: 'db', label: 'timestamptz', sub: 'orders.placed_at', kind: 'store', at: [2, 0] },
        { id: 'clock', label: 'Injected Clock', sub: 'late after 20 min?', kind: 'box', at: [1, 1] },
        { id: 'pune', label: 'Asia/Kolkata', sub: '23:55 +05:30', kind: 'note', at: [3, 0] },
        { id: 'ams', label: 'Europe/Amsterdam', sub: '19:25 +01:00', kind: 'note', at: [3, 1] },
      ],
      edges: [
        { from: 'api', to: 'inst', label: 'parse', style: 'call' },
        { from: 'inst', to: 'db', label: 'store', style: 'call' },
        { from: 'clock', to: 'inst', label: 'compare', style: 'line' },
        { from: 'db', to: 'pune', label: 'display', style: 'call' },
        { from: 'db', to: 'ams', label: 'display', style: 'call' },
      ],
    },
  ],
  example: {
    intro: 'One program, five facts you can verify: binary floating point, `BigDecimal` equality, three rounding modes on an illustrative 5% tax, one instant in two zones, and an injected clock that makes "is it late?" testable.',
    tabs: [{ label: 'Money and time', example: 'm01/l1-5/money-time' }],
    after:
      'Look at the rounding lines. The raw tax is `1.5050`: `HALF_UP` gives `1.51`, `HALF_EVEN` gives `1.50`, and the next line shows why `HALF_EVEN` is fair over many sales (`1.005` rounds down to the even `1.00`, `1.015` rounds up to `1.02`). The same instant prints as 23:55 in Pune and 19:25 in Amsterdam, and the delivery check flips from late to on time when the fixed clock moves two minutes, with no sleeping in the test.',
  },
  tryIt: [
    {
      id: 'l1-5-t1',
      type: 'predict',
      prompt: 'What does this print?',
      code: `BigDecimal a = new BigDecimal("30.0");
BigDecimal b = new BigDecimal("30.00");
Set<BigDecimal> prices = new HashSet<>(List.of(a, b));
System.out.println(a.compareTo(b) + " " + a.equals(b) + " " + prices.size());`,
      options: [
        { text: '`0 true 1`', correct: false, why: '`equals` also compares the scale (1 vs 2), so it is false.' },
        { text: '`0 false 2`', correct: true, why: 'Right. Same value, different scale: `compareTo` says equal, `equals` and therefore `HashSet` treat them as different.' },
        { text: '`1 false 2`', correct: false, why: '`compareTo` compares the numeric value, which is the same, so it returns 0.' },
        { text: '`0 false 1`', correct: false, why: 'A `HashSet` uses `equals` and `hashCode`, which differ here, so both stay.' },
      ],
    },
    {
      id: 'l1-5-t2',
      type: 'fixbug',
      prompt: 'This method computes the delivery fee for an order. Click the line that is a bug waiting to happen in a test.',
      code: `BigDecimal deliveryFee(Order order) {
    if (order.subtotal().compareTo(new BigDecimal("199.00")) >= 0) return BigDecimal.ZERO;
    boolean peak = LocalTime.now().getHour() >= 19;
    return peak ? new BigDecimal("35.00") : new BigDecimal("25.00");
}`,
      bugLines: [3],
      fix: 'Inject a `Clock` and use `LocalTime.now(clock)` (with the store\'s zone): `LocalTime.now(clock.withZone(store.zone())).getHour() >= 19`. Tests then pass a fixed clock at 18:59 and 19:00.',
      why: '`LocalTime.now()` reads the system clock in the server\'s default zone, so the result depends on when and where the test runs: a test passes at 10 am and fails at 8 pm, and a UTC server computes Pune\'s peak hour wrong.',
    },
    {
      id: 'l1-5-t3',
      type: 'fill',
      prompt: 'Split ₹100.00 into three equal shares with two decimal places and banker\'s rounding.',
      code: 'BigDecimal share = new BigDecimal("100.00").divide(BigDecimal.valueOf(3), ___, RoundingMode.___);',
      blanks: [['2'], ['HALF_EVEN']],
      why: 'Division needs a scale and a rounding mode, or it throws for non-terminating results. Note that three shares of 33.33 sum to 99.99: real systems assign the leftover paisa to one share explicitly.',
    },
  ],
  mistakes: [
    { mistake: 'Storing or calculating money in `double` or `float`.', fix: 'Use `BigDecimal` created from strings or integers, or `long` paise. Round only at defined points with an explicit `RoundingMode`.' },
    { mistake: 'Comparing amounts with `equals` (`30.0` vs `30.00` is `false`).', fix: 'Use `compareTo(...) == 0`, or normalise the scale with `setScale(2, HALF_EVEN)` before using `equals` or a hash key.' },
    { mistake: 'Calling `Instant.now()` or `LocalDateTime.now()` inside business logic.', fix: 'Inject a `Clock` and call `Instant.now(clock)`. Tests use `Clock.fixed` and `Clock.offset`.' },
    { mistake: 'Storing `LocalDateTime` for events, losing the zone.', fix: 'Store `Instant` (`timestamptz`); convert to the user\'s or store\'s zone only for display.' },
    { mistake: 'Catching `Exception`, logging it and carrying on, at every layer.', fix: 'Catch where you can act; otherwise let it propagate to one central handler that logs once and maps it to a response.' },
  ],
  production:
    'These three topics generate a surprising share of incidents. Rounding: a payment provider that rounds tax per line while your service rounds per invoice will disagree by a paisa on some orders, and reconciliation jobs then flag thousands of "mismatches"; write the rounding rule down, test it with boundary values, and use the same rule everywhere. Time: servers run in UTC, users do not; a "daily" report that runs at midnight UTC covers 05:30 to 05:30 in India, so schedule business jobs in the business zone explicitly (`@Scheduled(cron = "...", zone = "Asia/Kolkata")`). Exceptions: an error swallowed in a Kafka consumer means a lost event; an error logged at five layers floods logs during an incident and hides the root cause. Standard practice is one exception hierarchy per service, unchecked, mapped to RFC 9457 problem details at the edge (lesson 4.4), logged once with a correlation ID (lesson 3.4). Never log the full exception message of a payment failure if it can contain card or UPI details.',
  deeper:
    '`BigDecimal.valueOf(double)` uses the double\'s shortest decimal string (`Double.toString`), so `BigDecimal.valueOf(0.1)` gives `0.1`, unlike `new BigDecimal(0.1)`; it is acceptable for constants but strings are clearer. `MathContext` sets precision (significant digits) rather than scale and is rarely what money code wants. `stripTrailingZeros()` changes the scale and can produce scientific notation in `toString()` (`3E+1`); use `toPlainString()` for output. For time, `ZoneId.of("Asia/Kolkata")` uses the tz database shipped with the JDK, which is updated through JDK updates when governments change rules; `ZoneOffset.of("+05:30")` is fixed forever. The `Clock` abstraction also supports `Clock.tick(...)` to truncate to a unit. try-with-resources works with any effectively final resource declared before the `try` (`try (connection)`), and suppressed exceptions are visible in the stack trace under "Suppressed:".',
  interview: {
    answer:
      'For money I never use double, because binary floating point cannot represent most decimal fractions and errors accumulate. I use BigDecimal built from strings, compare with compareTo because equals also compares the scale, and give every division a scale and a rounding mode; HALF_EVEN, banker\'s rounding, avoids an upward drift over many transactions, although the business rule decides. For time I store Instants, timestamptz in PostgreSQL, and convert to a ZonedDateTime only for display, and I inject a Clock so rules like "late after 20 minutes" are testable with a fixed clock. For exceptions, I use unchecked exceptions for failures that travel to a central handler, keep the cause when wrapping, and log once where the error is handled.',
    followUps: [
      { q: 'Why might `HALF_EVEN` be preferred to `HALF_UP`?', a: 'Ties round to the even digit, so half the ties go down and half go up. Over many amounts the rounding errors cancel instead of adding up in one direction.' },
      { q: 'What happens when both the try block and `close()` throw?', a: 'The body\'s exception propagates and the exception from `close()` is attached to it as a suppressed exception, visible via `getSuppressed()` and in the stack trace.' },
    ],
  },
  recall: {
    line: 'Money: BigDecimal from strings, compareTo not equals, scale + RoundingMode on every divide. Time: store Instant, display ZonedDateTime, inject Clock. Exceptions: catch where you can act, keep the cause, log once.',
    cards: [
      { front: 'Why is `new BigDecimal("30.0").equals(new BigDecimal("30.00"))` false?', back: '`equals` compares the unscaled value and the scale (1 vs 2). Use `compareTo(...) == 0` to compare amounts.' },
      { front: 'How do you make code that depends on the current time testable?', back: 'Inject a `java.time.Clock` and call `Instant.now(clock)`; tests pass `Clock.fixed(...)` or `Clock.offset(...)`.' },
      { front: 'What does try-with-resources do with an exception thrown by `close()` when the body already threw?', back: 'It keeps the body\'s exception as the primary one and adds the close failure as a suppressed exception (`getSuppressed()`).' },
    ],
  },
  quick: [
    {
      id: 'l1-5-q1',
      type: 'single',
      prompt: 'Which type should an `orders.placed_at` timestamp use in Java?',
      options: [
        { text: '`LocalDateTime`', correct: false, why: 'It has no zone or offset, so the same value means different instants on different servers.' },
        { text: '`Instant`', correct: true, why: 'A point on the UTC timeline; it maps to PostgreSQL `timestamptz` and converts to any zone for display.' },
        { text: '`String` in ISO format', correct: false, why: 'Strings lose type safety and make comparison and arithmetic error-prone.' },
        { text: '`long` milliseconds in `double`', correct: false, why: 'Never use floating point for timestamps; and `Instant` gives you a clear API.' },
      ],
    },
    {
      id: 'l1-5-q2',
      type: 'multi',
      prompt: 'Which statements about exceptions in a Spring service are good practice? Select all that apply.',
      options: [
        { text: 'Define domain exceptions as `RuntimeException` subclasses and map them to HTTP responses centrally.', correct: true, why: 'This keeps controllers clean and responses consistent (lesson 4.4).' },
        { text: 'Wrap a low-level exception with a domain exception and pass the original as the cause.', correct: true, why: 'The root cause stays in the stack trace.' },
        { text: 'Log the exception in every layer it passes through.', correct: false, why: 'That produces duplicate logs; log once where it is handled.' },
        { text: 'Catch `Exception` in a Kafka listener and ignore it so the consumer keeps running.', correct: false, why: 'That loses the event; use an error handler with retries and a dead-letter topic (lesson 10.4).' },
      ],
    },
    {
      id: 'l1-5-q3',
      type: 'short',
      prompt: '`new BigDecimal("100").divide(new BigDecimal("3"))` throws which exception class?',
      accept: ['ArithmeticException', 'java.lang.ArithmeticException'],
      answer: '`ArithmeticException` ("Non-terminating decimal expansion; no exact representable decimal result").',
      why: 'Without a scale and a rounding mode, `divide` must return the exact result, which does not exist for 100/3.',
    },
  ],
  refs: [
    { title: 'Java SE 25 API: java.math.BigDecimal', url: 'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/math/BigDecimal.html' },
    { title: 'Java SE 25 API: java.time.Clock', url: 'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/time/Clock.html' },
    { title: 'Java Language Specification (SE 25), 14.20.3 try-with-resources', url: 'https://docs.oracle.com/javase/specs/jls/se25/html/jls-14.html#jls-14.20.3' },
  ],
};
