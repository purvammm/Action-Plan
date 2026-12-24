export default {
  id: "P0155",
  source: "LeetCode 155",
  site: "leetcode",
  num: 155,
  title: "Min Stack",
  url: "https://leetcode.com/problems/min-stack/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["stack", "design"],
  module: "m11",

  contract: `<p>Design a class <code>MinStack</code> that behaves like an ordinary stack of <code>int</code> values (<code>push</code>, <code>pop</code> and <code>top</code>) and can also report the smallest value currently on the stack with <code>getMin()</code>. Every one of the four operations must run in O(1) time. <code>pop</code> removes the top value and returns nothing.</p>`,
  clarify: [
    { q: "Will pop, top or getMin be called on an empty stack?", a: "No, LeetCode promises the stack is non-empty for those calls, so no error handling is needed." },
    { q: "What range can the values take?", a: "The whole int range, from −2³¹ to 2³¹ − 1. That rules out tricks that store differences in an int, and it matters for boxed Integer comparisons, because Java caches only −128 to 127." },
    { q: "Can the same value be pushed several times, including the minimum?", a: "Yes. If the minimum is pushed twice and popped once, the minimum is still that value. Duplicates are the main edge case." },
    { q: "Does O(1) mean every call, or on average?", a: "Every call. Scanning the stack in getMin, or after popping the minimum, is not allowed." }
  ],
  constraints: `<p>−2³¹ ≤ <code>val</code> ≤ 2³¹ − 1 · <code>pop</code>, <code>top</code> and <code>getMin</code> are only called on a non-empty stack · at most 3·10⁴ calls in total</p>`,
  target: `<p>3·10⁴ calls is small, so a getMin that scans the stack (up to 1.5·10⁴ values, about 2·10⁸ steps in all) might even pass LeetCode's tests. The contract asks for O(1) per call anyway, and the course's second performance test uses 2·10⁵ calls so that a scanning getMin (about 5·10⁹ steps) times out. The constant-time design keeps the answer to getMin ready at all times, at the cost of O(n) extra space.</p>`,
  handExample: {
    input: "push(4), push(1), push(6), getMin(), pop(), pop(), getMin(). What do the two getMin calls return?",
    answer: "1, 4",
    accept: ["1, 4", "[1, 4]", "1 4"],
    explain: `<p>After the three pushes the stack is 4, 1, 6 (bottom to top) and its minimum is 1. The first pop removes 6 and the second removes 1, so only 4 is left and the minimum goes back to 4. A single <code>min</code> variable would still say 1: the stack must remember what the minimum was before 1 arrived.</p>`
  },
  six: {
    contract: "A stack with push, pop, top and getMin, each O(1) in the worst case; the minimum must be correct after any sequence of pops.",
    constraints: "Values across the whole int range, at most 3·10⁴ calls, non-empty for pop, top and getMin: O(1) per call, O(n) space is fine.",
    example: "push 4, push 1, push 6, getMin → 1, pop, pop, getMin → 4.",
    brute: "An ordinary stack, and getMin scans every value: O(1) for push, pop and top, O(n) for getMin.",
    bottleneck: "getMin recomputes a minimum it could have known: the minimum only changes when a push brings a new smallest value or a pop removes the current one. Remember the earlier minimums on a second stack.",
    invariant: "mins holds the values that were ≤ everything below them when pushed, so its top is the current minimum. It breaks with < instead of <= (duplicates of the minimum) and with Integer == Integer when popping."
  },
  hints: {
    h1: `<p>When a pop removes the current minimum, the new minimum is the minimum of the stack <i>as it was before that value was pushed</i>. What could you save at push time so that you never have to search for it?</p>`,
    h2: `<p>Keep a second stack of minimums next to the main stack. A pushed value needs to go onto it only if it is a new minimum, that is, not larger than the current minimum. Think carefully about a value equal to the current minimum, and about when to pop from the second stack.</p>`,
    idea: `<p>On <code>push(val)</code>: push onto <code>values</code>, and also onto <code>mins</code> if <code>mins</code> is empty or <code>val &lt;= mins.peek()</code>. On <code>pop()</code>: pop <code>values</code> into an <code>int</code>, and pop <code>mins</code> too if that value equals <code>mins.peek()</code>. <code>top()</code> is <code>values.peek()</code> and <code>getMin()</code> is <code>mins.peek()</code>.</p>`
  },
  steps: [
    { label: "Keep two stacks", html: `<p><code>values</code> is the ordinary stack. <code>mins</code> stores the "record" values: each value that was smaller than or equal to every value below it when it was pushed. Its top is always the current minimum.</p>` },
    { label: "Push: record a new minimum", html: `<p>Push <code>val</code> onto <code>values</code>. If <code>mins</code> is empty or <code>val &lt;= mins.peek()</code>, push it onto <code>mins</code> as well. The <code>&lt;=</code> matters: a second copy of the minimum must be recorded, or popping the first copy would forget that the minimum is still there.</p>` },
    { label: "Pop: retire the minimum if it leaves", html: `<p>Pop into an <code>int</code>: <code>int val = values.pop()</code>. If <code>val == mins.peek()</code>, pop <code>mins</code> too. Because <code>val</code> is an <code>int</code>, the <code>Integer</code> on the other side is unboxed and the numbers are compared, not the objects.</p>` },
    { label: "Read without changing anything", html: `<p><code>top()</code> returns <code>values.peek()</code> and <code>getMin()</code> returns <code>mins.peek()</code>. Both are single O(1) reads.</p>` }
  ],
  correctness: `<p>Call a value on the stack a <i>record</i> if it is smaller than or equal to every value below it. Let m be the minimum of the stack.</p>
<p><b>Invariant.</b> <code>mins</code> holds exactly the records, in stack order, with the topmost record on top; and the topmost record equals m.</p>
<p><b>Why the topmost record is the minimum.</b> Let r be the topmost record. Every value above r is not a record, so it is larger than the minimum of the values below it. Going up from r, the running minimum therefore never changes: it stays r. So m = r.</p>
<p><b>Push.</b> The new value is a record exactly when it is ≤ every value already on the stack, that is, when it is ≤ m = <code>mins.peek()</code> (or the stack is empty). That is the condition the code tests, so <code>mins</code> gains exactly the new record, on top, and the old records are unaffected because the values below them did not change.</p>
<p><b>Pop.</b> The removed value v is the top of the stack. If v is a record, it is the topmost one, so it equals <code>mins.peek()</code> and the code removes it from <code>mins</code>. If v is not a record, it is larger than the minimum of the values below it, which is m = <code>mins.peek()</code>, so the test <code>v == mins.peek()</code> is false and <code>mins</code> is left alone. Either way <code>mins</code> again holds exactly the records. This is why the push test must be <code>&lt;=</code>: with <code>&lt;</code>, a second copy of the minimum would be a record that is missing from <code>mins</code>, and popping it would remove the first copy's entry.</p>
<p><b>Conclusion.</b> <code>getMin()</code> returns the topmost record, which is m.</p>`,
  complexity: `<p><b>Time:</b> each method does at most two <code>ArrayDeque</code> operations (<code>push</code>, <code>pop</code>, <code>peek</code>, <code>isEmpty</code>) and one comparison, so every call is O(1). <code>push</code> is O(1) amortised, because the deque's array doubles when it fills; the doubling cost spread over the pushes is a constant per push.</p>
<p><b>Space:</b> O(n) for <code>values</code>, plus up to n entries in <code>mins</code> when the values arrive in non-increasing order. Each entry is a reference to a boxed <code>Integer</code> (16 bytes for values outside −128 to 127). Storing a pair (value, minimum so far) for every push is simpler and uses about twice the memory; this version only pays for the records.</p>`,
  traceNote: `<p>Each row is one call, with both stacks shown top first. The second 3 goes onto <code>mins</code> because 3 ≤ 3. When 8 is popped nothing happens to <code>mins</code>, since 8 is not the minimum. The two pops of 3 each remove one entry from <code>mins</code>, and only after the second one does the minimum go back to 5.</p>`,
  wrong: [
    {
      id: "w1", label: "Recording only strictly smaller minimums", defect: "edge-case",
      find: "val <= mins.peek()) mins.push(val);   // <=: a repeated minimum goes on too",
      replace: "val < mins.peek()) mins.push(val);    // strictly smaller only",
      why: `<p>With <code>&lt;</code>, a second copy of the minimum is not recorded. After push(2), push(2), pop, the pop sees 2 == <code>mins.peek()</code> and removes the only entry, although a 2 is still on the stack. <code>mins</code> is now empty, so <code>getMin()</code> unboxes <code>null</code> and throws a <code>NullPointerException</code>; with other values it would return a minimum that is too large.</p>`,
      test: { ops: ["MinStack", "push", "push", "pop", "getMin"], a: [[], [2], [2], [], []], e: [null, null, null, null, 2] }
    },
    {
      id: "w2", label: "Comparing two Integer objects with ==", defect: "collection-trap",
      find: "        int val = values.pop();\n        if (val == mins.peek()) mins.pop();          // int == Integer unboxes, so values are compared",
      replace: "        if (values.pop() == mins.peek()) mins.pop(); // Integer == Integer compares references",
      why: `<p>Both sides are now <code>Integer</code> objects, so <code>==</code> asks whether they are the same object. Each push boxes the value separately for the two stacks, and Java reuses boxes only for −128 to 127. For push(500), push(300), pop, the two boxes of 300 are different objects, the minimum is never popped, and <code>getMin()</code> still returns 300. LeetCode's small sample values happen to fall inside the cache, which is why this bug often passes the examples. Unbox into an <code>int</code>, or use <code>equals</code>.</p>`,
      test: { ops: ["MinStack", "push", "push", "pop", "getMin"], a: [[], [500], [300], [], []], e: [null, null, null, null, 500] }
    },
    {
      id: "w3", label: "Keeping a single min variable", defect: "invariant",
      code: "import java.util.*;\n\nclass MinStack {\n    private final ArrayDeque<Integer> values = new ArrayDeque<>();\n    private int min = Integer.MAX_VALUE;\n\n    public void push(int val) {\n        values.push(val);\n        min = Math.min(min, val);\n    }\n\n    public void pop() {\n        values.pop();                // the minimum may have just left, but min still holds it\n    }\n\n    public int top() {\n        return values.peek();\n    }\n\n    public int getMin() {\n        return min;\n    }\n}\n",
      why: `<p>One variable can follow the minimum as values arrive, but it cannot go back when the minimum leaves: after push(2), push(1), pop, it still says 1, a value that is no longer on the stack. Restoring the old minimum needs to know the minimum of the stack below, for every level that might become the top again. That is exactly what the second stack stores.</p>`,
      test: { ops: ["MinStack", "push", "push", "pop", "getMin"], a: [[], [2], [1], [], []], e: [null, null, null, null, 2] }
    },
    {
      id: "w4", label: "Scanning the stack in getMin", defect: "too-slow",
      code: "import java.util.*;\n\nclass MinStack {\n    private final ArrayDeque<Integer> values = new ArrayDeque<>();\n\n    public void push(int val) {\n        values.push(val);\n    }\n\n    public void pop() {\n        values.pop();\n    }\n\n    public int top() {\n        return values.peek();\n    }\n\n    public int getMin() {\n        int min = Integer.MAX_VALUE;\n        for (int v : values) min = Math.min(min, v);   // looks at every value\n        return min;\n    }\n}\n",
      why: `<p>This is always correct, but <code>getMin</code> is O(n), which the contract forbids. With 10⁵ values on the stack, 5·10⁴ calls to <code>getMin</code> read about 5·10⁹ values (each one unboxed). The two-stack design answers in one <code>peek</code>.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Pairs instead of records:</b> push a pair (value, minimum so far) for every value, for example two parallel <code>int</code> arrays with one size counter. Every pop simply removes one pair, so there is no equality test and no <code>&lt;=</code> subtlety, at the cost of storing a minimum for every value.</p>`,
    `<p><b>Max Stack and similar queries:</b> the same idea answers getMax, or the minimum under any associative operation that has no inverse (gcd, bitwise AND), because each level stores the answer for the stack below it. Adding a <code>popMax</code> that removes the maximum from the middle needs a different design (a <code>TreeMap</code> plus a doubly linked list), O(log n) per call.</p>`,
    `<p><b>A queue with a minimum:</b> build the queue from two min stacks, as in Implement Queue using Stacks (LeetCode 232); the minimum is the smaller of the two stacks' minimums. This gives the sliding-window minimum in amortised O(1), an alternative to the monotonic deque.</p>`,
    `<p><b>Design a Stack With Increment Operation (LeetCode 1381):</b> another stack with an extra query, solved by storing pending increments per level and applying them lazily on pop, again O(1) per call.</p>`
  ],
  explain: `<p>"A normal stack gives me push, pop and top in O(1); the problem is getMin, especially after the minimum is popped, because then I need the minimum of what's left. So I remember earlier minimums on a second stack. When I push a value that's less than or equal to the current minimum, I push it onto the min stack as well. When I pop a value that equals the top of the min stack, I pop that too. Less than or equal matters, because if the minimum is pushed twice and popped once, it's still the minimum. The invariant is that the min stack holds exactly the values that were no bigger than everything below them, so its top is the current minimum. In Java I pop into an int before comparing, because comparing two Integer objects with double equals compares references, and that breaks for values outside minus 128 to 127. Every call is a constant number of deque operations, so O(1), with O(n) extra space in the worst case. I'd test a repeated minimum, a pop that removes the minimum, and values bigger than 127."</p>`,
  followups: [
    { q: "Can you do it with O(1) extra space beyond the stack itself?", a: "Yes: keep one variable min and push every value as its difference from min, val − min, in a long. A negative difference means the value became the new minimum, and on pop it lets you recover the previous minimum as min − difference. It needs long arithmetic, because the difference of two ints can overflow an int, and it is harder to explain and verify. The record stack is the better interview answer unless space is the point of the question." },
    { q: "How would you make it safe for several threads?", a: "Guard every method with one lock, because push and pop must update both stacks together; otherwise a getMin between the two updates could see a value that is not on the stack. A ConcurrentLinkedDeque per stack would not help, since the two stacks must change atomically as a pair." }
  ],
  insight: {
    trigger: "A stack, or any undoable sequence, that must answer \"what is the minimum (or best) right now?\" in O(1), even after removals.",
    technique: "A second stack that records each new minimum at push time (val <= current minimum) and retires it when that value is popped.",
    invariant: "The min stack holds the values that were ≤ everything below them; its top is the current minimum.",
    trap: "< instead of <= for repeated minimums, comparing two Integer objects with ==, and a single min variable that cannot go back."
  },
  related: ["P0232", "P0146", "P1381", "P0239"]
};
