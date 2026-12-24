export default {
  id: "RS12",
  source: "Rail Saathi original",
  site: "original",
  title: "Siding Exit Order",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["stack", "simulation"],
  module: "m13",

  statement: `<p>The Rail Saathi yard at Nagpur has a dead-end siding: a single track closed at one end. Coaches enter and leave it only through the open end, so a coach can leave only after every coach that entered after it has already left. Tonight the coaches reach the siding in a fixed order, and the next train needs them to come out in a requested order. Between two arrivals the yard crew may take out as many coaches as they like, or none. Can the requested order be produced?</p>
<p><b>Input.</b> An array <code>entry</code>, the order in which the coaches enter the siding, and an array <code>exit</code>, the order in which they must leave it. Both contain the same n distinct coach numbers. Every coach enters exactly once, in the order of <code>entry</code>, and leaves exactly once.</p>
<p><b>Output.</b> <code>true</code> if some sequence of moves makes the coaches leave in exactly the order <code>exit</code>, otherwise <code>false</code>.</p>
<p><b>Constraints.</b> 1 ≤ n ≤ 10⁵ · 1 ≤ coach number ≤ 10⁹, all distinct · <code>exit</code> is a rearrangement of <code>entry</code>.</p>
<p><b>Method.</b> <code>public boolean canExitInOrder(int[] entry, int[] exit)</code> in <code>class Solution</code>.</p>`,
  examples: [
    { input: "entry = [7, 3, 9], exit = [3, 9, 7]", output: "true", explain: `<p>Coaches 7 and 3 enter, and 3 leaves at once. Then 9 enters and leaves, and finally 7 leaves.</p>` },
    { input: "entry = [7, 3, 9], exit = [9, 7, 3]", output: "false", explain: `<p>Coach 9 must leave first, so all three coaches have to enter before anything leaves. After 9 leaves, coach 3 is nearest the open end, but the train wants 7 next, and 7 is trapped behind 3.</p>` },
    { input: "entry = [1, 2, 3], exit = [1, 2, 3]", output: "true", explain: `<p>Each coach leaves as soon as it has entered.</p>` }
  ],

  contract: `<p>Coaches enter a dead-end track in the order <code>entry</code>; at any moment the coach nearest the open end may leave, and between entries any number of coaches may leave. Return whether the coaches can leave in exactly the order <code>exit</code>. The coach numbers are distinct, and <code>exit</code> lists the same coaches as <code>entry</code>.</p>`,
  clarify: [
    { q: "Must every coach enter before the first one leaves?", a: "No. Between two entries any number of coaches may leave, including none." },
    { q: "Can a coach leave and enter again?", a: "No. Each coach enters once, in the given order, and leaves once." },
    { q: "Are the coach numbers unique?", a: "Yes, and exit contains exactly the coaches in entry, each once." },
    { q: "How large are the coach numbers?", a: "Up to 10⁹. They fit in an int, but do not compare two boxed Integer objects with ==, which fails for values above 127." }
  ],
  constraints: `<p>1 ≤ n ≤ 10⁵ · 1 ≤ coach number ≤ 10⁹, distinct · <code>exit</code> is a rearrangement of <code>entry</code></p>`,
  target: `<p>n = 10⁵. Searching over all sequences of moves is exponential. The target is O(n): every coach enters once and leaves at most once, so a simulation that never undoes a move does at most 2n steps.</p>`,
  handExample: {
    input: "entry = [2, 5, 1, 4], exit = [5, 4, 1, 2]",
    answer: "true",
    accept: ["true", "yes"],
    explain: `<p>Coaches 2 and 5 enter, and 5 leaves. Coach 1 enters, but the train wants 4 next, so 1 stays. Coach 4 enters and leaves, and then 1 and 2 are at the open end in turn and leave, giving 5, 4, 1, 2.</p>`
  },
  six: {
    contract: "Coaches enter a dead end in a fixed order, and at any time the coach nearest the open end may leave; decide whether they can leave in the requested order.",
    constraints: "n ≤ 10⁵ coaches with numbers up to 10⁹: O(n); compare ints, not two boxed Integers.",
    example: "[2, 5, 1, 4] → [5, 4, 1, 2]: 2 and 5 enter, 5 leaves, 1 and 4 enter, then 4, 1 and 2 leave → true.",
    brute: "Try every sequence of enter and leave moves: exponential in n.",
    bottleneck: "A coach that could leave now never gains anything by waiting: if another coach enters first, that coach blocks it for good. So every move is forced and a single simulation decides.",
    invariant: "The siding holds the coaches that have entered and not left, the latest at the open end, and the coaches that have left are exactly the first ones in the requested order. It breaks with if instead of while when letting coaches out, or with == between two Integer objects."
  },
  hints: {
    h1: `<p>Act it out with three or four coaches. When the coach at the open end is the next one the train needs, is there ever a reason not to let it out right away?</p>`,
    h2: `<p>Letting it out at once is always right, so there are no real choices: after each coach enters, let coaches out for as long as the one at the open end is the next one requested. Which Java structure behaves like this siding?</p>`,
    idea: `<p>Use an <code>ArrayDeque&lt;Integer&gt;</code> as a stack. Push each coach as it enters; while the head is <code>exit[next]</code>, pop it and advance <code>next</code>. After the last entry, the order is possible exactly when the siding is empty.</p>`
  },
  steps: [
    { label: "Model the siding", html: `<p>The siding is last in, first out: <code>push</code>, <code>peek</code> and <code>pop</code> on an <code>ArrayDeque&lt;Integer&gt;</code> all work at its head, which stands for the open end. <code>ArrayDeque</code> is the recommended stack in Java; the old <code>Stack</code> class is synchronised and slower.</p>` },
    { label: "Let the coaches in, in order", html: `<p>Loop over <code>entry</code> and push each coach. A pointer <code>next</code> marks the coach the train wants next.</p>` },
    { label: "Let out every coach that can leave", html: `<p>After each push, <i>while</i> the siding is not empty and its head equals <code>exit[next]</code>, pop and advance <code>next</code>. One entry can release a whole run of coaches. <code>siding.peek() == exit[next]</code> compares an <code>Integer</code> with an <code>int</code>, so Java unboxes it and compares values.</p>` },
    { label: "Decide", html: `<p>After the last entry no further move can help, so return <code>siding.isEmpty()</code>: empty means every coach left in the requested order.</p>` }
  ],
  correctness: `<p><b>The moves are forced.</b> Suppose the coach c at the open end is the next one requested. If a plan lets another coach d enter first, d is now nearer the open end than c, so d must leave before c; but c has to leave before every coach still inside, d included. So every successful plan lets c out before the next entry. When the coach at the open end is not the next one requested, letting it out would break the order, so the only possible move is the next entry. The code makes exactly these moves.</p>
<p><b>Invariant.</b> The deque holds the coaches that have entered and not left, the most recent at the head, and the coaches that have left are exactly <code>exit[0..next)</code>, in that order. A push records an entry; a pop happens only when the head is <code>exit[next]</code>, so the next coach to leave is the one requested.</p>
<p><b>Termination.</b> After the last entry the loop has let out every coach it could. If the siding is empty, all n coaches left in the order of <code>exit</code>, so the answer is true. Otherwise the coach at the open end is not <code>exit[next]</code> and no coach is left to enter, so no move can make progress; because every successful plan would have to make the same forced moves, no plan exists and the answer is false.</p>`,
  complexity: `<p><b>Time.</b> Each coach is pushed once and popped at most once, and every <code>ArrayDeque</code> operation is amortised O(1), so the whole method is O(n). The inner <code>while</code> does not make it quadratic: across all iterations it pops at most n times in total.</p>
<p><b>Space.</b> O(n) for the deque, which holds up to n boxed coach numbers when all coaches enter before any leaves.</p>`,
  traceNote: `<p>Each row is one coach entering. "Leave now" lists the coaches the <code>while</code> loop lets out straight away; the siding column shows what remains, open end first. When 23 enters, a whole run of coaches, 23, 15 and 4, leaves at once.</p>`,
  wrong: [
    {
      id: "w1", label: "Letting out at most one coach per entry", defect: "invariant",
      find: "while (!siding.isEmpty() && siding.peek() == exit[next]) {   // Integer against int: unboxed, so == is safe",
      replace: "if (!siding.isEmpty() && siding.peek() == exit[next]) {      // at most one coach leaves per entry",
      why: `<p>After one coach leaves, the next coach at the open end may be the next one requested too, and nothing else will ever release it, because later moves only add coaches on top. With <code>if</code>, for entry [1, 2, 3] and exit [3, 2, 1], only 3 leaves after the last entry, 2 and 1 stay, and the answer comes out false.</p>`,
      test: { a: [[1, 2, 3], [3, 2, 1]], e: true }
    },
    {
      id: "w2", label: "Comparing two boxed Integers with ==", defect: "collection-trap",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean canExitInOrder(int[] entry, int[] exit) {\n        ArrayDeque<Integer> siding = new ArrayDeque<>();\n        ArrayDeque<Integer> wanted = new ArrayDeque<>();\n        for (int coach : exit) wanted.add(coach);              // the requested order, front first\n        for (int coach : entry) {\n            siding.push(coach);\n            while (!siding.isEmpty() && siding.peek() == wanted.peek()) {   // two Integer objects\n                siding.pop();\n                wanted.poll();\n            }\n        }\n        return siding.isEmpty();\n    }\n}\n",
      why: `<p>Both <code>peek()</code> calls return <code>Integer</code> objects, so <code>==</code> compares references, not values. Java caches the <code>Integer</code> objects from −128 to 127, which is why small tests pass; coach 2000 is boxed twice into two different objects, so the comparison is false and no coach ever leaves. For [1000, 2000] and [2000, 1000] this version returns false. Compare with <code>equals</code>, or unbox one side to an <code>int</code>.</p>`,
      test: { a: [[1000, 2000], [2000, 1000]], e: true },
      stress: true
    },
    {
      id: "w3", label: "Not checking what is left in the siding", defect: "contract",
      find: "return siding.isEmpty();                              // anything left is stuck behind a wrong coach",
      replace: "return true;",
      why: `<p>Reaching the end of the loop only means every coach has entered. Coaches still in the siding are blocked by a coach that is not the next one wanted, so the requested order is impossible. For entry [7, 3, 9] and exit [9, 7, 3], coaches 3 and 7 are left behind, but this version answers true.</p>`,
      test: { a: [[7, 3, 9], [9, 7, 3]], e: false }
    },
    {
      id: "w4", label: "Asking the siding whether a coach is inside", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public boolean canExitInOrder(int[] entry, int[] exit) {\n        ArrayDeque<Integer> siding = new ArrayDeque<>();\n        int i = 0;\n        for (int want : exit) {\n            if (siding.contains(want)) {                     // a linear scan of the siding\n                if (siding.peek() != want) return false;\n                siding.pop();\n            } else {\n                while (i < entry.length && entry[i] != want) siding.push(entry[i++]);\n                if (i == entry.length) return false;\n                i++;                                         // the wanted coach enters and leaves at once\n            }\n        }\n        return true;\n    }\n}\n",
      why: `<p>This turns the question round, from the exit side: if the wanted coach is already inside it must be at the open end, otherwise let coaches in until it arrives. The logic is right, but <code>contains</code> walks the whole deque. When 5·10⁴ coaches wait in the siding while the other 5·10⁴ pass straight through, every one of those passing coaches costs a scan of 5·10⁴ elements, about 2.5·10⁹ comparisons, and the method runs out of time. Whether a coach has entered is already known from the position in <code>entry</code>, so no search is needed.</p>`,
      perf: 3
    }
  ],
  variations: [
    `<p><b>Validate Stack Sequences (LeetCode 946):</b> the same question in its plain form, with "pushed" and "popped" sequences. The greedy simulation and its proof carry over unchanged.</p>`,
    `<p><b>A siding that holds at most k coaches:</b> the moves are still forced, so run the same simulation and answer false as soon as the siding would hold more than k coaches.</p>`,
    `<p><b>Counting the possible exit orders:</b> for n coaches there are Catalan(n) of them: 1, 2, 5, 14, 42, …. For three coaches, 3, 1, 2 is the only order that cannot be produced.</p>`,
    `<p><b>A through track instead of a dead end:</b> if coaches entered at one end and left at the other, the track would be first in, first out, and the only possible exit order would be the entry order itself.</p>`
  ],
  explain: `<p>"The siding is a dead end, so the last coach in is the first one out: that's a stack, and in Java I use an ArrayDeque for it. The key observation is that there's no real choice to make. If the coach at the open end is the next one the train wants, it has to leave now, because any coach that enters first would block it for good. So I push each coach as it enters, and then, in a while loop, pop coaches as long as the top is the next one wanted, moving a pointer along the exit order. The invariant is that the deque holds exactly the coaches inside, latest on top, and the coaches that have left are the first ones of the requested order. After the last coach enters, the order works exactly when the siding is empty. Each coach is pushed and popped at most once, so it's O(n) time and O(n) space. One Java detail: if I compared two Integer objects with double equals it would break above 127, so I compare against the int from the array. I'd test an order that's the exact reverse, one where every coach leaves at once, and the impossible 3, 1, 2."</p>`,
  followups: [
    { q: "How many different exit orders can n coaches produce?", a: "The Catalan number (2n choose n) / (n + 1): 1, 2, 5, 14, 42 for n = 1 to 5. With three coaches every order except 3, 1, 2 is possible." },
    { q: "What changes if the siding can hold only k coaches?", a: "Nothing in the strategy, because every move is still forced. Run the same simulation and return false as soon as the siding would hold more than k coaches." }
  ],
  insight: {
    trigger: "Items enter in a fixed order into a place where the last one in must come out first, and an exit order must be checked or produced.",
    technique: "Simulate with an ArrayDeque used as a stack, popping greedily while the top is the next item wanted.",
    invariant: "The stack holds exactly the items that entered and have not left, and the items out so far are a prefix of the requested order.",
    trap: "Using if instead of while, comparing two boxed Integers with == (it fails above 127), and forgetting to check that the stack is empty at the end."
  },
  related: ["P0020", "P0155", "P0232", "P0150"]
};
