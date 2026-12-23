export default {
  id: "P0141",
  source: "LeetCode 141",
  site: "leetcode",
  num: 141,
  title: "Linked List Cycle",
  url: "https://leetcode.com/problems/linked-list-cycle/",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["fast-slow", "linked-list"],
  module: "m10",

  contract: `<p>You get the head of a singly linked list. Return <code>true</code> if following <code>next</code> pointers from the head ever comes back to a node already visited (the list contains a cycle), and <code>false</code> if it reaches <code>null</code>. The tests describe each list by its values and <code>pos</code>, the index of the node the tail links back to (−1 for no cycle); <code>pos</code> is not passed to your method.</p>`,
  clarify: [
    { q: "How is the cycle given to my method?", a: "Only through the links: the method receives the head. pos exists only to describe the test input." },
    { q: "Can node values repeat?", a: "Yes. Two different nodes can hold the same value, so compare nodes with ==, never their values." },
    { q: "Can the list be empty or have one node?", a: "Yes. An empty list has no cycle; a single node has one only if it points to itself." },
    { q: "May I change the list or use extra memory?", a: "Do not change it. A HashSet of visited nodes works with O(n) memory; the follow-up asks for O(1)." }
  ],
  constraints: `<p>0 ≤ number of nodes ≤ 10⁴ · −10⁵ ≤ <code>Node.val</code> ≤ 10⁵ · <code>pos</code> is −1 or a valid index</p>`,
  target: `<p>With at most 10⁴ nodes, O(n) time is easy. The real target is the follow-up: O(1) extra space, which rules out remembering the nodes already visited.</p>`,
  handExample: {
    input: "values = [1, 2, 3], pos = 0",
    answer: "true",
    accept: ["true", "yes"],
    explain: `<p>The tail, 3, links back to the head, 1, so the walk goes 1 → 2 → 3 → 1 → 2 → … and never reaches <code>null</code>: there is a cycle.</p>`
  },
  six: {
    contract: "Return whether following next from the head ever revisits a node instead of reaching null; compare nodes, not values; do not change the list.",
    constraints: "Up to 10⁴ nodes: O(n) time; the follow-up asks for O(1) extra space.",
    example: "[3, 2, 0, −4] with the tail linked to index 1 → true; [1] with pos = −1 → false.",
    brute: "Put every visited node in a HashSet<ListNode> (which compares nodes by identity, because ListNode does not override equals) and stop at the first repeat or at null: O(n) time and O(n) space.",
    bottleneck: "The set stores every node. Two pointers moving at different speeds can detect the cycle without storing anything.",
    invariant: "After k moves slow is k steps from the head and fast 2k; inside the cycle the gap from fast forward to slow shrinks by one per move, so they meet. It breaks if fast.next is read before fast is checked for null."
  },
  hints: {
    h1: `<p>Following <code>next</code> either reaches <code>null</code> or goes round for ever. How could you tell the two apart without remembering every node you have seen?</p>`,
    h2: `<p>Send two pointers from the head: <code>slow</code> moves one node per step and <code>fast</code> moves two. Without a cycle, which one reaches the end first? With a cycle, what happens to the distance between them once both are inside it?</p>`,
    idea: `<p>Floyd's algorithm. Start <code>slow</code> and <code>fast</code> at the head. While <code>fast != null &amp;&amp; fast.next != null</code>, move <code>slow</code> one step and <code>fast</code> two; if they are the same node, return <code>true</code>. When the loop ends, <code>fast</code> has reached the end: return <code>false</code>.</p>`
  },
  steps: [
    { label: "Start both at the head", html: `<p><code>ListNode slow = head, fast = head</code>. An empty list is handled by the loop condition, with no special case.</p>` },
    { label: "Check before the double step", html: `<p>The loop runs while <code>fast != null &amp;&amp; fast.next != null</code>, in that order: <code>&amp;&amp;</code> stops at the first <code>false</code>, so <code>fast.next</code> is only read when <code>fast</code> exists, and <code>fast.next.next</code> only when <code>fast.next</code> exists.</p>` },
    { label: "Move, then compare the nodes", html: `<p>Move first, <code>slow = slow.next</code> and <code>fast = fast.next.next</code>, then compare: both start on the head, so comparing before moving would report a cycle at once. Use <code>slow == fast</code>, the same node, not equal values.</p>` },
    { label: "No cycle when fast falls off", html: `<p>If the loop ends, <code>fast</code> found the end of the list, so there is no cycle: return <code>false</code>.</p>` }
  ],
  correctness: `<p><b>Without a cycle.</b> The list ends in <code>null</code>, and <code>fast</code> moves two nodes per iteration, so within about n/2 iterations the loop condition fails and the method returns <code>false</code>. It cannot return <code>true</code> first: after k moves <code>slow</code> is at position k and <code>fast</code> at position 2k &gt; k, and in a list without a cycle different positions are different nodes.</p>
<p><b>With a cycle.</b> Let the cycle be entered after a nodes and have length c. Take the first iteration after which <code>slow</code> is inside the cycle (iteration a, or iteration 1 when a = 0); <code>fast</code>, being ahead, is inside it too. Let d be the number of steps <code>fast</code> would need, going forwards round the cycle, to reach <code>slow</code>; then 0 ≤ d &lt; c. Each further iteration moves <code>slow</code> one node and <code>fast</code> two, so d shrinks by exactly one, and the method compares after every iteration. So within d &lt; c more iterations both stand on the same node and the method returns <code>true</code>: at most a + c iterations in all.</p>
<p><b>Why identity.</b> The pointers meet when they hold the same node. Equal values in different nodes say nothing about a cycle, so the test is <code>==</code> on the references.</p>`,
  complexity: `<p><b>Time:</b> without a cycle at most about n/2 iterations; with a cycle at most a + c ≤ n, because once <code>slow</code> is inside the cycle the gap closes in fewer than c more iterations. Each iteration is O(1), so O(n) overall.</p>
<p><b>Space:</b> O(1): two references. The <code>HashSet</code> version is O(n) average time but stores up to n references, each entry costing several dozen bytes.</p>`,
  traceNote: `<p>The nodes are shown by value; the values in this input are distinct, so each value names one node. From the second row on, both pointers are inside the cycle 15 → 16 → 23 → 42 → 15, and the gap from <code>fast</code> forwards to <code>slow</code> goes 2, 1, 0 until both stand on the same node.</p>`,
  wrong: [
    { id: "w1", label: "Checking fast.next before fast", defect: "null-pointer",
      find: "while (fast != null && fast.next != null)", replace: "while (fast.next != null && fast != null)",
      why: `<p><code>&amp;&amp;</code> evaluates from left to right, so <code>fast.next</code> is read before anyone checks that <code>fast</code> exists. On [1, 2] without a cycle, <code>fast</code> jumps past the last node to <code>null</code> after one step, and the next loop test throws a <code>NullPointerException</code>. The null check must come first.</p>`,
      test: { a: [[1, 2], -1], e: false } },
    { id: "w2", label: "Comparing values instead of nodes", defect: "collection-trap",
      find: "if (slow == fast) return true;", replace: "if (slow.val == fast.val) return true;",
      why: `<p>The pointers meet when they hold the same node. Different nodes can carry the same value, so in [7, 7, 7] without a cycle, <code>slow</code> on the second 7 and <code>fast</code> on the third look equal, and the method reports a cycle that does not exist.</p>`,
      test: { a: [[7, 7, 7], -1], e: false } },
    { id: "w3", label: "Comparing before moving", defect: "update-order",
      find: "            slow = slow.next;\n            fast = fast.next.next;\n            if (slow == fast) return true;            // identity, not equal values",
      replace: "            if (slow == fast) return true;            // checked before the first move\n            slow = slow.next;\n            fast = fast.next.next;",
      why: `<p>Both pointers start on the head, so a comparison before the first move is always true as soon as the loop is entered: any list with two or more nodes is reported as a cycle. Move first, then compare.</p>`,
      test: { a: [[1, 2], -1], e: false } }
  ],
  variations: [
    `<p><b>Linked List Cycle II (LeetCode 142):</b> after the meeting, one pointer from the head and one from the meeting point, both moving one step at a time, meet exactly at the first node of the cycle.</p>`,
    `<p><b>Middle of the Linked List (LeetCode 876):</b> the same two speeds on a list without a cycle: when <code>fast</code> reaches the end, <code>slow</code> is in the middle.</p>`,
    `<p><b>Happy Number (LeetCode 202):</b> the next number is the sum of the squares of the digits; the sequence either reaches 1 or enters a cycle, and Floyd's algorithm tells which with O(1) memory.</p>`,
    `<p><b>Find the Duplicate Number (LeetCode 287):</b> read <code>i → nums[i]</code> as a linked list; the duplicate value is a node with two incoming links, which is where the cycle starts.</p>`
  ],
  explain: `<p>"Following next either reaches null or goes round for ever. I could remember every node in a HashSet, but that's O(n) memory, and the follow-up wants O(1). So I use two pointers from the head: slow moves one node per step and fast moves two. If there's no cycle, fast reaches the end first and I return false; the loop checks fast and then fast.next before every double step, in that order, so nothing null is dereferenced. If there is a cycle, both pointers end up inside it, and from then on fast gains one node on slow every step, so the gap closes and they land on the same node, and I return true. I compare the nodes with double equals, not their values, because values can repeat. It's O(n) time and O(1) space. I'd test an empty list, one node pointing to itself, two nodes without a cycle, and equal values without a cycle."</p>`,
  followups: [
    { q: "How would you find the node where the cycle starts?", a: "After the meeting, put one pointer back at the head and move both one step at a time; they meet at the first node of the cycle. That is LeetCode 142, and the proof uses the length of the tail, the length of the cycle and the meeting point." },
    { q: "Would fast moving three steps at a time work too?", a: "For detection, yes: starting together, slow is at k and fast at 3k, and they stand on the same node once k ≥ a and 2k is a multiple of c, which always happens. Speed 2 is still the standard: the gap closes by exactly one per step, which gives the simple bound of a + c iterations, and the start-of-cycle trick in LeetCode 142 needs k itself to be a multiple of c, which speed 3 does not guarantee (k can be half a lap off when c is even)." }
  ],
  insight: {
    trigger: "Detect a cycle in a sequence defined by a next step (a linked list, a number sequence, an index map) with O(1) memory.",
    technique: "Floyd's tortoise and hare: slow moves one step and fast two, from the same start.",
    invariant: "Inside the cycle the gap from fast forwards to slow shrinks by exactly one per move, so they meet within one lap.",
    trap: "Reading fast.next before checking fast for null, comparing values instead of nodes, and comparing before the first move."
  },
  related: ["P0142", "P0876", "P0202", "P0287"]
};
