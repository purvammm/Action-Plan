// Lesson 2.5 · Clean interview Java: records for pairs and states as hash keys, helper methods,
// naming, early returns, var where it helps, sequenced collections, pattern-matching switch, and
// the Java 21 language level, with Java 25's conveniences labelled "local only".
// Outputs recorded with Java 21.0.13; the Java 25 behaviour was checked with Corretto 25.0.5.
export default {
  id: "m02-l5",
  minutes: 60,
  label: "Core",
  prereqs: ["m02-l4"],

  simple: `<p>Interview code is read by a person while you write it, so it should say what it means. Java 21 helps: a one-line <code>record</code> gives you a pair or a state that works as a <code>HashMap</code> key, <code>switch</code> with arrows never falls through, and lists can say <code>getFirst()</code> and <code>getLast()</code>. Small helper methods with clear names and early returns keep each part short enough to check aloud. Everything in this course stays at the Java 21 language level; a few newer Java 25 shortcuts are fine on your own laptop only.</p>`,

  analogy: {
    text: `<p>A well-made ticket. It prints the train, coach and berth in labelled boxes, so the ticket checker reads it at a glance and two tickets for the same seat are obviously the same. A record is that ticket for your data: the fields are named, and two records with the same fields are equal. Helper methods are the separate counters at the station, each doing one job.</p>`,
    limit: `<p>A paper ticket cannot change, but a record is only as unchangeable as its fields: a record holding an <code>int[]</code> can have the array's contents changed, and it compares that array by identity, not by contents.</p>`
  },

  how: `<p><b>Records for pairs and states.</b> <code>record Cell(int r, int c) {}</code> declares an immutable class with two final fields, a constructor, accessors <code>r()</code> and <code>c()</code>, and <code>equals</code>, <code>hashCode</code> and <code>toString</code> built from the components (records arrived in Java 16). Two records with equal components are equal and have equal hash codes, so they find each other in a <code>HashSet</code> or as <code>HashMap</code> keys; the recorded run counts two requests for <code>new Berth("B2", 34)</code> made with two different objects. That is exactly what an <code>int[]</code> key cannot do: arrays inherit identity-based <code>equals</code> and <code>hashCode</code> from <code>Object</code>, so <code>set.contains(new int[]{2, 34})</code> is <code>false</code> even right after adding an equal array. Use records for grid cells, (node, mask) states in BFS, (station, time) pairs and memo keys. A <i>compact constructor</i> validates without repeating the assignments: <code>record Fare(int paise) { Fare { if (paise &lt; 0) throw new IllegalArgumentException(…); } }</code>. You can declare a record inside your <code>Solution</code> class on LeetCode; a nested record is implicitly static.</p>
<p><b>Records are shallow.</b> A record's fields are final, but an array or a list inside it can still change, and its <code>equals</code> uses the component's own <code>equals</code>: for an array, identity. In the recorded run, two <code>Route</code> records holding equal <code>int[]</code> arrays are not equal. Keep record components primitive, <code>String</code>, other records, or immutable lists from <code>List.copyOf</code>.</p>
<p><b>Helper methods, names and early returns.</b> Interviewers read your code as you write it, so make each piece answer one question. A helper such as <code>inBounds(r, c)</code>, <code>longestFreeRun(berths)</code> or <code>neighbours(cell)</code> turns a nested loop into a sentence and lets you test that piece aloud. Name variables after what they hold: <code>count</code>, <code>seen</code>, <code>best</code>, <code>left</code> and <code>right</code>, <code>need</code>, rather than <code>c</code>, <code>ok</code>, <code>ans</code> or <code>temp</code>. Return as soon as you know the answer, and put the edge cases first as guard clauses (<code>if (n == 0) return 0;</code>). The worked example <code>CleanCode.java</code> runs both versions of one method on the same coaches; they agree on every input, and only one of them can be explained in a sentence.</p>
<p><b><code>var</code> where it helps.</b> <code>var</code> (Java 10) lets the compiler infer a local variable's type from its initialiser. It helps when the type is already written on the right: <code>var seen = new HashMap&lt;Cell, Integer&gt;();</code>. It hurts when the reader has to guess (<code>var x = solve(grid);</code>), and it combines badly with the diamond: <code>var list = new ArrayList&lt;&gt;();</code> is an <code>ArrayList&lt;Object&gt;</code>, which accepted both <code>"Pune"</code> and <code>42</code> in the recorded run. Write the type for primitives and when it carries meaning: <code>long total = 0;</code>.</p>
<p><b>Sequenced collections (Java 21).</b> <code>List</code>, <code>Deque</code>, <code>LinkedHashSet</code>, <code>LinkedHashMap</code>, <code>TreeSet</code> and <code>TreeMap</code> now share methods for the two ends: <code>getFirst()</code>, <code>getLast()</code>, <code>addFirst</code>, <code>addLast</code>, <code>removeFirst()</code>, <code>removeLast()</code>, and <code>reversed()</code>, a reversed <i>view</i>; maps get <code>firstEntry()</code>, <code>lastEntry()</code> and <code>pollFirstEntry()</code>. <code>list.getLast()</code> reads better than <code>list.get(list.size() - 1)</code>. On an empty list <code>getFirst()</code> throws <code>NoSuchElementException</code>, where <code>get(0)</code> throws <code>IndexOutOfBoundsException</code>, so the emptiness check stays your job.</p>
<p><b><code>switch</code> with arrows, and pattern matching.</b> An arrow label <code>case 'T' -&gt; 65_000;</code> runs only its own right-hand side: no <code>break</code>, no fall-through, and several labels can share one arm (<code>case 'S', 'L' -&gt;</code>). As a <i>switch expression</i> it returns a value, and the compiler insists that every case is covered. The old colon form still compiles and still falls through: without <code>break</code>, a <code>'G'</code> in the recorded run fell through every later label and ended at the default fare of 0. Java 21 also matches on types and on record structure: over a <code>sealed</code> interface such as <code>Ticket permits Confirmed, Waitlisted, Cancelled</code>, <code>case Confirmed(String coach, int berth) -&gt;</code> takes the record apart, <code>case Waitlisted w when w.position() &lt;= 10 -&gt;</code> adds a guard, and the switch needs no <code>default</code> because the compiler knows every subtype. <code>instanceof</code> takes the same patterns: <code>if (o instanceof Confirmed(String coach, int berth) &amp;&amp; berth &lt; 20)</code>.</p>
<p><b>The Java 21 language level.</b> Every solution, template and harness in this course compiles with <code>javac --release 21</code> and runs with <code>java --source 21</code>, and the course build checks it. Code at that level compiles unchanged on a Java 21 judge and on every newer JDK. One judge in this course is older: CSES runs Java 11 (its "how to" page, checked on 24 December 2026), so for CSES leave out the features added after Java 11 (records, switch expressions and pattern-matching <code>switch</code>, <code>instanceof</code> patterns, text blocks, sealed types, <code>Stream.toList()</code>, sequenced collections). Every CSES reference solution in this course compiles with <code>--release 11</code>. Records, sealed types, pattern-matching <code>switch</code>, record patterns and sequenced collections are all Java 21. Unnamed variables written as <code>_</code> are not: at <code>--release 21</code> javac reports "unnamed variables are a preview feature", and they became final only in Java 22, so leave them out.</p>
<p><b>Java 25 conveniences: local only.</b> Java 25 (the current long-term-support release) finalised <i>compact source files</i> and <i>instance main methods</i> (JEP 512), and added the <code>java.lang.IO</code> class. A compact file needs no class declaration and imports the <code>java.base</code> module automatically, so with Java 25 this whole file runs with <code>java Fares.java</code> and prints <code>Total fare: 445</code>:</p>
<pre><code>// local only: Java 25 and later, never in judge or interview code
void main() {
    List&lt;Integer&gt; fares = List.of(120, 85, 240);
    IO.println("Total fare: " + fares.stream().mapToInt(Integer::intValue).sum());
}</code></pre>
<p>Use it for quick experiments on your own laptop, and nowhere else. <code>java --source 21 Fares.java</code> on JDK 25 rejects it ("implicitly declared classes are not supported in -source 21"), JDK 21 says "unnamed classes are a preview feature and are disabled by default", LeetCode wants a <code>class Solution</code> anyway, and a judge that runs an older Java fails to compile it. An instance <code>void main()</code> inside a normal class is the same story: JDK 21 answers "can't find main(String[]) method". In judge-style code keep <code>public class Main</code> with <code>public static void main(String[] args)</code> (lesson 2.6), and print with <code>System.out</code> or a <code>StringBuilder</code>.</p>
<p>This lesson's first problem works with points on a grid. Before you code it, decide what makes two points "the same" for the collection you choose.</p>`,

  diagrams: [
    {
      id: "record-keys", title: "Equal records find each other in a HashSet; equal arrays do not",
      alt: "Left: the set holds a record Berth(B2, 34). A lookup with a different object, new Berth(B2, 34), computes the same hash code from the components, lands in the same bucket, and equals compares the components: found. Right: the set holds an int array {2, 34}. A lookup with a new array {2, 34} gets a different identity hash code, so it usually lands in another bucket, and even in the same bucket equals compares identity: not found.",
      svg: `<svg viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg">
<text class="t t-b" x="16" y="22">record Berth(String coach, int number)</text>
<rect class="c-hl" x="16" y="44" width="176" height="36" rx="6"/><text class="t-s" x="104" y="66" text-anchor="middle">in the set: Berth(B2, 34)</text>
<rect class="c-box" x="16" y="120" width="176" height="36" rx="6"/><text class="t-s" x="104" y="142" text-anchor="middle">lookup: new Berth(B2, 34)</text>
<rect class="c-hl" x="232" y="82" width="74" height="36" rx="6"/><text class="t-s" x="269" y="104" text-anchor="middle">bucket 5</text>
<path class="ar" d="M 194 62 L 228 94"/><path class="ar" d="M 194 138 L 228 108"/>
<text class="t-s" x="16" y="186">the same hash from the components,</text>
<text class="t-s" x="16" y="202">and equals compares the components</text>
<text class="t t-b" x="16" y="226">found</text>
<text class="t t-b" x="340" y="22">int[] {2, 34}</text>
<rect class="c-alt" x="340" y="44" width="176" height="36" rx="6"/><text class="t-s" x="428" y="66" text-anchor="middle">in the set: int[] {2, 34}</text>
<rect class="c-box" x="340" y="120" width="176" height="36" rx="6"/><text class="t-s" x="428" y="142" text-anchor="middle">lookup: new int[] {2, 34}</text>
<rect class="c-alt" x="556" y="44" width="74" height="36" rx="6"/><text class="t-s" x="593" y="66" text-anchor="middle">bucket 3</text>
<rect class="c-box" x="556" y="120" width="74" height="36" rx="6"/><text class="t-s" x="593" y="142" text-anchor="middle">bucket 11</text>
<path class="ar" d="M 518 62 L 552 62"/><path class="ar" d="M 518 138 L 552 138"/>
<text class="t-s" x="340" y="186">an identity hash code,</text>
<text class="t-s" x="340" y="202">and equals compares identity</text>
<text class="t t-b" x="340" y="226">not found</text>
</svg>`
    }
  ],

  example: {
    title: "Records as keys, Java 21 syntax, and one method written twice",
    tabs: [
      { label: "RecordKeys.java", file: "practice/examples/m02-l5/RecordKeys.java",
        output: "requests for B2/34: 2, keys: 2\ntoString: Berth[coach=B2, number=34], equal hash codes: true\nint[] key found again: false\nRoute equal to an equal Route: false\nnew Fare(-50) threw: negative fare: -50\n" },
      { label: "ModernSyntax.java", file: "practice/examples/m02-l5/ModernSyntax.java",
        output: "ArrayList<Object> accepts both: [Pune, 42]\nfirst Mumbai, last Ahmedabad, reversed [Ahmedabad, Vadodara, Surat, Mumbai]\ndeque first 4, last 7\nfirst arrival 12951=845, last 12009=910\ngetFirst() on an empty list threw NoSuchElementException\nquota G: 50000 paise\nquota T: 65000 paise\nquota S: 25000 paise\nconfirmed in B2, berth 34\nwaitlisted 7, likely to confirm\nwaitlisted 23\ncancelled\nlower berth in A1\n" },
      { label: "CleanCode.java", file: "practice/examples/m02-l5/CleanCode.java",
        output: "need 1: before 0, after 0\nneed 2: before 0, after 0\nneed 3: before 1, after 1\nneed 4: before 2, after 2\nneed 5: before -1, after -1\n" }
    ],
    note: `<p>Run each file with <code>java --source 21</code> and its name; all three are Java 21 code. In <b>RecordKeys.java</b> the map ends with 2 keys although three requests were made, because the two requests for B2/34 use equal records. <b>ModernSyntax.java</b> shows a switch expression on a <code>char</code>, a pattern-matching switch over a sealed interface with a guard, and a record pattern in <code>instanceof</code>. In <b>CleanCode.java</b>, read <code>find</code> and say in one sentence what it returns; then read <code>firstCoachWithFreeRun</code>. The output proves they compute the same thing for every request size from 1 to 5.</p>`
  },

  tryIt: [
    { type: "predict",
      q: `<p>What are the two lines this prints?</p><pre><code>record Cell(int r, int c) {}

Set&lt;Cell&gt; cells = new HashSet&lt;&gt;();
cells.add(new Cell(2, 3));
System.out.println(cells.contains(new Cell(2, 3)));
Set&lt;int[]&gt; arrays = new HashSet&lt;&gt;();
arrays.add(new int[]{2, 3});
System.out.println(arrays.contains(new int[]{2, 3}));</code></pre>`,
      answer: "true false", accept: ["true false", "true, false", "true\nfalse", "true and false"],
      explain: `<p>The record's <code>equals</code> and <code>hashCode</code> come from its components, so a new <code>Cell(2, 3)</code> is found: <code>true</code>. An <code>int[]</code> uses the identity versions from <code>Object</code>, so a second array with the same contents is a different key: <code>false</code>. The recorded run prints exactly these two lines.</p>` },
    { type: "choose",
      q: `<p>What is the type of <code>list</code> after <code>var list = new ArrayList&lt;&gt;();</code>?</p>`,
      options: [
        { t: "ArrayList<Object>", ok: true, why: "With nothing to infer from, the diamond gives Object, so the list accepts anything; the recorded run adds \"Pune\" and 42 to one such list." },
        { t: "ArrayList<String>, inferred from the first add", ok: false, why: "var infers the type from the initialiser only, never from later statements." },
        { t: "It does not compile, because var cannot be used with <>", ok: false, why: "It compiles; that is what makes it a trap. Write new ArrayList<String>() or declare List<String> list." },
        { t: "A raw ArrayList with no type at all", ok: false, why: "The inferred type is the parameterised ArrayList<Object>, not a raw type." }
      ] },
    { type: "fixbug",
      q: `<p>This fare lookup returns 0 for every quota, including <code>'G'</code> and <code>'T'</code>. Which keyword is missing at the end of each case, if you keep the old colon form?</p>`,
      code: "static int fare(char quota) {\n    int fare = 0;\n    switch (quota) {\n        case 'G': fare = 50_000;\n        case 'T': fare = 65_000;\n        default: fare = 0;\n    }\n    return fare;\n}",
      answer: "break",
      accept: ["break", "break;", "a break", "add break", "break after each case"],
      explain: `<p>With colon labels, execution falls through into every later case until a <code>break</code>, so <code>'G'</code> sets 50 000, then 65 000, then 0. Adding <code>break;</code> after each assignment fixes it, and the clean Java 21 fix is a switch expression with arrows, which cannot fall through: <code>return switch (quota) { case 'G' -&gt; 50_000; case 'T' -&gt; 65_000; default -&gt; 0; };</code>. The recorded run prints <code>G: buggy 0, with break 50000, with arrows 50000</code>.</p>` }
  ],

  extraFiles: [
    { file: "practice/examples/m02-l5/PredictKeys.java", run: true, output: "true\nfalse\n" },
    { file: "practice/examples/m02-l5/QuotaSwitch.java", run: true, output: "G: buggy 0, with break 50000, with arrows 50000\nT: buggy 0, with break 65000, with arrows 65000\n" }
  ],

  mistakes: [
    { mistake: `<p>Using <code>int[]</code> (or a mutable <code>List</code>) as a set element or map key for a point or a state.</p>`,
      fix: `<p>Arrays compare by identity, and a list can change after insertion. Declare <code>record Cell(int r, int c) {}</code>, or encode the pair in one <code>long</code> or <code>String</code> when speed matters.</p>` },
    { mistake: `<p>Putting an array inside a record and expecting value equality.</p>`,
      fix: `<p>The record compares the array by reference. Use primitives, strings, records or <code>List.copyOf</code> as components.</p>` },
    { mistake: `<p>Writing <code>var</code> everywhere, including <code>var list = new ArrayList&lt;&gt;();</code>.</p>`,
      fix: `<p>That list is an <code>ArrayList&lt;Object&gt;</code>. Use <code>var</code> only when the type is written on the same line, and spell out types that carry meaning.</p>` },
    { mistake: `<p>An old-style <code>switch</code> with a missing <code>break</code>.</p>`,
      fix: `<p>Use arrow labels, ideally as a switch expression that returns a value; they never fall through and the compiler checks that every case is handled.</p>` },
    { mistake: `<p>Submitting a Java 25 compact source file (<code>void main()</code> with <code>IO.println</code>) to a judge or pasting it into an assessment.</p>`,
      fix: `<p>It is local only: <code>--source 21</code> rejects it. Keep <code>public class Main</code> with <code>public static void main(String[] args)</code>, or LeetCode's <code>class Solution</code>.</p>` }
  ],

  production: `<p>Records are now the usual way to write data carriers in Java services: request and response bodies, events, configuration values and map keys. Frameworks support them directly; for example, Jackson serialises records to JSON, and Spring Boot can bind configuration properties to records. Sealed interfaces with pattern-matching <code>switch</code> model states that must be handled exhaustively, such as a booking that is confirmed, waitlisted or cancelled: when someone adds a new state, every <code>switch</code> that forgot it stops compiling, which is better than a bug in production. In code review, the habits in this lesson (small methods, names that say what a value holds, guard clauses) are what reviewers ask for most, because they make defects visible. Teams pick a Java version for the whole codebase and move to newer language features only when every build and deployment target supports them, which is the same reason this course stays at Java 21.</p>`,

  deeper: `<p><b>What a record generates.</b> For <code>record Berth(String coach, int number)</code> the compiler writes private final fields, a canonical constructor, accessors <code>coach()</code> and <code>number()</code>, and <code>equals</code>, <code>hashCode</code> and <code>toString</code> that use every component. The specification fixes what <code>equals</code> compares but leaves the exact <code>hashCode</code> formula unspecified, so never print or store record hash codes. A record cannot extend a class (it already extends <code>java.lang.Record</code>) but can implement interfaces, declare static fields and methods, and add instance methods. Local records, declared inside a method, are allowed and are implicitly static, so they cannot use the method's local variables.</p>
<p><b>Pattern matching in Java 21.</b> JEP 441 (pattern matching for <code>switch</code>) and JEP 440 (record patterns) became final in Java 21; JEP 431 added sequenced collections. A pattern switch can also match <code>case null</code>; without it, a <code>null</code> selector throws <code>NullPointerException</code> as an old <code>switch</code> does. Guards (<code>when</code>) are checked in order, so put the specific case first, as <code>status</code> does for waitlist positions up to 10.</p>
<p><b>Faster keys.</b> A record key allocates an object per lookup. In a hot loop over millions of grid cells, encode the cell as <code>r * cols + c</code> in an <code>int</code>, or pack two <code>int</code>s into a <code>long</code> with <code>((long) a &lt;&lt; 32) | (b &amp; 0xFFFFFFFFL)</code>, and use a <code>boolean[]</code> or a primitive set when the range is known. In interviews, start with the record for clarity and mention the packed version as an optimisation.</p>
<p><b>Streams.</b> <code>list.stream().filter(…).map(…).toList()</code> is readable for small transformations, but in interviews a plain loop is usually easier to trace aloud and to analyse, and it avoids boxing in tight loops. Use whichever you can explain line by line.</p>`,

  interview: {
    answer: `<p>"I'll model each search state as a small record, State with the station and the minute, because a record gets equals and hashCode from its fields, so I can use it directly as a key in my map of best fares. An int array wouldn't work there: arrays compare by identity, so a new array with the same numbers is a different key. I'll put the neighbour logic in a helper called nextStates so the main loop reads like the algorithm, return early when the start is already the target, and handle the ticket types with an arrow switch, which can't fall through. All of it is plain Java 21."</p>`,
    followups: [
      { q: "Why not use an int[] or a List<Integer> as the key?", a: "int[] uses identity equals and hashCode, so an equal array is never found. A List works by value but is mutable, and changing it after insertion corrupts the set; a record is immutable and compares by value." },
      { q: "Would you use Java 25's void main() or IO.println in the interview?", a: "No. They are fine for local experiments, but the platform may run Java 21 or expect class Solution, and java --source 21 rejects compact source files. I write plain Java 21." }
    ]
  },

  recall: {
    line: "record Cell(int r, int c) {} is a value key; int[] keys compare by identity; arrow switch never falls through; getFirst/getLast/reversed are Java 21; Java 25's void main and IO.println are local only.",
    cards: [
      { front: "Why does a HashSet<int[]> never find a new int[]{2, 3} that you added before?", back: "Arrays inherit identity equals and hashCode from Object. Use record Cell(int r, int c) {}, whose equals and hashCode come from its components." },
      { front: "What is the type of var list = new ArrayList<>(); ?", back: "ArrayList<Object>: the diamond has nothing to infer from. Write the type argument, or declare List<String>." },
      { front: "What happens in an old colon-style switch without break?", back: "Execution falls through into the following cases. Arrow labels (case 'G' -> …) never fall through, and a switch expression must cover every case." },
      { front: "Which Java 25 conveniences are local only in this course, and why?", back: "Compact source files, instance main methods and IO.println: java --source 21 rejects them, LeetCode expects class Solution, and judges may run older Java." }
    ]
  },

  references: [
    { title: "Java Language Specification, Java SE 21: §8.10 Record Classes", url: "https://docs.oracle.com/javase/specs/jls/se21/html/jls-8.html#jls-8.10" },
    { title: "JEP 441: Pattern Matching for switch (final in Java 21)", url: "https://openjdk.org/jeps/441" },
    { title: "JEP 512: Compact Source Files and Instance Main Methods (final in Java 25)", url: "https://openjdk.org/jeps/512" }
  ],

  quick: [
    { type: "single", q: "Which key type lets a HashMap find the state (node 3, mask 5) again when you build a new key object for the lookup?",
      options: [
        { t: "int[] {3, 5}", ok: false, why: "Arrays use identity equals and hashCode, so a new array is a different key." },
        { t: "record State(int node, int mask) {}", ok: true, why: "Records generate equals and hashCode from their components, so new State(3, 5) equals the stored one." },
        { t: "A class with public int fields and no equals or hashCode", ok: false, why: "Without overriding them it inherits identity equality from Object, exactly like an array." }
      ] },
    { type: "single", q: "Which of these is NOT available at the Java 21 language level?",
      options: [
        { t: "record patterns in switch, such as case Confirmed(String coach, int berth) ->", ok: false, why: "Record patterns became final in Java 21 (JEP 440)." },
        { t: "list.getLast() and list.reversed()", ok: false, why: "Sequenced collections arrived in Java 21 (JEP 431)." },
        { t: "a compact source file with void main() and IO.println", ok: true, why: "Compact source files and IO became final in Java 25 (JEP 512); java --source 21 rejects them, so they are local only." }
      ] },
    { type: "short", q: "You write case 'S', 'L' -> 25_000; inside a switch. How many labels share that one arm, and can it fall through to the next case?",
      answers: ["2, no", "two, no", "2 no", "2 and no", "two and no", "2; no", "two; no"], why: "Two labels share the arm, and an arrow label runs only its own right-hand side, so it never falls through." }
  ]
};
