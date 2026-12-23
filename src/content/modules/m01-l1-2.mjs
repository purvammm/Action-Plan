// Lesson 1.2 · Records, sealed types and pattern matching
export default {
  id: 'l1-2',
  num: '1.2',
  title: 'Records, sealed types and pattern matching',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l1-1'],
  simple:
    'A record is a class that only carries data, and Java writes its constructor, accessors, `equals`, `hashCode` and `toString` for you. A sealed interface lists every class allowed to implement it, so the compiler knows the complete set. Pattern matching in `switch` then takes such a value apart and checks that you handled every case.',
  analogy: {
    text:
      'A sealed order state is like the fixed set of stamps a Rasoi Rush dark store uses on an order slip: Placed, Packed, Out for delivery, Delivered, Cancelled. Nobody can invent a new stamp at the counter, so a checklist that covers those five covers every slip. A record is the slip itself: once filled in, it is not edited, and two slips with the same details are the same order.',
    limit:
      'Unlike a rubber stamp, a record can carry rich data and validation logic, and the "fixed set" is enforced by the compiler rather than by store policy.',
  },
  how: `#### Records: value objects without boilerplate

\`record Money(BigDecimal rupees) {}\` declares a final class with a private final field, a canonical constructor, an accessor \`rupees()\`, and \`equals\`, \`hashCode\` and \`toString\` based on all components. Records cannot extend another class (they already extend \`java.lang.Record\`) and cannot declare extra instance fields, but they can implement interfaces and have static members and methods.

Validation goes in a **compact constructor**: a constructor without a parameter list that runs before the fields are assigned and may reassign the parameters. That is how a \`Money\` record rejects negative amounts and normalises the scale to two decimal places, so every \`Money\` in the system is valid by construction.

Records are shallowly immutable: a \`record Basket(List<OrderLine> lines)\` can still be mutated through the list unless you copy it with \`List.copyOf(lines)\` in the compact constructor. Use records for DTOs, value objects (\`Money\`, \`Sku\`, \`OrderId\`), events and keys in maps (lesson 1.3). Do not use them as JPA entities: entities need a no-argument constructor, mutable state and identity-based equality (lesson 6.2).

#### Sealed types: a closed hierarchy

\`sealed interface OrderState permits Placed, Packed, OutForDelivery, Delivered, Cancelled {}\` says exactly which types may implement it. Each permitted subtype must be \`final\` (records are), \`sealed\` itself, or explicitly \`non-sealed\` to reopen that branch. Permitted subtypes must be in the same module, or in the same package if you are not using modules; if they are in the same file, the \`permits\` clause can be omitted.

A sealed hierarchy models "one of these, and nothing else": order states, payment outcomes (\`Captured\`, \`Declined\`, \`Pending\`), or the result of a call that can fail. It is the Java equivalent of an algebraic data type, and it replaces the old "enum plus a pile of nullable fields" pattern.

#### Pattern matching in \`switch\`

Java 21 finalised pattern matching for \`switch\` and record patterns. A *type pattern* (\`case Packed p\`) tests the type and binds a variable. A *record pattern* (\`case Packed(var id, var store)\`) also deconstructs the record into its components, and patterns nest. A *guard* (\`when eta.toMinutes() > 20\`) adds a condition; cases are tried top to bottom, so a guarded case must come before the unguarded case for the same type, or the compiler reports it as dominated. The **unnamed variable** \`_\` (final in Java 22) marks a component you do not need.

{{diagram:l1-2-switch}}

#### Exhaustiveness: the compiler as a reviewer

When the selector's type is sealed, a \`switch\` expression with a case for every permitted subtype is *exhaustive* and needs no \`default\`. This is the main reason to combine the three features: add \`Returned\` to the sealed interface, and every switch that does not handle it stops compiling, as the second example shows. A \`default\` branch would silently swallow the new state instead. At run time, if a class file is compiled separately and a new subtype appears anyway, the switch throws \`MatchException\`.

| Old Java 8 style | Java 25 style | What you gain |
|---|---|---|
| \`if (s instanceof Packed) { Packed p = (Packed) s; ... }\` | \`if (s instanceof Packed p)\` or \`case Packed p\` | No cast, no repeated type name |
| Visitor pattern over a class hierarchy | Sealed interface plus \`switch\` | Operations live where they are used; still type-safe |
| \`enum State\` plus nullable fields for extra data | Sealed interface of records | Each state carries exactly its own data |
| \`default -> throw new IllegalStateException()\` | No \`default\`; exhaustive switch | Missing cases are compile errors |

Primitive types in patterns (\`case int m when m <= 20\`) are a preview feature: Preview in JDK 27 (JEP 532), shown in lesson 1.1 with \`java --enable-preview --source 27 PrimitivePatterns.java\`.`,
  diagrams: [
    {
      id: 'l1-2-switch',
      type: 'flow',
      title: 'A sealed OrderState and an exhaustive switch',
      desc:
        'A sealed interface OrderState permits five records: Placed, Packed, OutForDelivery, Delivered and Cancelled. A switch expression over OrderState has one case per record; OutForDelivery has two cases, a guarded one for late deliveries first and a plain one after it. Because the interface is sealed and every record is covered, the switch needs no default branch.',
      cols: 5,
      rows: 2,
      cellW: 130,
      nodes: [
        { id: 'os', label: 'sealed OrderState', kind: 'state', at: [2, 0] },
        { id: 'pl', label: 'Placed', sub: '(orderId)', kind: 'box', at: [0, 1] },
        { id: 'pk', label: 'Packed', sub: '(orderId, store)', kind: 'box', at: [1, 1] },
        { id: 'od', label: 'OutForDelivery', sub: 'two cases: when late, then any', kind: 'service', at: [2, 1] },
        { id: 'dl', label: 'Delivered', sub: '(orderId, took)', kind: 'box', at: [3, 1] },
        { id: 'cn', label: 'Cancelled', sub: '(orderId, reason)', kind: 'box', at: [4, 1] },
      ],
      edges: [
        { from: 'os', to: 'pl', style: 'line' },
        { from: 'os', to: 'pk', style: 'line' },
        { from: 'os', to: 'od', style: 'line' },
        { from: 'os', to: 'dl', style: 'line' },
        { from: 'os', to: 'cn', style: 'line' },
      ],
    },
  ],
  example: {
    intro:
      'The first program models a Rasoi Rush order with a sealed interface of records and describes each state with one exhaustive `switch`, including a guard and an unnamed pattern. It also shows value-based equality and the compact constructor rejecting a negative amount. The second shows the compiler catching a state that a switch forgot.',
    tabs: [
      { label: 'Sealed states and record patterns', example: 'm01/l1-2/order-state' },
      { label: 'A missing case', example: 'm01/l1-2/exhaustive' },
    ],
    after:
      'In the first run, the late delivery (26 minutes) hit the guarded case and the on-time one fell through to the plain `OutForDelivery` case, because cases are tried in order. `new Placed("A").equals(new Placed("A"))` printed `true`, and `Money` normalised `30` to `30.00` before refusing `-1`. In the second run the build failed at the `switch`, not in production: that is the point of sealing the hierarchy.',
  },
  tryIt: [
    {
      id: 'l1-2-t1',
      type: 'predict',
      prompt: 'What does `describe(new OutForDelivery("RR-HYD-2027-000789", "Sana", Duration.ofMinutes(20)))` return with the switch from the example?',
      code: `case OutForDelivery(var id, var rider, var eta) when eta.toMinutes() > 20 ->
        id + ": with " + rider + ", running late (" + eta.toMinutes() + " min)";
case OutForDelivery(var id, var rider, _) -> id + ": with " + rider;`,
      options: [
        { text: '`RR-HYD-2027-000789: with Sana, running late (20 min)`', correct: false, why: 'The guard is `> 20`, and 20 is not greater than 20, so the guarded case does not match.' },
        { text: '`RR-HYD-2027-000789: with Sana`', correct: true, why: 'Right. The guard fails, so the next case for the same record type matches.' },
        { text: 'It does not compile, because two cases match the same type.', correct: false, why: 'Two cases for the same type are fine when the first is guarded; the unguarded one must come second.' },
        { text: 'It throws `MatchException`.', correct: false, why: 'The unguarded case catches every remaining `OutForDelivery`, so the switch is exhaustive.' },
      ],
    },
    {
      id: 'l1-2-t2',
      type: 'fixbug',
      prompt: 'This record is meant to be immutable, yet the basket total changes after it was created. Click the line that lets that happen.',
      code: `record Basket(String customer, List<OrderLine> lines) {
    Basket {
        Objects.requireNonNull(customer);
        if (lines.isEmpty()) throw new IllegalArgumentException("empty basket");
    }
    BigDecimal total() {
        return lines.stream().map(OrderLine::amount).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}`,
      bugLines: [4],
      fix: 'Copy the list in the compact constructor: add `lines = List.copyOf(lines);` after the checks. `List.copyOf` returns an unmodifiable copy, so changes to the caller\'s list no longer leak in.',
      why: 'Records are only shallowly immutable: the field is final, but it still points at the caller\'s mutable `ArrayList`. The compact constructor is where you take a defensive copy.',
    },
    {
      id: 'l1-2-t3',
      type: 'fill',
      prompt: 'Complete the declaration so that only these two records may implement `PaymentResult`, and the switch below needs no `default`.',
      code: `___ interface PaymentResult ___ Captured, Declined {}
record Captured(String upiRef) implements PaymentResult {}
record Declined(String reason) implements PaymentResult {}`,
      blanks: [['sealed'], ['permits']],
      why: '`sealed` closes the hierarchy and `permits` lists the allowed subtypes, which makes a `switch` with one case per record exhaustive.',
    },
  ],
  mistakes: [
    { mistake: 'Adding `default -> throw new IllegalStateException()` to a switch over a sealed type "to be safe".', fix: 'Leave `default` out. Without it, adding a new subtype breaks the build at every switch that must handle it; with it, the gap only shows up at run time.' },
    { mistake: 'Assuming a record with a `List` component is immutable.', fix: 'Copy collections in the compact constructor with `List.copyOf`, `Set.copyOf` or `Map.copyOf`.' },
    { mistake: 'Putting a guarded case after the unguarded case of the same type.', fix: 'Order cases from most to least specific. The compiler rejects a case that an earlier case dominates.' },
    { mistake: 'Using records as JPA entities.', fix: 'Use records for DTOs, value objects and events. Entities need a no-argument constructor, mutable state and identity-based equality (lesson 6.2).' },
    { mistake: 'Writing validation in a separate `validate()` method that callers may forget.', fix: 'Validate in the compact constructor, so an invalid record cannot exist.' },
  ],
  production:
    'In services, records carry most of the data that crosses boundaries: request and response DTOs in Spring MVC (Jackson 3 serialises records out of the box), Kafka event payloads such as `OrderPlaced`, configuration properties (`@ConfigurationProperties` records, lesson 2.3), and query projections (lesson 6.3). Sealed hierarchies model outcomes that callers must handle: a payment adapter returning `Captured`, `Declined` or `Pending` forces every caller to decide what to do with a pending UPI payment, which is exactly the case that causes double charges later (lesson 11.5). Two cautions. First, when a sealed type is serialised as JSON, you need an explicit type field (`@JsonTypeInfo`) and a versioning plan, because consumers on older code will not know new subtypes. Second, exhaustive switches are a compile-time guarantee only within one build: a library that adds a subtype can still surprise a service compiled against the old version, at which point the switch throws `MatchException`.',
  deeper:
    'Record patterns call the accessors, so a record that overrides an accessor (for example to return a copy) is deconstructed through that override. Patterns nest: `case OutForDelivery(var id, Rider(var name, _), var eta)` matches and deconstructs in one step. Generic records infer type arguments in patterns (`case Box(var value)` on a `Box<String>` binds a `String`). Exhaustiveness also works for enums and for nested sealed hierarchies: the compiler checks that every leaf is covered. Since JDK 21, `case null` lets a switch handle null explicitly; without it, a null selector still throws `NullPointerException`. The sealed `permits` list is recorded in the class file (`PermittedSubclasses`), and `Class.getPermittedSubclasses()` returns it, which frameworks use to build polymorphic JSON mappings.',
  interview: {
    answer:
      'I combine them to model a closed set of alternatives that carry data, like an order\'s state or a payment result. Each state is a record, so it is an immutable value with equals, hashCode and toString generated, and validation lives in the compact constructor. The sealed interface lists the permitted records, so the compiler knows the full set. Then a switch with record patterns deconstructs each case, with guards for conditions, and needs no default: if someone adds a new state, every switch that does not handle it stops compiling. That replaces the visitor pattern and the old enum-plus-nullable-fields style, and it turns a whole class of production bugs into compile errors.',
    followUps: [
      { q: 'Why not just use an enum?', a: 'An enum constant cannot carry different data per value without nullable fields. A sealed interface of records lets `Packed` carry a store and `Cancelled` a reason, and still gives exhaustive switches.' },
      { q: 'Are records immutable?', a: 'Shallowly: the fields are final, but a mutable component such as a `List` can still change. Copy it with `List.copyOf` in the compact constructor.' },
    ],
  },
  recall: {
    line: 'Records = immutable data with generated members and compact-constructor validation; sealed = closed set of subtypes; switch with record patterns + guards = exhaustive, no default.',
    cards: [
      { front: 'Where do you validate the components of a record?', back: 'In the compact constructor (`Money { if (rupees.signum() < 0) throw ...; }`), which runs before the fields are assigned and can normalise values.' },
      { front: 'Why should a switch over a sealed type have no `default` branch?', back: 'Without `default` the switch is checked for exhaustiveness: adding a new permitted subtype makes it fail to compile instead of silently falling into `default`.' },
      { front: 'In what order must a guarded case and an unguarded case for the same record type appear?', back: 'The guarded case first. Cases are tried top to bottom, and an unguarded case would dominate the guarded one, which the compiler rejects.' },
    ],
  },
  quick: [
    {
      id: 'l1-2-q1',
      type: 'single',
      prompt: 'Which of these may a record declare?',
      options: [
        { text: 'An additional private instance field', correct: false, why: 'Records cannot declare instance fields beyond their components.' },
        { text: 'A static factory method and an instance method', correct: true, why: 'Records can have static members and instance methods, and implement interfaces.' },
        { text: '`extends AbstractOrder`', correct: false, why: 'A record implicitly extends `java.lang.Record`, so it cannot extend another class.' },
        { text: 'A non-final component field that a setter changes', correct: false, why: 'Component fields are always private and final.' },
      ],
    },
    {
      id: 'l1-2-q2',
      type: 'multi',
      prompt: 'A permitted subtype of a sealed interface must be one of the following. Select all that apply.',
      options: [
        { text: '`final` (records and enums are implicitly final)', correct: true, why: 'Final closes that branch.' },
        { text: '`sealed`, with its own `permits` list', correct: true, why: 'A sealed subtype extends the closed hierarchy one more level.' },
        { text: '`non-sealed`, which reopens that branch for any subclass', correct: true, why: 'Allowed, but it gives up exhaustiveness for that branch.' },
        { text: '`abstract` with no other modifier', correct: false, why: 'An abstract class must still say `sealed` or `non-sealed`; abstract alone is not enough.' },
      ],
    },
    {
      id: 'l1-2-q3',
      type: 'short',
      prompt: 'Which character do you write in a record pattern for a component you do not need, as in `case OutForDelivery(var id, var rider, ...)`?',
      accept: ['_', 'underscore', '/^_$/'],
      answer: '`_`, the unnamed variable (final since Java 22).',
      why: 'The unnamed pattern `_` says "match anything here, I will not use it", which keeps the case readable and avoids unused variables.',
    },
  ],
  refs: [
    { title: 'Java Language Specification (SE 25), 8.10 Record Classes', url: 'https://docs.oracle.com/javase/specs/jls/se25/html/jls-8.html#jls-8.10' },
    { title: 'JEP 440: Record Patterns and JEP 441: Pattern Matching for switch', url: 'https://openjdk.org/jeps/441' },
    { title: 'JEP 409: Sealed Classes', url: 'https://openjdk.org/jeps/409' },
  ],
};
