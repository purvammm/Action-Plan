// Lesson 1.4 · Lambdas, streams and Optional
export default {
  id: 'l1-4',
  num: '1.4',
  title: 'Lambdas, streams and Optional',
  minutes: 55,
  label: 'Core',
  prereqs: ['l1-3'],
  simple:
    'A lambda is a small function you can pass around, and a stream is a pipeline that feeds data through such functions: filter this, transform that, then collect the result. Nothing in the pipeline runs until a final step asks for a result. `Optional` is a box that may be empty, used as a return type so callers cannot forget the "nothing found" case.',
  analogy: {
    text:
      'A stream pipeline is the packing line in a dark store. You describe the stations first (reject damaged items, weigh, bag, label) and nothing moves until the dispatcher pulls the first bag off the end. Items travel one at a time through every station, so the line can stop the moment the dispatcher has the one bag they wanted.',
    limit:
      'A real packing line keeps running for every item; a stream can stop early (`findFirst`, `limit`) and can also be split across cores (parallel streams), which a single physical line cannot do.',
  },
  how: `#### Lambdas and method references

A lambda implements a *functional interface*, an interface with one abstract method: \`Predicate<Line>\`, \`Function<Line, BigDecimal>\`, \`Supplier<T>\`, \`Consumer<T>\`, \`BinaryOperator<T>\`. Method references are shorter lambdas: \`Line::amount\` (an instance method of the argument), \`BigDecimal::add\` (two arguments), \`TreeMap::new\` (a constructor). Lambdas capture local variables only if they are *effectively final*, which keeps them safe to run later or on another thread.

#### Streams are lazy pipelines

A stream has a source (\`list.stream()\`), zero or more *intermediate operations* (\`filter\`, \`map\`, \`flatMap\`, \`sorted\`, \`distinct\`, \`gather\`) and one *terminal operation* (\`toList\`, \`collect\`, \`reduce\`, \`count\`, \`findFirst\`, \`anyMatch\`). Intermediate operations only build the pipeline. When the terminal operation runs, elements flow through the whole chain one at a time, and short-circuiting operations stop early. In the example, \`peek\` printed one line, not five: \`findFirst\` stopped at the first match. A stream can be consumed only once.

#### Collectors you use every week

| Need | Collector | Watch out |
|---|---|---|
| Group into lists | \`groupingBy(Line::store)\` | Result map is a \`HashMap\`: no order |
| Group and aggregate | \`groupingBy(Line::store, TreeMap::new, reducing(ZERO, Line::amount, BigDecimal::add))\` | Pass a map factory for a sorted result |
| Build a map | \`toMap(Line::sku, Line::qty, Integer::sum)\` | Without the merge function, duplicate keys throw \`IllegalStateException\` |
| Two results in one pass | \`teeing(c1, c2, merger)\` | Both collectors see every element |
| Flatten | \`flatMap(order -> order.lines().stream())\` | Use \`mapMulti\` when you emit 0 or 1 elements per input |
| Count or sum | \`counting()\`, \`summingInt\`, \`reducing\` | Never sum money with \`double\`; reduce \`BigDecimal\` |

#### Gatherers: custom intermediate operations (JDK 24)

Collectors customise the *end* of a pipeline; until JDK 24 there was no way to add your own *intermediate* operation. JEP 485 (final in JDK 24) added \`Stream.gather(Gatherer)\` and ready-made gatherers in \`java.util.stream.Gatherers\`: \`windowFixed(n)\` (batches), \`windowSliding(n)\` (moving windows), \`fold\` and \`scan\` (running state), and \`mapConcurrent(n, fn)\`, which runs a function on virtual threads with at most \`n\` calls in flight and keeps the results in encounter order. That last one is a clean way to call a slow service for each element without unbounded parallelism.

#### Parallel streams: rarely the answer in a service

\`parallelStream()\` splits the work across the common \`ForkJoinPool\`, which has one thread per CPU core minus one and is shared by the whole JVM. It helps for large, CPU-bound, easily split work (summing a big array). In a web service it usually hurts: requests compete for the same few pool threads, blocking I/O inside a parallel stream starves every other user of the pool, and \`forEach\` on a parallel stream runs in no defined order. Prefer virtual threads or \`mapConcurrent\` for I/O fan-out (lesson 1.7).

#### Optional: a return type, not a field

\`Optional<T>\` says "there may be no result". Good use: \`Optional<Product> findBySku(String sku)\`. Then the caller chains \`map\`, \`filter\`, \`orElse\`, \`orElseGet\` (lazy default), \`orElseThrow\` and \`ifPresentOrElse\` instead of checking for \`null\`. The rules: never return \`null\` from a method declared to return \`Optional\`; avoid \`get()\` (use \`orElseThrow()\`, which says what it does); do not use \`Optional\` for fields, method parameters or collections (return an empty list instead); and prefer \`orElseGet(() -> expensive())\` over \`orElse(expensive())\`, because the argument of \`orElse\` is always evaluated.

{{diagram:l1-4-pipeline}}`,
  diagrams: [
    {
      id: 'l1-4-pipeline',
      type: 'layers',
      title: 'A lazy stream pipeline',
      desc:
        'A stream pipeline from top to bottom: the source list of order lines, then intermediate operations peek and filter that only describe work, then the terminal operation findFirst. Elements flow one at a time from the source down through every stage, and findFirst stops the flow as soon as one element reaches it.',
      layers: [
        { label: 'Source: lines.stream()', sub: '5 order lines', kind: 'muted' },
        { label: 'peek(print SKU)', sub: 'intermediate: lazy', kind: 'box' },
        { label: 'filter(qty > 1)', sub: 'intermediate: lazy', kind: 'box' },
        { label: 'findFirst()', sub: 'terminal: pulls elements, stops at the first match', kind: 'accent' },
      ],
      caption: 'Nothing runs until findFirst asks; then elements flow one at a time.',
    },
  ],
  example: {
    intro:
      'Two programs over Rasoi Rush order lines. The first shows the collectors from the table, a `toMap` that fails on duplicate keys, laziness and `Optional`. The second uses the JDK 24 gatherers for batches, moving windows, running totals and bounded concurrent calls.',
    tabs: [
      { label: 'Collectors, laziness, Optional', example: 'm01/l1-4/collectors' },
      { label: 'Gatherers (JDK 24)', example: 'm01/l1-4/gatherers' },
    ],
    after:
      'The output proves the two rules that most often cause bugs: `toMap` without a merge function throws the moment two lines share a SKU ("Duplicate key RR-SKU-0042"), and a pipeline does nothing until its terminal operation runs ("pipeline built, nothing inspected yet", then one `inspecting` line). `mapConcurrent` returned its results in the original order even though the calls ran concurrently.',
  },
  tryIt: [
    {
      id: 'l1-4-t1',
      type: 'predict',
      prompt: 'How many lines does this print?',
      code: `List.of("RR-SKU-0042", "RR-SKU-0107", "RR-SKU-0311").stream()
    .peek(s -> System.out.println("saw " + s))
    .map(String::length);`,
      options: [
        { text: 'Three: one `saw` line per SKU', correct: false, why: 'There is no terminal operation, so the pipeline never runs.' },
        { text: 'None', correct: true, why: 'Right. `peek` and `map` are intermediate operations; without a terminal operation such as `toList()` nothing flows.' },
        { text: 'One: streams always process the first element', correct: false, why: 'Streams process nothing at all until a terminal operation pulls elements.' },
        { text: 'It does not compile: the result is unused', correct: false, why: 'Discarding the stream compiles; it is just a pipeline that is never run.' },
      ],
    },
    {
      id: 'l1-4-t2',
      type: 'fill',
      prompt: 'Complete the collector so that duplicate SKUs add their quantities instead of throwing.',
      code: 'Map<String, Integer> units = lines.stream().collect(Collectors.toMap(Line::sku, Line::qty, ___));',
      blanks: [['Integer::sum', '(a, b) -> a + b', '(a,b)->a+b', 'Integer :: sum']],
      why: 'The third argument of `toMap` is the merge function, called with the existing and the new value when a key repeats. `Integer::sum` adds them.',
    },
    {
      id: 'l1-4-t3',
      type: 'fixbug',
      prompt: 'This method is called on every request. Click the line that does expensive work even when the cache already has the product.',
      code: `Product product(String sku) {
    return cache.get(sku)
            .map(this::withFreshPrice)
            .orElse(repository.loadFromDatabase(sku));
}`,
      bugLines: [4],
      fix: 'Use `.orElseGet(() -> repository.loadFromDatabase(sku))`. The supplier runs only when the `Optional` is empty.',
      why: 'Java evaluates method arguments before the call, so the argument of `orElse` (a database query here) runs every time, even when the value is present.',
    },
  ],
  mistakes: [
    { mistake: 'Calling `Collectors.toMap(k, v)` on data that can contain duplicate keys.', fix: 'Pass a merge function (`Integer::sum`, `(a, b) -> b`) and a map factory if order matters.' },
    { mistake: 'Using `parallelStream()` in request-handling code to "make it faster".', fix: 'Measure first. For I/O fan-out use virtual threads or `Gatherers.mapConcurrent`; parallel streams share one small pool across the JVM.' },
    { mistake: 'Calling `optional.get()` or `isPresent()` followed by `get()`.', fix: 'Use `orElseThrow()`, `orElseGet`, `map` or `ifPresentOrElse`, which make the empty case explicit.' },
    { mistake: 'Declaring fields or parameters as `Optional<T>`.', fix: 'Use `Optional` as a return type only. For a field, allow null or use a default; for a parameter, overload the method.' },
    { mistake: 'Side effects inside `map` or `filter`, such as adding to an outside list.', fix: 'Return results with a collector (`toList()`, `groupingBy`). Side effects in intermediate operations break with laziness and parallelism.' },
  ],
  production:
    'Streams make reporting and mapping code shorter and clearer, but in a service the cost model matters. Each stage allocates lambdas and sometimes boxes primitives; for hot paths processing millions of elements, a plain loop over an array or `mapToInt` avoids boxing. Debugging stream code in production stack traces is harder, so keep pipelines short and name complex lambdas as methods (`this::isDeliverable`). Grouping and sorting large result sets in memory is a common cause of high heap use: let PostgreSQL do the `GROUP BY` and `ORDER BY` (lesson 5.1) and stream only what the response needs. Two Spring-specific notes: a repository method can return `Stream<Order>` for large exports, but it must be consumed inside a transaction and closed (try-with-resources), or the JDBC cursor leaks (lesson 6.4); and `Optional` is the idiomatic return type of `findById` in Spring Data, which pairs naturally with `orElseThrow(() -> new OrderNotFound(id))` mapped to a 404 problem detail (lesson 4.4).',
  deeper:
    'A stream pipeline is driven by a `Spliterator`, which knows how to traverse the source and, for parallel streams, how to split it. Its characteristics (`SIZED`, `ORDERED`, `DISTINCT`, `SORTED`) let the library skip work: `count()` on a sized source may not run the pipeline at all, which is why relying on side effects in `peek` is fragile. A `Gatherer` has four parts: an initialiser for private state, an integrator called per element (which can push zero or more results downstream and can stop the stream early), an optional combiner for parallel execution, and a finisher that can emit buffered elements at the end, which is how `windowFixed` emits the last short window `[17, 11]`. `Collectors.groupingByConcurrent` exists for parallel grouping into a `ConcurrentMap`, but its result order is undefined. `Stream.toList()` (JDK 16) returns an unmodifiable list, unlike `collect(Collectors.toList())`, which today returns a mutable `ArrayList` but does not promise to.',
  interview: {
    answer:
      'Streams are lazy pipelines: intermediate operations like filter and map only describe the work, and the terminal operation pulls elements through one at a time, so short-circuiting operations like findFirst stop early. For aggregation I use collectors: groupingBy with a downstream collector, toMap always with a merge function because duplicate keys throw, and teeing when I need two results in one pass. Since JDK 24, gatherers let me write custom intermediate steps, such as sliding windows or mapConcurrent for bounded calls on virtual threads. I avoid parallel streams in services because they share the common ForkJoinPool. Optional is a return type for "maybe no result"; I use map and orElseThrow, never get, and never use it for fields or parameters.',
    followUps: [
      { q: 'What is the difference between `orElse` and `orElseGet`?', a: '`orElse(x)` always evaluates `x`, even when the value is present; `orElseGet(supplier)` calls the supplier only when the `Optional` is empty. Use `orElseGet` for anything expensive.' },
      { q: 'When would a parallel stream be appropriate?', a: 'Large, CPU-bound, easily splittable work with no blocking and no shared mutable state, such as summing a big array in a batch job, and only after measuring. Not in request handling.' },
    ],
  },
  recall: {
    line: 'Streams are lazy until a terminal operation; toMap needs a merge function; gatherers (JDK 24) add custom intermediate steps; Optional is for return types, with orElseGet for costly defaults.',
    cards: [
      { front: 'What happens when `Collectors.toMap(k, v)` meets a duplicate key?', back: 'It throws `IllegalStateException: Duplicate key ...`. Pass a merge function as the third argument to combine the values.' },
      { front: 'Name four built-in gatherers in `java.util.stream.Gatherers`.', back: '`windowFixed`, `windowSliding`, `fold` and `scan`, plus `mapConcurrent` (bounded concurrent calls on virtual threads, results in encounter order).' },
      { front: 'Why should `parallelStream()` be avoided in request-handling code?', back: 'It runs on the JVM-wide common ForkJoinPool (cores minus one threads), so requests compete for it and blocking calls starve everyone else.' },
    ],
  },
  quick: [
    {
      id: 'l1-4-q1',
      type: 'single',
      prompt: 'Which operation is terminal?',
      options: [
        { text: '`sorted()`', correct: false, why: 'Intermediate (and stateful): it buffers but still returns a stream.' },
        { text: '`gather(Gatherers.windowFixed(3))`', correct: false, why: 'Gatherers are intermediate operations by design.' },
        { text: '`anyMatch(l -> l.qty() > 10)`', correct: true, why: 'Terminal and short-circuiting: it returns a boolean and stops at the first match.' },
        { text: '`flatMap(o -> o.lines().stream())`', correct: false, why: 'Intermediate: it returns a stream of the flattened elements.' },
      ],
    },
    {
      id: 'l1-4-q2',
      type: 'multi',
      prompt: 'Which uses of `Optional` follow the usual rules? Select all that apply.',
      options: [
        { text: '`Optional<Product> findBySku(String sku)`', correct: true, why: 'A return type that may have no result is the intended use.' },
        { text: '`repo.findById(id).orElseThrow(() -> new OrderNotFound(id))`', correct: true, why: 'Makes the empty case explicit and maps naturally to a 404.' },
        { text: '`private Optional<String> couponCode;` in an entity', correct: false, why: 'Optional is not serialisable and is not meant for fields.' },
        { text: '`void apply(Optional<Coupon> coupon)`', correct: false, why: 'Overload the method or accept a nullable parameter instead.' },
      ],
    },
    {
      id: 'l1-4-q3',
      type: 'short',
      prompt: 'Which JDK release made stream gatherers final (JEP 485)? Type the number.',
      accept: ['24', 'jdk 24', 'java 24', '/^(jdk|java)?\\s*24$/i'],
      answer: 'JDK 24 (March 2025).',
      why: 'Gatherers previewed in JDK 22 and 23 and became final in JDK 24, so they are available in the Java 25 LTS.',
    },
  ],
  refs: [
    { title: 'Java SE 25 API: java.util.stream package summary', url: 'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/stream/package-summary.html' },
    { title: 'JEP 485: Stream Gatherers', url: 'https://openjdk.org/jeps/485' },
    { title: 'Java SE 25 API: java.util.Optional', url: 'https://docs.oracle.com/en/java/javase/25/docs/api/java.base/java/util/Optional.html' },
  ],
};
