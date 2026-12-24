export default {
  id: "P0739",
  source: "LeetCode 739",
  site: "leetcode",
  num: 739,
  title: "Daily Temperatures",
  url: "https://leetcode.com/problems/daily-temperatures/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["monotonic-stack"],
  module: "m11",
  seenInGuide: true,

  contract: `<p>You get the daily temperatures <code>temperatures[0..n)</code>. Return an array <code>answer</code> of the same length where <code>answer[i]</code> is the number of days you must wait after day <code>i</code> until a <b>strictly</b> warmer day. If no later day is warmer, <code>answer[i]</code> is 0.</p>`,
  clarify: [
    { q: "Does a day with the same temperature count as warmer?", a: "No, it must be strictly warmer. In [65, 65, 66] the first day waits 2 days, not 1." },
    { q: "Do you want the distance or the index of the warmer day?", a: "The distance: the warmer day's index minus i." },
    { q: "What is the answer for a day that is never beaten, such as the last day?", a: "0. Conveniently, a new int array already holds 0 everywhere." },
    { q: "How large can n be, and what range do the temperatures have?", a: "n is up to 10⁵ and each temperature is between 30 and 100, so equal temperatures are very common." }
  ],
  constraints: `<p>1 ≤ <code>temperatures.length</code> ≤ 10⁵ · 30 ≤ <code>temperatures[i]</code> ≤ 100</p>`,
  target: `<p>n = 10⁵ makes O(n²) a poor bet: when a long cold spell waits for a single warm day at the end, walking forward from every day costs about n²/2 = 5·10⁹ comparisons. Such a tight forward scan can still squeeze through at this size, but it is quadratic, and doubling n would quadruple its time. The target is O(n). Because the temperatures take only 71 values, an O(71·n) scan would also be fast, but the monotonic stack is O(n) and works for any values.</p>`,
  handExample: {
    input: "temperatures = [74, 72, 72, 75, 71]",
    answer: "[3, 2, 1, 0, 0]",
    accept: ["[3, 2, 1, 0, 0]", "3, 2, 1, 0, 0", "3 2 1 0 0"],
    explain: `<p>The first day warmer than 74 is the 75 on day 3, so day 0 waits 3 days. Both 72s are also first beaten by the 75: day 1 waits 2 and day 2 waits 1 (the second 72 is equal, not warmer, so it does not answer day 1). Nothing after the 75 or the 71 is warmer, so both get 0.</p>`
  },
  six: {
    contract: "For each day, the distance to the next strictly warmer day, or 0 if there is none.",
    constraints: "n ≤ 10⁵, temperatures in [30, 100] with many repeats: O(n) or O(n log n).",
    example: "[74, 72, 72, 75, 71] → [3, 2, 1, 0, 0]; [65, 65, 66] → [2, 1, 0].",
    brute: "From each day, walk forward until a warmer day: O(n²) time in the worst case, O(1) extra space.",
    bottleneck: "The forward walks look at the same days again and again. Instead, keep the days that are still waiting; a new day answers the waiting days it beats, and those never need to be looked at again.",
    invariant: "The stack holds the days that have not yet seen a warmer day, latest on top, with temperatures that never increase from bottom to top. It breaks with <= (equal days answer each other) and with if instead of while (some beaten days stay on the stack)."
  },
  hints: {
    h1: `<p>Read the days from left to right, as they happen. When a new day arrives, which earlier days could it be the answer for, and which of those have already been answered?</p>`,
    h2: `<p>Keep the days that are still waiting for a warmer day. If a new day is warmer than the most recent waiting day, it answers that day; then look at the next most recent one. What order do the temperatures of the waiting days have, and which data structure keeps "most recent first"?</p>`,
    idea: `<p>A stack of indices. For each day <code>i</code>: while the stack is not empty and <code>temperatures[top] &lt; temperatures[i]</code>, pop <code>j</code> and set <code>answer[j] = i - j</code>. Then push <code>i</code>. Days left on the stack at the end keep the default 0.</p>`
  },
  steps: [
    { label: "Keep the waiting days on a stack", html: `<p>Use an <code>ArrayDeque&lt;Integer&gt;</code> of day indices, not temperatures: the index gives both the temperature (through the array) and the distance.</p>` },
    { label: "Let each new day answer the days it beats", html: `<p>While the top day is strictly colder than day <code>i</code>, pop it as <code>j</code> and record <code>answer[j] = i - j</code>. Stop at the first waiting day that is as warm or warmer: every day below it is at least as warm too, so day <code>i</code> cannot answer any of them.</p>` },
    { label: "Make the new day wait", html: `<p>Push <code>i</code>. Day <code>i</code> has not seen a warmer day yet, and it is now the most recent waiting day.</p>` },
    { label: "Leave the never-beaten days at 0", html: `<p>When the loop ends, the days still on the stack have no warmer day after them. Their entries are already 0, so no extra pass is needed.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Before day <code>i</code> is processed: (1) the stack holds exactly the days before <code>i</code> that have no strictly warmer day in the range up to <code>i − 1</code>, most recent on top; (2) their temperatures never increase from bottom to top; (3) every day not on the stack already has its correct answer.</p>
<p><b>Initialisation.</b> Before day 0 there are no days, so all three parts hold.</p>
<p><b>Maintenance.</b> Day <code>i</code> pops waiting days while the top is strictly colder. Each popped day <code>j</code> had no warmer day before <code>i</code> by (1), and day <code>i</code> is warmer, so <code>i</code> is its first warmer day and <code>i − j</code> is correct, which keeps (3). The loop stops at a day that is at least as warm as day <code>i</code>; by (2), every day below it is at least as warm too, so day <code>i</code> answers none of them and they correctly stay. Pushing <code>i</code> keeps (2), because the new top is no warmer than the day below it, and keeps (1), because day <code>i</code> has no warmer day yet.</p>
<p><b>Termination.</b> After day n − 1, the days still on the stack have no warmer day at all, so 0 is correct for them, and by (3) every other day was answered correctly.</p>`,
  complexity: `<p><b>Time:</b> the inner <code>while</code> can pop many days at once, but every index is pushed exactly once and popped at most once over the whole run, so the total number of pops is at most n. Each push, pop and peek on an <code>ArrayDeque</code> is O(1) (push is amortised, because the array doubles when full). Total O(n): the nested loop costs O(1) per day on average, not O(n).</p>
<p><b>Space:</b> O(n) for the answer and for the stack in the worst case, when the temperatures never rise and every day waits until the end. The stack holds boxed <code>Integer</code> indices; Java caches only −128 to 127, so most are separate 16-byte objects. An <code>int[]</code> used as a stack with a top index avoids that.</p>`,
  traceNote: `<p>Each row is one day. The waiting column shows the stack after the day is pushed, top first, as <code>day:temp</code>. Watch day 3: the 68 answers both 66s, and then stops at the 70. Day 4 answers the 68 and the 70. In every row, read from the top, the temperatures in the waiting column never fall.</p>`,
  wrong: [
    {
      id: "w1", label: "Treating an equal day as warmer", defect: "contract",
      find: "temperatures[waiting.peek()] < temperatures[i]",
      replace: "temperatures[waiting.peek()] <= temperatures[i]",
      why: `<p>With <code>&lt;=</code>, a day of equal temperature pops the waiting day and "answers" it. In [65, 65] the first day gets 1, but the second day is not warmer, so the answer is [0, 0]. The contract says strictly warmer, and with only 71 possible temperatures, equal neighbours are everywhere.</p>`,
      test: { a: [[65, 65]], e: [0, 0] }, stress: true
    },
    {
      id: "w2", label: "Popping at most one day", defect: "invariant",
      find: "            while (!waiting.isEmpty() && temperatures[waiting.peek()] < temperatures[i]) {",
      replace: "            if (!waiting.isEmpty() && temperatures[waiting.peek()] < temperatures[i]) {",
      why: `<p>A warm day can answer many waiting days at once. With <code>if</code>, the 75 in [71, 70, 75] answers only the 70; the 71 stays on the stack below a pushed 75, so the stack's temperatures now increase upwards and the invariant is broken. The 71 is never answered: the result is [0, 1, 0] instead of [2, 1, 0].</p>`,
      test: { a: [[71, 70, 75]], e: [2, 1, 0] }, stress: true
    },
    {
      id: "w3", label: "Recording the warmer day's index instead of the wait", defect: "contract",
      find: "                answer[j] = i - j;                           // day i is the first warmer day after j",
      replace: "                answer[j] = i;                               // the index of the warmer day",
      why: `<p>The stack logic is right, but the contract asks how many days to <i>wait</i>, which is the distance <code>i − j</code>, not the index <code>i</code>. The two agree only for day 0, so a test that starts with an answer for day 0 hides the bug: [50, 60] gives [1, 0] either way. In [50, 40, 60] day 1 waits 1 day, but this version says 2. Next-greater problems differ exactly here (a value, an index or a distance), so restate the output before coding.</p>`,
      test: { a: [[50, 40, 60]], e: [2, 1, 0] }
    }
  ],
  variations: [
    `<p><b>Next Greater Element I (LeetCode 496):</b> run the same stack over <code>nums2</code>, store each value's next greater value in a <code>HashMap</code>, and answer the queries for <code>nums1</code> from the map.</p>`,
    `<p><b>Next Greater Element II (LeetCode 503):</b> the array is circular. Loop <code>i</code> from 0 to 2n − 1, read <code>nums[i % n]</code>, and push indices only during the first n steps; the second pass lets the first elements answer the last ones.</p>`,
    `<p><b>Online Stock Span (LeetCode 901):</b> look to the left instead: for each price, how many consecutive days up to today had a price at most today's. Keep a stack of (price, span) and merge every smaller-or-equal entry into the new one.</p>`,
    `<p><b>Overtaking Trains (Rail Saathi RS09):</b> the next strictly <i>smaller</i> value to the right, returning its index and −1 for none. The pop condition flips, and the default 0 of a new array is now a wrong answer, so unanswered entries must be set to −1.</p>`
  ],
  explain: `<p>"For each day I need the next strictly warmer day to its right. The brute force walks forward from every day, which is quadratic during a long cold spell, so instead I process days left to right and keep the days that are still waiting for an answer on a stack of indices. When a new day arrives, it's the answer for every waiting day that is colder, and those are exactly the ones on top, so I pop them while the top is strictly colder and record the distance. Then I push the new day. The invariant is that the stack holds the days without a warmer day yet, and their temperatures never increase from bottom to top, which is why I can stop at the first waiting day that isn't colder. Each index is pushed once and popped at most once, so it's O(n) time overall, and O(n) space for the stack in the worst case. Days left on the stack keep zero. I'd test equal temperatures, a strictly falling run, and one hot day after a long cold spell."</p>`,
  followups: [
    { q: "Can you do it without the stack, in O(1) extra space besides the answer?", a: "Yes: go from right to left. For day i, start at j = i + 1 and, while temperatures[j] ≤ temperatures[i] and answer[j] > 0, jump to j + answer[j], because no day in between can be warmer than day j. Stop when you find a warmer day or reach a day with answer 0 that is not warmer (then the answer is 0). It is also O(n) amortised." },
    { q: "What if the temperatures arrive one day at a time and each answer must be reported as soon as it is known?", a: "The stack already works that way: when a day arrives, every day it pops is answered at that moment, and the days still on the stack are exactly those still waiting. Memory is the number of waiting days." }
  ],
  insight: {
    trigger: "For every element, the next element to the right that is greater (or smaller), or the distance to it.",
    technique: "A monotonic stack of indices still waiting for an answer; each new element pops, and answers, every waiting element it beats.",
    invariant: "The stack holds the unanswered indices, and their values never increase from bottom to top; each index is pushed once and popped once.",
    trap: "<= instead of < when the comparison must be strict, and if instead of while."
  },
  related: ["P0496", "P0503", "P0901", "RS09"]
};
