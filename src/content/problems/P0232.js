export default {
  id: "P0232",
  source: "LeetCode 232",
  site: "leetcode",
  num: 232,
  title: "Implement Queue using Stacks",
  url: "https://leetcode.com/problems/implement-queue-using-stacks/",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["stack", "design", "queue"],
  module: "m11",

  contract: `<p>Build a first-in, first-out queue <code>MyQueue</code> using only stacks, and only their stack operations: push onto the top, look at or remove the top, size and is-empty. <code>push(x)</code> adds <code>x</code> at the back, <code>pop()</code> removes and returns the front item, <code>peek()</code> returns the front item without removing it, and <code>empty()</code> says whether the queue holds no items. The follow-up asks for <b>amortised</b> O(1) time per call: any sequence of n calls must take O(n) time in total, even if a single call is sometimes slower.</p>`,
  clarify: [
    { q: "Will pop or peek ever be called on an empty queue?", a: "No, LeetCode promises every pop and peek is valid. So the code does not need an error path, though a real class would throw NoSuchElementException." },
    { q: "May I use an ArrayDeque as a queue directly?", a: "Not for this exercise: the point is to build FIFO behaviour from LIFO stacks. ArrayDeque is fine as the stack, as long as you only use push, pop, peek and isEmpty on it." },
    { q: "Does every call have to be O(1)?", a: "The follow-up asks for amortised O(1): n calls in O(n) total. One pop may move many items, as long as each item is moved only once over its lifetime." },
    { q: "What values are pushed?", a: "Digits from 1 to 9, and at most 100 calls in LeetCode's tests. The values do not matter to the design." }
  ],
  constraints: `<p>1 ≤ <code>x</code> ≤ 9 · at most 100 calls to <code>push</code>, <code>pop</code>, <code>peek</code> and <code>empty</code> · every <code>pop</code> and <code>peek</code> is called on a non-empty queue · only standard stack operations may be used</p>`,
  target: `<p>100 calls is tiny, so even O(n) work per call passes LeetCode's own tests. The real target is the follow-up: amortised O(1) per call, which means each item may be moved between stacks a constant number of times in total. The course's performance tests use 2·10⁵ calls (far beyond LeetCode's limit) so that a design that moves items back and forth on every call, about 10¹⁰ moves, times out.</p>`,
  handExample: {
    input: "push(1), push(2), pop(), push(3), pop(), pop(). What do the three pops return?",
    answer: "1, 2, 3",
    accept: ["1, 2, 3", "[1, 2, 3]", "1 2 3"],
    explain: `<p>A queue releases items in arrival order, whatever the interleaving: 1 arrived first, then 2, then 3. Inside the two-stack design, the first pop moves 2 and 1 into the output stack (1 on top) and returns 1. The second pop finds 2 still waiting there and returns it, even though 3 has arrived in the meantime. Only the third pop moves 3 across.</p>`
  },
  six: {
    contract: "A FIFO queue from stacks: push to the back, pop and peek the front, empty; only stack operations; amortised O(1) per call.",
    constraints: "At most 100 calls with values 1 to 9, so correctness matters more than speed for LeetCode; the follow-up asks for O(n) total time over n calls.",
    example: "push 1, push 2, pop → 1, push 3, pop → 2, pop → 3.",
    brute: "Keep all items in one stack and, for every pop or peek, pour them into a second stack to reach the oldest, then pour them back: O(n) per call, O(n) space.",
    bottleneck: "Pouring back is wasted work: after one pour the second stack already holds the items oldest first. Leave them there and serve pops from it until it is empty.",
    invariant: "The queue, front to back, is out from top to bottom, then in from bottom to top; items move from in to out only when out is empty. It breaks if you refill while out still holds items, or if empty() checks only one stack."
  },
  hints: {
    h1: `<p>Pour a stack of plates onto another stack and the order is reversed: the plate that was at the bottom is now on top. What does reversing do to the oldest item?</p>`,
    h2: `<p>Use two stacks: <code>in</code> receives every push, and <code>out</code> serves pops and peeks. Write down which items, in which order, each stack holds. When is it safe to move items from <code>in</code> to <code>out</code> without breaking the order?</p>`,
    idea: `<p>Push onto <code>in</code>. For <code>pop</code> and <code>peek</code>, if <code>out</code> is empty, move every item from <code>in</code> to <code>out</code>; then use <code>out</code>'s top. Never move items while <code>out</code> still holds some. <code>empty()</code> is true only when both stacks are empty. Each item is moved at most once, so n calls cost O(n) in total.</p>`
  },
  steps: [
    { label: "Choose the two stacks", html: `<p>Two <code>ArrayDeque&lt;Integer&gt;</code>s used only as stacks: <code>in</code> holds newly pushed items with the newest on top; <code>out</code> holds older items with the oldest on top.</p>` },
    { label: "Push: always onto in", html: `<p><code>push(x)</code> is <code>in.push(x)</code>, one O(1) step. The new item is the back of the queue, and the back is the top of <code>in</code>.</p>` },
    { label: "Refill out only when it is empty", html: `<p>Before <code>pop</code> or <code>peek</code>, if <code>out</code> is empty, pop every item from <code>in</code> and push it onto <code>out</code>. Pouring reverses the order, so the oldest item in <code>in</code>, at its bottom, ends up on top of <code>out</code>. If <code>out</code> is not empty, leave both stacks alone: its top is already the front.</p>` },
    { label: "Serve pop, peek and empty", html: `<p><code>pop</code> returns <code>out.pop()</code>, <code>peek</code> returns <code>out.peek()</code>, and <code>empty</code> returns <code>in.isEmpty() &amp;&amp; out.isEmpty()</code>, because the queue's items are split across both stacks.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Between calls, the queue's items from front to back are the items of <code>out</code> from top to bottom, followed by the items of <code>in</code> from bottom to top.</p>
<p><b>Initialisation.</b> Both stacks are empty and so is the queue.</p>
<p><b>Maintenance.</b> <code>push(x)</code> puts <code>x</code> on top of <code>in</code>, which is the last position in the order above, so <code>x</code> becomes the back of the queue. A refill happens only when <code>out</code> is empty; then the whole queue is <code>in</code> from bottom to top, and pouring it onto <code>out</code> reverses it, so <code>out</code> from top to bottom lists the same items in the same order, front first. A refill never happens while <code>out</code> holds items: pouring newer items on top of them would put the newer items in front of older ones and break the order. After a possible refill, <code>out</code>'s top is the front of the queue (the queue is not empty, as promised), so <code>pop</code> removes exactly the front, and <code>peek</code> reports it without changing anything.</p>
<p><b>Empty.</b> By the invariant the queue holds exactly the items of the two stacks, so it is empty exactly when both stacks are.</p>`,
  complexity: `<p><b>A single call</b> can be slow: a <code>pop</code> that finds <code>out</code> empty moves every item in <code>in</code>, O(n) steps.</p>
<p><b>Amortised over a sequence (the aggregate method).</b> Follow one item through its life: it is pushed onto <code>in</code> once, popped from <code>in</code> once, pushed onto <code>out</code> once and popped from <code>out</code> once, because items only ever move from <code>in</code> to <code>out</code>, never back. That is at most 4 stack operations per item. Calls that move nothing (<code>peek</code> or <code>empty</code> with a full <code>out</code>) cost O(1). So any n calls perform O(n) stack operations in total: amortised O(1) per call.</p>
<p><b>The same with a potential.</b> Let Φ = 2 × (items in <code>in</code>). A push costs 1 and raises Φ by 2: amortised 3. A pop that moves k items costs 2k + 1 and lowers Φ by 2k: amortised 1. Φ starts at 0 and is never negative, so the real total is at most the amortised total.</p>
<p><b>Java costs and space:</b> <code>ArrayDeque.push</code> and <code>pop</code> are amortised O(1) themselves (the backing array doubles when full). Space is O(n) for the items, each a boxed <code>Integer</code> (values 1 to 9 come from Java's small-integer cache, so here no new objects are created).</p>`,
  traceNote: `<p>Each row is one call and shows both stacks with their top first. Watch the third row: the first <code>peek</code> pours [2, 1] from <code>in</code> into <code>out</code>, so <code>out</code> reads [1, 2]. When 3 arrives it waits in <code>in</code>, and the next two pops are served from <code>out</code> without moving anything. Only the last pop, which finds <code>out</code> empty, moves 3 across.</p>`,
  wrong: [
    {
      id: "w1", label: "Refilling while out still holds items", defect: "invariant",
      find: "        if (out.isEmpty()) {                       // only when out is empty, or the order breaks\n            while (!in.isEmpty()) out.push(in.pop());\n        }\n",
      replace: "        while (!in.isEmpty()) out.push(in.pop());   // moves even when out still holds items\n",
      why: `<p>Items poured onto a non-empty <code>out</code> land on top of older items and are served first. After push 1, push 2, pop (returns 1, and 2 is left in <code>out</code>), push 3, the next pop pours 3 on top of 2 and returns 3 instead of 2. The refill is only safe when <code>out</code> is empty, because only then is all of the queue in <code>in</code>.</p>`,
      test: { ops: ["MyQueue", "push", "push", "pop", "push", "pop"], a: [[], [1], [2], [], [3], []], e: [null, null, null, 1, null, 2] }
    },
    {
      id: "w2", label: "Checking only the input stack in empty()", defect: "invariant",
      find: "        return in.isEmpty() && out.isEmpty();",
      replace: "        return in.isEmpty();                       // forgets the items waiting in out",
      why: `<p>The queue's items are split across both stacks. After push 1 and peek, item 1 has moved to <code>out</code>, so <code>in</code> is empty although the queue is not, and this version answers <code>true</code>. Any check of the queue's state must look at both halves of the invariant.</p>`,
      test: { ops: ["MyQueue", "push", "peek", "empty"], a: [[], [1], [], []], e: [null, null, 1, false] }
    },
    {
      id: "w3", label: "Pouring the items back after every pop", defect: "too-slow",
      code: "import java.util.*;\n\nclass MyQueue {\n    private final ArrayDeque<Integer> stack = new ArrayDeque<>();   // every item, newest on top\n    private final ArrayDeque<Integer> temp = new ArrayDeque<>();\n\n    public void push(int x) {\n        stack.push(x);\n    }\n\n    public int pop() {\n        while (!stack.isEmpty()) temp.push(stack.pop());     // reach the oldest item\n        int front = temp.pop();\n        while (!temp.isEmpty()) stack.push(temp.pop());      // and put everything back\n        return front;\n    }\n\n    public int peek() {\n        while (!stack.isEmpty()) temp.push(stack.pop());\n        int front = temp.peek();\n        while (!temp.isEmpty()) stack.push(temp.pop());\n        return front;\n    }\n\n    public boolean empty() {\n        return stack.isEmpty();\n    }\n}\n",
      why: `<p>This version is correct, and it passes LeetCode's 100 calls, but every <code>pop</code> and <code>peek</code> moves all n items twice. With 10⁵ items queued, 10⁵ pops make about 10¹⁰ moves. The items were already in the right order after the first pour; keeping them in the second stack is what makes each item move only once.</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Implement Stack using Queues (LeetCode 225):</b> the mirror problem. After each push, rotate the queue by moving the n − 1 older items from the front to the back, so the newest is at the front. Push becomes O(n) and pop O(1); no amortised trick helps, because every push needs its own rotation.</p>`,
    `<p><b>Design Circular Queue (LeetCode 622):</b> the way <code>ArrayDeque</code> really works: a fixed array, a head index and a size, with positions taken modulo the capacity. Every call is O(1) in the worst case, not only amortised.</p>`,
    `<p><b>A queue that also reports its minimum:</b> make both stacks min-stacks (each entry stores the value and the minimum below it, as in Min Stack, LeetCode 155). The queue's minimum is the smaller of the two tops' minimums, which gives the sliding-window minimum in amortised O(1), an alternative to the monotonic deque of LeetCode 239.</p>`,
    `<p><b>Functional languages:</b> immutable lists can only be extended and read at the front, so the two-stack queue (often called a banker's queue) is the standard queue there. Lazy variants spread the reversal over later calls to make every call O(1) in the worst case.</p>`
  ],
  explain: `<p>"A stack reverses order and a queue keeps it, so I'll use two stacks and let reversing twice give me the original order. Every push goes onto an input stack. Pops and peeks are served from an output stack, which holds older items with the oldest on top. When the output stack is empty, I pour the whole input stack into it, which puts the oldest item on top. The key rule is that I only pour when the output stack is empty, because pouring newer items onto older ones would let them jump the queue. The invariant is that the queue from front to back is the output stack top to bottom, then the input stack bottom to top. empty has to check both stacks. A single pop can move n items, but each item moves from input to output only once in its life, so it's pushed and popped at most twice in total. That makes n calls cost O(n), amortised O(1) each, with O(n) space. I'd test a push between two pops, empty right after a peek, and many pushes followed by many pops."</p>`,
  followups: [
    { q: "Is every call O(1)?", a: "No. One pop can move n items, so the worst case for a single call is O(n). The guarantee is amortised: n calls cost O(n) in total. If every individual call must be fast, for example in a low-latency system, use a circular buffer such as ArrayDeque, or spread the transfer over later calls." },
    { q: "Why ArrayDeque and not java.util.Stack?", a: "Stack extends Vector, so every call takes a lock, and it also exposes list methods such as get(int) and insertElementAt that break the stack discipline. Its iteration order is bottom to top, unlike ArrayDeque's top to bottom. The Java documentation recommends Deque implementations such as ArrayDeque for stacks." }
  ],
  insight: {
    trigger: "Build a first-in, first-out structure from last-in, first-out ones, or explain why some rare expensive step still gives O(1) per call on average.",
    technique: "An input stack for pushes and an output stack for pops; pour input into output only when output is empty.",
    invariant: "Front to back, the queue is the output stack top to bottom, then the input stack bottom to top; each item moves across once.",
    trap: "Pouring while the output stack still holds items, checking only one stack in empty(), and pouring back after every pop."
  },
  related: ["P0622", "P0641", "P0155", "P0239"]
};
