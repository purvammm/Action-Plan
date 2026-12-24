export default {
  id: "RS29",
  source: "Rail Saathi original",
  site: "original",
  title: "Ticket Number Generator",
  difficulty: "Medium",
  tier: 3,
  minutes: 30,
  patterns: ["number-theory", "fast-slow"],
  module: "m26",

  statement: `<p>Rail Saathi's ticket machines number their tickets with a simple generator. The first number is the seed, <code>x(0) = s</code>, and each next number is <code>x(k + 1) = (a · x(k) + b) mod m</code>. Only m different numbers exist, so the sequence must repeat a number at some point, and from then on it goes round the same cycle for ever. The operations team wants to know when that happens.</p>
<p>Return <code>[mu, lambda]</code>. <b>mu</b> is the index of the first number in the sequence that appears again later; this is where the cycle starts. <b>lambda</b> is the length of the cycle: the smallest positive number with <code>x(mu + lambda) = x(mu)</code>.</p>
<p>The machine has very little memory, so your solution must use O(1) extra memory: no array, set or map that grows with the sequence.</p>
<p><b>Input:</b> four integers <code>a</code>, <code>b</code>, <code>m</code> and <code>s</code>. <b>Output:</b> an int array <code>[mu, lambda]</code>.</p>
<p><b>Constraints:</b> 1 ≤ m ≤ 10⁹ · 0 ≤ a, b, s &lt; m · the sequence repeats early: mu + lambda ≤ 10⁷.</p>`,
  examples: [
    { input: "a = 2, b = 1, m = 12, s = 0", output: "[2, 2]", explain: `<p>The numbers are 0, 1, 3, 7, 3, 7, …, because 2 · 7 + 1 = 15 and 15 mod 12 = 3. The first number that comes back is 3, which first appears at index 2, and the cycle 3 → 7 → 3 has length 2.</p>` },
    { input: "a = 1, b = 1, m = 5, s = 0", output: "[0, 5]", explain: `<p>The numbers are 0, 1, 2, 3, 4, 0, …: the seed itself is on the cycle, so mu = 0, and the cycle visits all five numbers.</p>` },
    { input: "a = 0, b = 3, m = 7, s = 5", output: "[1, 1]", explain: `<p>With a = 0 every number after the seed is b: 5, 3, 3, 3, …. The seed never returns, so mu = 1, and the cycle is the single number 3.</p>` }
  ],

  contract: `<p>Given a, b, m and s, consider the sequence <code>x(0) = s</code>, <code>x(k + 1) = (a · x(k) + b) mod m</code>. Return <code>[mu, lambda]</code>, where mu is the first index whose number appears again later (the start of the cycle) and lambda is the cycle's length. Use O(1) extra memory.</p>`,
  clarify: [
    { q: "Is mu the first or the second position of the repeated number?", a: "The first. mu is where the cycle starts: in 0, 1, 3, 7, 3, … the number 3 is at index 2 and comes back at index 4, and mu = 2, not 4." },
    { q: "Can the seed itself be on the cycle?", a: "Yes, and then mu = 0. That always happens when the rule never maps two numbers to the same next number, for example when a and m have no common factor." },
    { q: "Can a · x overflow?", a: "Yes. Both are below 10⁹, so the product can reach 10¹⁸, far above 2³¹ − 1. Multiply in long (the limit is about 9.2·10¹⁸); the remainder modulo m fits back in an int." },
    { q: "Why not remember the numbers already seen?", a: "The contract allows O(1) extra memory. A HashMap of up to 10⁷ numbers would need hundreds of megabytes of boxed entries, and in a measured run it was also many times slower." },
    { q: "What does m = 1 give?", a: "Every number is 0, so the seed is on a cycle of length 1: [0, 1]." }
  ],
  constraints: `<p>1 ≤ m ≤ 10⁹ · 0 ≤ a, b, s &lt; m · mu + lambda ≤ 10⁷ · O(1) extra memory</p>`,
  target: `<p>Any method has to walk the sequence at least mu + lambda steps, up to 10⁷. Floyd's cycle detection walks it a few times over, about 4·10⁷ applications of the rule, each one multiplication and one remainder, and keeps only two numbers; in one measured run on the course machine it needed about 0.2 s for the largest test. Remembering the first index of every number in a <code>HashMap</code> uses O(mu + lambda) memory, up to 10⁷ boxed entries, and in the same measurements took between 3 and 14 seconds.</p>`,
  handExample: {
    input: "a = 3, b = 0, m = 81, s = 1",
    answer: "[4, 1]",
    accept: ["[4, 1]", "4, 1", "4 1", "mu = 4, lambda = 1"],
    explain: `<p>The numbers are 1, 3, 9, 27, 0, 0, …, because 3 · 27 = 81 and 81 mod 81 = 0. The first number that comes back is 0, first seen at index 4, and from there the sequence stays at 0: a cycle of length 1. Here the tail (4 numbers) is longer than the cycle.</p>`
  },
  six: {
    contract: "Walk x(k + 1) = (a·x(k) + b) mod m from x(0) = s; return [index where the cycle starts, cycle length] using O(1) extra memory.",
    constraints: "m ≤ 10⁹, so a·x needs a long; mu + lambda ≤ 10⁷, so O(mu + lambda) time with two variables.",
    example: "a = 2, b = 1, m = 12, s = 0: 0, 1, 3, 7, 3, 7, … → [2, 2].",
    brute: "Store each number's first index in a HashMap until a number repeats: O(mu + lambda) time and memory, up to 10⁷ entries.",
    bottleneck: "The memory, not the time. Each number depends only on the previous one, so two walkers moving one and two steps at a time must meet inside the cycle, and from that meeting the tail and the cycle can be measured without storing anything.",
    invariant: "In phase 1 the tortoise is at x(t) and the hare at x(2t); they first meet at a t that is at least mu and a multiple of lambda. In phase 2, x(i) and x(t + i) are equal exactly when i ≥ mu. It breaks if a·x is computed in int, or if the meeting time t is reported as lambda."
  },
  hints: {
    h1: `<p>The next number depends only on the current one. Draw the sequence as a path that runs into a loop. Which technique from linked lists finds a loop without remembering the nodes it has visited?</p>`,
    h2: `<p>Floyd's cycle detection: the tortoise moves one step and the hare two, until they stand on the same number. Where can that happen, and what does the number of steps taken say about lambda? Then put one walker back at x(0) and move both one step at a time: where do they meet now?</p>`,
    idea: `<p>Phase 1: tortoise = f(s), hare = f(f(s)); move them at speeds 1 and 2 until equal. Phase 2: tortoise = s; move both one step until equal, counting the steps: that count is mu, and both stand at x(mu). Phase 3: from x(mu), step until you are back, counting lambda. Compute f(x) = <code>(int) (((long) a * x + b) % m)</code>.</p>`
  },
  steps: [
    { label: "Apply the rule without overflow", html: `<p><code>(long) a * x</code> forces the multiplication into 64 bits; the product is below 10¹⁸, and after <code>% m</code> the result is below 10⁹, so it is cast back to <code>int</code>. All numbers are non-negative, so <code>%</code> needs no <code>floorMod</code>.</p>` },
    { label: "Phase 1: race until the walkers meet", html: `<p>Start the tortoise at x(1) and the hare at x(2). Each round the tortoise takes one step and the hare two. Once both are on the cycle, the hare gains one place per round, so it catches the tortoise within one lap.</p>` },
    { label: "Phase 2: restart one walker to find mu", html: `<p>Put the tortoise back at x(0) and leave the hare at the meeting point. Move both one step at a time and count: they meet for the first time exactly at x(mu), after mu steps.</p>` },
    { label: "Phase 3: walk the cycle once to find lambda", html: `<p>Keep the tortoise at x(mu) and step the hare from there until it is back on the same number. The number of steps is lambda.</p>` }
  ],
  correctness: `<p><b>The shape of the sequence.</b> Each number determines the next one, so once some number repeats, everything after it repeats too. With mu the first index on the cycle and lambda its length, x(i) = x(j) for i, j ≥ mu exactly when j − i is a multiple of lambda, and each tail number x(0), …, x(mu − 1) appears exactly once.</p>
<p><b>Phase 1.</b> After t rounds the tortoise is at x(t) and the hare at x(2t). They are equal exactly when both positions are on the cycle and the gap t between them is a multiple of lambda, that is, when t ≥ mu and lambda divides t. Such a t exists (the first multiple of lambda that is at least mu and at least 1), so phase 1 stops at the smallest one, call it ν, with ν ≤ mu + lambda.</p>
<p><b>Phase 2.</b> After i steps the walkers are at x(i) and x(ν + i). For i ≥ mu both are on the cycle and ν steps apart, a multiple of lambda, so they are equal. For i &lt; mu, x(i) is a tail number, which appears nowhere else, so they differ. The first meeting is therefore at i = mu, on x(mu).</p>
<p><b>Phase 3.</b> Starting from x(mu), which is on the cycle, the first return to the same number happens after exactly lambda steps, by the definition of lambda.</p>
<p><b>No overflow.</b> a · x &lt; 10⁹ · 10⁹ = 10¹⁸ and adding b keeps it below 9.2·10¹⁸, so the <code>long</code> arithmetic is exact.</p>`,
  complexity: `<p><b>Time.</b> Phase 1 makes ν ≤ mu + lambda rounds of three rule applications, phase 2 makes mu rounds of two, and phase 3 makes lambda applications: at most 5·mu + 4·lambda applications in all, each one 64-bit multiplication and one 64-bit remainder. That is O(mu + lambda), about 4·10⁷ applications at the limit.</p>
<p><b>Space.</b> Four <code>int</code>s besides the input: O(1). The HashMap approach needs O(mu + lambda) entries, each a boxed key, a boxed value and a map node, roughly 60–70 bytes, so up to about 700 MB.</p>`,
  traceNote: `<p>The sequence is 0, 1, 7, 3, 19, 35, 11, 27, 3, …: a tail of three numbers and a cycle of five. Phase 1 ends when both walkers stand on 35, after five rounds (a multiple of 5). In phase 2 they meet on 3, the first number of the cycle, after three steps, and phase 3 counts the five steps round the cycle.</p>`,
  wrong: [
    {
      id: "w1", label: "Multiplying in int", defect: "overflow",
      find: "(int) (((long) a * x + b) % m)", replace: "(a * x + b) % m",
      why: `<p>Every input fits in an <code>int</code>, but a · x can reach 10¹⁸. In <code>int</code> arithmetic the product wraps around silently, so the program follows a different sequence, which may even contain negative numbers, and measures that sequence's cycle instead. With a = 999 999 999 and x = 999 999 998 the true next number is 2, but the wrapped product gives something else. Multiply the largest values before choosing the type.</p>`,
      test: { a: [999999999, 0, 1000000000, 2], e: [0, 2] }
    },
    {
      id: "w2", label: "Counting lambda from 0", defect: "off-by-one",
      find: "int lambda = 1;", replace: "int lambda = 0;",
      why: `<p>Phase 3 takes its first step before the loop, so the count must already be 1 when the loop starts; starting at 0 makes every cycle one shorter than it is. For 0, 1, 2, 3, 4, 0, … it reports a cycle of 4 instead of 5.</p>`,
      test: { a: [1, 1, 5, 0], e: [0, 5] }
    },
    {
      id: "w3", label: "Reporting the meeting time as the cycle length", defect: "invariant",
      code: "class Solution {\n    public int[] ticketCycle(int a, int b, int m, int s) {\n        int tortoise = next(s, a, b, m), hare = next(next(s, a, b, m), a, b, m), steps = 1;\n        while (tortoise != hare) {\n            tortoise = next(tortoise, a, b, m);\n            hare = next(next(hare, a, b, m), a, b, m);\n            steps++;\n        }\n        int mu = 0;\n        tortoise = s;\n        while (tortoise != hare) {\n            tortoise = next(tortoise, a, b, m);\n            hare = next(hare, a, b, m);\n            mu++;\n        }\n        return new int[]{mu, steps};                      // the meeting time, taken as the cycle length\n    }\n\n    private static int next(int x, int a, int b, int m) {\n        return (int) (((long) a * x + b) % m);\n    }\n}\n",
      why: `<p>The walkers meet after ν rounds, where ν is the first multiple of lambda that is at least mu. ν equals lambda only when the tail is no longer than the cycle, so this version passes many tests. For 1, 3, 9, 27, 0, 0, … the tail has four numbers and the cycle one, the walkers meet after 4 rounds, and it reports [4, 4] instead of [4, 1]. The invariant promises a multiple of lambda, not lambda itself.</p>`,
      test: { a: [3, 0, 81, 1], e: [4, 1] }, stress: true
    },
    {
      id: "w4", label: "Remembering every number in a HashMap", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] ticketCycle(int a, int b, int m, int s) {\n        Map<Integer, Integer> firstIndex = new HashMap<>();   // number -> first index\n        int x = s, i = 0;\n        while (!firstIndex.containsKey(x)) {\n            firstIndex.put(x, i++);\n            x = (int) (((long) a * x + b) % m);\n        }\n        int mu = firstIndex.get(x);\n        return new int[]{mu, i - mu};\n    }\n}\n",
      why: `<p>Correct and easy to write, but it breaks the O(1) memory rule: on the first performance test it stores almost 10⁷ boxed entries, hundreds of megabytes, and building that map takes several seconds, so it fails the time limit as well. Floyd's algorithm keeps two numbers.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Brent's algorithm:</b> the tortoise jumps to the hare whenever the hare's step count reaches the next power of two, and the count since the last jump gives lambda directly. Then mu comes from two walkers that start lambda apart. It needs fewer applications of the rule than Floyd's.</p>`,
    `<p><b>Linked List Cycle II (LeetCode 142):</b> the same phase 2 on a linked list: after the meeting, restart one pointer at the head; the two pointers meet at the node where the cycle begins.</p>`,
    `<p><b>Find the Duplicate Number (LeetCode 287):</b> with n + 1 values in 1..n, the walk i → nums[i] has a cycle whose entry point is the duplicate value, found with O(1) memory and without changing the array.</p>`,
    `<p><b>A generator with the longest possible cycle:</b> for x → (a·x + b) mod m, lambda = m for every seed exactly when b and m have no common factor, a − 1 is divisible by every prime factor of m, and by 4 if 4 divides m (the Hull–Dobell theorem). Designers choose a, b and m this way so that ticket numbers do not repeat early.</p>`
  ],
  explain: `<p>"Each ticket number depends only on the previous one, so the sequence runs into a loop, like a linked list with a cycle, and I need where the loop starts and its length with constant memory. I use Floyd's tortoise and hare. In phase one the tortoise moves one step and the hare two; they can only be equal when both are on the cycle and the tortoise's step count is a multiple of the cycle length. In phase two I put the tortoise back at the seed and move both one step at a time; from step mu on they're a multiple of lambda apart on the cycle, and before that the tortoise is on the tail, whose numbers never repeat, so they first meet at index mu. In phase three I walk once round the cycle to count lambda. a times x can reach ten to the eighteen, so I multiply in long. It's O(mu plus lambda) time and O(1) memory. I'd test a seed on the cycle, a = 0, m = 1, a tail longer than the cycle, and values near ten to the nine."</p>`,
  followups: [
    { q: "How could you apply the rule fewer times?", a: "Brent's algorithm: move the hare one step at a time and teleport the tortoise to the hare whenever the step count since the last teleport reaches the next power of two. When they meet, that count is lambda. Then start two walkers lambda apart from x(0) and step both until they meet, which gives mu." },
    { q: "Why is the first meeting in phase 2 exactly at x(mu)?", a: "After i steps the walkers are at x(i) and x(ν + i), where ν is a multiple of lambda. For i ≥ mu both are on the cycle and ν steps apart, so they are equal; for i < mu the tortoise is on the tail, whose numbers appear only once, so they differ." }
  ],
  insight: {
    trigger: "A sequence where each value is a fixed function of the previous one, and you need where it starts repeating or how long the loop is, with little memory.",
    technique: "Floyd's tortoise and hare: meet inside the cycle, restart one walker at x(0) to find mu, then walk once round to count lambda.",
    invariant: "Phase 1 meets at a multiple of lambda that is at least mu; in phase 2, x(i) = x(ν + i) exactly when i ≥ mu.",
    trap: "int overflow in a·x, counting lambda from 0, reporting the meeting time as lambda, and a HashMap of every number."
  },
  related: ["P0142", "P0287", "P0141", "P0202"]
};
