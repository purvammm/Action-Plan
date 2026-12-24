export default {
  id: "RS09",
  source: "Rail Saathi original",
  site: "original",
  title: "Overtaking Trains",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["monotonic-stack"],
  module: "m11",

  statement: `<p>Every evening Rail Saathi runs a series of trains from Mumbai Central to Ahmedabad on the same line. They leave one after another in index order: train 0 first, then train 1, and so on. <code>arrival[i]</code> is the time train <code>i</code> is due at Ahmedabad, in minutes after a fixed starting time. A train that leaves later but arrives strictly earlier must overtake the earlier train somewhere on the way, and the control office has to hold the earlier train on a loop line to let it pass.</p>
<p>For each train <code>i</code>, return the index of the <b>first</b> train, in departure order, that leaves after it and arrives strictly before it: the smallest <code>j &gt; i</code> with <code>arrival[j] &lt; arrival[i]</code>. If no later train arrives before train <code>i</code>, its answer is −1. Trains with equal arrival times do not overtake each other.</p>
<p><b>Input:</b> an int array <code>arrival</code>, in departure order. <b>Output:</b> an int array <code>answer</code> of the same length.</p>
<p><b>Method:</b> <code>public int[] firstOvertaker(int[] arrival)</code></p>
<p><b>Constraints:</b> 1 ≤ <code>arrival.length</code> ≤ 10⁵ · 0 ≤ <code>arrival[i]</code> ≤ 10⁹ · arrival times may repeat and come in any order · the solution should run in O(n) or O(n log n) time.</p>`,
  examples: [
    { input: "arrival = [600, 540, 570, 480, 720, 700]", output: "[1, 3, 3, -1, 5, -1]", explain: `<p>Train 0 is due at 600 and train 1 at 540, so train 1 overtakes it first. Train 1 is due at 540: train 2 (570) arrives later, so the first train to beat it is train 3 (480). Train 2 is also first beaten by train 3. Nothing after train 3 arrives before 480, so it gets −1. Train 4 (720) is overtaken by train 5 (700), and train 5 is the last train.</p>` },
    { input: "arrival = [300, 300, 300]", output: "[-1, -1, -1]", explain: `<p>All three trains are due at the same minute, so none arrives strictly earlier than another: nobody is overtaken.</p>` },
    { input: "arrival = [500, 400, 300]", output: "[1, 2, -1]", explain: `<p>Each train is overtaken by the very next one. Train 2 also beats train 0, but train 1 got there first in departure order, so train 0's answer is 1.</p>` }
  ],

  contract: `<p>For every index <code>i</code> of <code>arrival</code>, return the smallest index <code>j &gt; i</code> with <code>arrival[j] &lt; arrival[i]</code>, or −1 if there is none. Equal values do not count, and the answer is an index, not a time or a distance.</p>`,
  clarify: [
    { q: "Does a later train with the same arrival time count as overtaking?", a: "No. It arrives together with the earlier train and never passes it; only strictly earlier arrival times count." },
    { q: "\"First\" in which sense: the first to pass on the line, or the first to depart?", a: "The first in departure order: the smallest later index with an earlier arrival. Where on the line the overtaking happens is not modelled." },
    { q: "What does a train that is never overtaken get?", a: "−1. A new int array starts with 0 everywhere, which is not a valid answer here (train 0 can never overtake anyone), so the default must be replaced." },
    { q: "Are the arrival times sorted, or limited to one day?", a: "Neither. They are minutes after a fixed starting time, up to 10⁹, in any order and possibly repeated. Only comparisons between them matter." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 0 ≤ <code>arrival[i]</code> ≤ 10⁹ · times may repeat · trains are listed in departure order · O(n) or O(n log n)</p>`,
  target: `<p>Checking every later train for every train costs up to n²/2 = 5·10⁹ comparisons when nobody is overtaken, for example when trains arrive in the same order as they left. The target is O(n) or O(n log n): each train may be handled only a constant or logarithmic number of times. The times are only compared, never added, so <code>int</code> is enough.</p>`,
  handExample: {
    input: "arrival = [480, 500, 450, 470, 440]",
    answer: "[2, 2, 4, 4, -1]",
    accept: ["[2, 2, 4, 4, -1]", "2, 2, 4, 4, -1", "2 2 4 4 -1"],
    explain: `<p>Train 2 (450) is the first train due before 480 and before 500, so it answers trains 0 and 1. Train 3 (470) is not earlier than 450, so train 2 waits for train 4 (440), and so does train 3. Train 4 is the last train: −1.</p>`
  },
  six: {
    contract: "For each train, the index of the first later train that arrives strictly earlier, or −1.",
    constraints: "n ≤ 10⁵, times up to 10⁹ with repeats: O(n) or O(n log n); comparisons only, int is fine.",
    example: "[600, 540, 570, 480, 720, 700] → [1, 3, 3, −1, 5, −1]; [300, 300, 300] → [−1, −1, −1].",
    brute: "For each train, scan the later trains until one arrives strictly earlier: O(n²) time when nobody is overtaken, O(1) extra space.",
    bottleneck: "The scans repeat each other. Process trains in departure order and keep the trains not yet overtaken; a new train overtakes exactly the waiting trains due later than it, and those are on top.",
    invariant: "The stack holds the trains not yet overtaken, latest on top, with arrival times that never decrease from bottom to top. It breaks with >= (ties counted as overtaking), with if instead of while, and if the answers start at 0 instead of −1."
  },
  hints: {
    h1: `<p>Read the trains in departure order, the way the control office sees them leave. When a new train leaves, which of the earlier trains might it overtake, and which of those already have an answer?</p>`,
    h2: `<p>Keep the trains that have not been overtaken yet, most recent first. If the new train is due before the most recent waiting train, it is that train's first overtaker. What order do the arrival times of the waiting trains have, and when can you stop checking?</p>`,
    idea: `<p>A stack of indices, with the answers initialised to −1. For each train <code>i</code>: while the stack is not empty and <code>arrival[top] &gt; arrival[i]</code>, pop <code>top</code> and set its answer to <code>i</code>. Then push <code>i</code>. This is "next strictly smaller element" with the index as the answer.</p>`
  },
  steps: [
    { label: "Start every answer at −1", html: `<p><code>Arrays.fill(answer, -1)</code>. A train that is never popped keeps −1, so the end of the scan needs no extra pass.</p>` },
    { label: "Keep the waiting trains on a stack", html: `<p>An <code>ArrayDeque&lt;Integer&gt;</code> of train indices that no later train has overtaken yet, most recently departed on top.</p>` },
    { label: "Let the new train resolve the trains it beats", html: `<p>While the top train is due strictly after train <code>i</code>, pop it and record <code>i</code> as its answer. Stop at the first waiting train that is due at the same time or earlier: every train below it is due no later still, so train <code>i</code> overtakes none of them.</p>` },
    { label: "Make the new train wait", html: `<p>Push <code>i</code>. Nothing after it has been seen yet, so it has not been overtaken.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Before train <code>i</code> is processed: (1) the stack holds exactly the trains before <code>i</code> that no train before <code>i</code> overtakes, latest on top; (2) their arrival times never decrease from bottom to top; (3) every train not on the stack already has its correct answer.</p>
<p><b>Maintenance.</b> Train <code>i</code> pops waiting trains while the top is due strictly later than it. A popped train <code>t</code> was not overtaken by any train before <code>i</code>, by (1), and train <code>i</code> arrives before it, so <code>i</code> is the smallest later index with an earlier arrival: its answer is correct, keeping (3). The loop stops at a train due no later than train <code>i</code>; by (2) all trains below it are due no later either, so train <code>i</code> overtakes none of them and they rightly stay. After the pops the top is due no later than train <code>i</code>, so pushing <code>i</code> keeps (2), and it keeps (1) because no train has passed train <code>i</code> yet.</p>
<p><b>Termination.</b> After the last train, the trains still on the stack are overtaken by nobody, and their answers are still −1, which is correct; all other answers are correct by (3).</p>`,
  complexity: `<p><b>Time:</b> each train is pushed once and popped at most once, so the inner <code>while</code> runs at most n times over the whole scan, whatever the times. <code>ArrayDeque</code> push, pop and peek are O(1) (push amortised). <code>Arrays.fill</code> is O(n). Total O(n).</p>
<p><b>Space:</b> O(n) for the answer and, in the worst case, for the stack: when the trains arrive in departure order, every train waits until the end. The stack holds boxed <code>Integer</code> indices; an <code>int[]</code> with a top pointer would avoid the boxing.</p>`,
  traceNote: `<p>Each row is one train after it has been pushed; the waiting column is the stack, top first, as <code>train:arrival</code>. Train 1 overtakes train 0 straight away. Train 3 (480) overtakes trains 2 and 1 in one go and is left alone on the stack. Train 5 overtakes train 4 but not train 3, which stays to the end and keeps −1. Read top first, the arrival times in the waiting column never increase.</p>`,
  wrong: [
    {
      id: "w1", label: "Counting an equal arrival as overtaking", defect: "contract",
      find: "arrival[waiting.peek()] > arrival[i]",
      replace: "arrival[waiting.peek()] >= arrival[i]",
      why: `<p>With <code>&gt;=</code>, a later train due at the same minute pops the waiting train and is recorded as its overtaker. In [300, 300] train 0 gets 1, but the two trains arrive together, so the answer is [−1, −1]. The contract says strictly earlier; ties are exactly where the strictness shows.</p>`,
      test: { a: [[300, 300]], e: [-1, -1] }, stress: true
    },
    {
      id: "w2", label: "Leaving the answers at Java's default 0", defect: "edge-case",
      find: "        Arrays.fill(answer, -1);                               // trains that are never overtaken\n",
      replace: "",
      why: `<p>A new <code>int[]</code> holds 0 in every cell, and the stack only writes answers for trains that are overtaken. Every train that is never overtaken keeps 0, which reads as "overtaken by train 0", impossible since train 0 leaves first. In [100, 200] the answer must be [−1, −1], not [0, 0]. Daily Temperatures (LeetCode 739) hides this bug, because its "none" value happens to be 0.</p>`,
      test: { a: [[100, 200]], e: [-1, -1] }
    },
    {
      id: "w3", label: "Resolving at most one waiting train", defect: "invariant",
      find: "            while (!waiting.isEmpty() && arrival[waiting.peek()] > arrival[i]) {",
      replace: "            if (!waiting.isEmpty() && arrival[waiting.peek()] > arrival[i]) {",
      why: `<p>A fast train can overtake many waiting trains at once. With <code>if</code>, train 2 in [5, 6, 1] resolves only train 1, and train 0 stays on the stack under train 2 forever: the answer is [−1, 2, −1] instead of [2, 2, −1]. The stack's arrival times then stop being ordered, which is the invariant this loop exists to restore.</p>`,
      test: { a: [[5, 6, 1]], e: [2, 2, -1] }, stress: true
    },
    {
      id: "w4", label: "Scanning the later trains for every train", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] firstOvertaker(int[] arrival) {\n        int n = arrival.length;\n        int[] answer = new int[n];\n        Arrays.fill(answer, -1);\n        for (int i = 0; i < n; i++) {\n            for (int j = i + 1; j < n; j++) {\n                if (arrival[j] < arrival[i]) { answer[i] = j; break; }\n            }\n        }\n        return answer;\n    }\n}\n",
      why: `<p>Correct, and quick when overtaking is common. But when the trains arrive in the order they left, no scan ever stops early: about 5·10⁹ comparisons for 10⁵ trains. The stack touches each train only twice.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Daily Temperatures (LeetCode 739):</b> the mirror image, the next strictly <i>greater</i> value, with the distance instead of the index. The pop condition flips, and there the default 0 is the right answer for "none".</p>`,
    `<p><b>The last train each train overtakes:</b> for each train, the latest earlier-departing train due after it. That is the previous strictly greater element: in the same left-to-right scan, after the pops of a version that keeps arrival times falling, the top of the stack is the answer.</p>`,
    `<p><b>How many trains overtake each train:</b> count the later trains with an earlier arrival. That counts inversions, so no stack can do it alone; scan from the right with a Fenwick tree over the compressed times, O(n log n), as in Count of Smaller Numbers After Self (LeetCode 315).</p>`,
    `<p><b>Car Fleet (LeetCode 853):</b> cars that catch up with the car ahead merge into a fleet. Sort by starting position, compute each car's arrival time, and keep a stack of fleet arrival times, the same "who is still ahead of whom" reasoning.</p>`
  ],
  explain: `<p>"For each train I need the first later train, in departure order, that is due strictly earlier: that's the next strictly smaller element, returning its index. Scanning forward from every train is quadratic when nobody overtakes, so I go through the trains in departure order and keep the ones not yet overtaken on a stack of indices. When a new train leaves, it overtakes exactly the waiting trains that are due later than it, and those are on top, so I pop them while the top's arrival is strictly greater and record the new train as their answer. Then I push the new train. The invariant is that the waiting trains' arrival times never decrease from bottom to top, which is why I can stop at the first one that isn't later. I start all answers at minus one, because Java's default zero would mean train zero, and trains left on the stack at the end are never overtaken. Each train is pushed and popped once, so it's O(n) time and space. I'd test equal arrival times, trains arriving in departure order, and one fast train at the end that overtakes everyone."</p>`,
  followups: [
    { q: "How would you count, for each train, how many later trains overtake it?", a: "That is the number of later trains with a smaller arrival time, an inversion count per element. Scan from the right with a Fenwick tree over the compressed arrival times and query how many smaller times are already inside: O(n log n)." },
    { q: "What if the trains are reported one by one as they leave, and the office wants each answer as soon as it is known?", a: "The stack already works that way: when a train's arrival time comes in, every train it pops is answered at that moment and the answer is final. The trains still on the stack are exactly those not yet overtaken." }
  ],
  insight: {
    trigger: "For each item, the first later item that is strictly smaller (or larger), reported as an index.",
    technique: "A monotonic stack of the unresolved indices: each new item pops, and answers, every waiting item it beats.",
    invariant: "The waiting items' values never decrease from bottom to top; each index is pushed once and popped once.",
    trap: ">= instead of > for ties, if instead of while, and leaving unanswered entries at 0 instead of −1."
  },
  related: ["P0739", "P0496", "P0853", "P0315"]
};
