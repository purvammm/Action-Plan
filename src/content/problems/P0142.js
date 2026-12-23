export default {
  id: "P0142",
  source: "LeetCode 142",
  site: "leetcode",
  num: 142,
  title: "Linked List Cycle II",
  url: "https://leetcode.com/problems/linked-list-cycle-ii/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["fast-slow", "linked-list"],
  module: "m10",
  seenInGuide: true,

  contract: `<p>You get the head of a singly linked list. Return the node where its cycle begins, that is, the first node you reach twice when walking from the head, or <code>null</code> if the list has no cycle. Do not change the list. As in Linked List Cycle, the tests describe each list by its values and <code>pos</code> (the index the tail links back to, −1 for none), and they show the answer as the index of the node you return, with −1 for <code>null</code>.</p>`,
  clarify: [
    { q: "What exactly should I return?", a: "The node object where the cycle begins: the node the tail's link points back to. The tests turn it into its index; null becomes −1." },
    { q: "May I change the list, for example to mark visited nodes?", a: "No. The test driver checks every link and value after your method returns." },
    { q: "Can values repeat?", a: "Yes, so nodes must be compared by identity (==), never by value." },
    { q: "Is O(1) extra space required?", a: "That is the follow-up. A HashSet<ListNode> of visited nodes gives the answer with O(n) space: the first node already in the set is the start." }
  ],
  constraints: `<p>0 ≤ number of nodes ≤ 10⁴ · −10⁵ ≤ <code>Node.val</code> ≤ 10⁵ · <code>pos</code> is −1 or a valid index</p>`,
  target: `<p>With at most 10⁴ nodes, O(n) time is easy. The target is O(1) extra space without changing the list. Detecting the cycle is not enough for that; you need the distance argument that turns the meeting point into the start.</p>`,
  handExample: {
    input: "10 → 20 → 30 → 40 → 50, and 50 links back to 30",
    answer: "2",
    accept: ["2", "30", "index 2", "node 30"],
    explain: `<p>Walking from the head gives 10, 20, 30, 40, 50, 30, 40, … The first node reached a second time is the one holding 30, at index 2, so that is where the cycle begins.</p>`
  },
  six: {
    contract: "Return the first node of the cycle (the first node reached twice from the head), or null; do not change the list.",
    constraints: "Up to 10⁴ nodes: O(n) time; the follow-up asks for O(1) extra space.",
    example: "[4, 8, 15, 16, 23, 42] with the tail linked to index 2 → the node at index 2 (15).",
    brute: "Walk from the head, adding each node to a HashSet<ListNode>; the first node already in the set is the start: O(n) time and O(n) space.",
    bottleneck: "The set. Floyd's meeting point already holds enough information: it is a steps short of a whole number of laps past the start, where a is the length of the tail.",
    invariant: "At the meeting, slow has walked k steps and k is a multiple of the cycle length; then p from the head and slow from the meeting point are both a steps from the start. It breaks if the meeting point itself is returned."
  },
  hints: {
    h1: `<p>First detect the cycle as in Linked List Cycle. The node where <code>slow</code> and <code>fast</code> meet is usually not the start. What do you know about how far each of them has walked when they meet?</p>`,
    h2: `<p>Let a be the number of nodes before the cycle and c the length of the cycle. When they meet after k moves, <code>fast</code> has walked k more steps than <code>slow</code> and stands on the same node, so k is a multiple of c. Where does <code>slow</code> end up if it walks a more steps?</p>`,
    idea: `<p>From the meeting point, <code>slow</code> is k − a steps into the cycle; after a more steps it is k steps in, a whole number of laps, so it is back on the cycle's first node. A pointer from the head also needs exactly a steps to get there. So after the meeting, set <code>p = head</code> and move <code>p</code> and <code>slow</code> one step at a time until they are the same node; return it.</p>`
  },
  steps: [
    { label: "Detect the cycle", html: `<p>Run Floyd's loop: <code>slow</code> one step, <code>fast</code> two, while <code>fast != null &amp;&amp; fast.next != null</code>. If the loop ends, there is no cycle: return <code>null</code>.</p>` },
    { label: "Restart one pointer at the head", html: `<p>When <code>slow == fast</code>, set <code>p = head</code> and leave <code>slow</code> on the meeting point. <code>fast</code> is not needed any more.</p>` },
    { label: "Walk both one step at a time", html: `<p><code>while (p != slow) { p = p.next; slow = slow.next; }</code>. Compare before moving: when the cycle starts at the head (a = 0), the meeting point is the head and the answer is found without any move.</p>` },
    { label: "Return the meeting node", html: `<p>The node where <code>p</code> and <code>slow</code> meet is the first node of the cycle. Return it, without having changed a single link.</p>` }
  ],
  correctness: `<p><b>Names.</b> Let a be the number of nodes before the cycle, so the first node of the cycle is a steps from the head, and let c be the length of the cycle.</p>
<p><b>Phase 1 ends inside the cycle, after k moves with k a multiple of c.</b> The pointers meet as in Linked List Cycle. They cannot meet on the tail: there, different positions are different nodes, and <code>fast</code> at 2k is ahead of <code>slow</code> at k. So both are in the cycle and k ≥ a. Measured from the start of the cycle, <code>slow</code> is at (k − a) mod c and <code>fast</code> at (2k − a) mod c. They are the same node, so (2k − a) − (k − a) = k is a multiple of c.</p>
<p><b>Phase 2 meets exactly at the start.</b> After a more steps, <code>slow</code> is at (k − a + a) mod c = k mod c = 0 steps from the start of the cycle: on its first node. <code>p</code> starts at the head and reaches the first node of the cycle after exactly a steps as well. They cannot meet earlier: before step a, <code>p</code> is still on the tail, while <code>slow</code> never leaves the cycle. So the loop stops after exactly a steps, on the first node of the cycle. When a = 0, k mod c = 0 means the meeting point is the head itself, and the loop correctly stops at once.</p>
<p><b>No cycle.</b> <code>fast</code> reaches the end and the method returns <code>null</code>. No link is ever assigned, so the list is unchanged.</p>`,
  complexity: `<p><b>Time:</b> phase 1 takes at most a + c iterations (once <code>slow</code> is inside the cycle, the gap closes in fewer than c more), and phase 2 exactly a iterations, each O(1). With n = a + c nodes that is O(n).</p>
<p><b>Space:</b> O(1): three references, no marks on the nodes. The <code>HashSet&lt;ListNode&gt;</code> version is also O(n) time on average, but it stores up to n references.</p>`,
  traceNote: `<p>The phase 1 rows end with <code>slow</code> and <code>fast</code> both on 23, which is not the start. In the phase 2 rows, <code>p</code> starts at the head and <code>slow</code> at 23; each moves one node per row, and after a = 2 moves both stand on 15, the first node of the cycle.</p>`,
  wrong: [
    {
      id: "w1", label: "Returning the meeting point", defect: "invariant",
      find: "                ListNode p = head;\n                while (p != slow) {                // compare first: if a = 0 they already agree\n                    p = p.next;\n                    slow = slow.next;\n                }\n                return p;",
      replace: "                return slow;                       // the meeting point, not the start",
      why: `<p>The meeting point proves that a cycle exists, but it is only the start when the tail is empty or happens to fit. In [1, 2, 3] with the tail linked to index 1, the pointers meet on index 2 while the cycle begins at index 1. Phase 2 is what turns the meeting point into the start.</p>`,
      test: { a: [[1, 2, 3], 1], e: 1 }
    },
    {
      id: "w2", label: "Moving before the first comparison in phase 2", defect: "update-order",
      find: "                while (p != slow) {                // compare first: if a = 0 they already agree\n                    p = p.next;\n                    slow = slow.next;\n                }",
      replace: "                do {\n                    p = p.next;\n                    slow = slow.next;\n                } while (p != slow);                // moves before the first comparison",
      why: `<p>When the cycle starts at the head (a = 0), the meeting point is the head, so <code>p</code> and <code>slow</code> already agree before phase 2 begins. A <code>do</code>-<code>while</code> moves both first; they move together and stay together, so the loop stops one node too far. [1, 2] with the tail linked to index 0 returns index 1.</p>`,
      test: { a: [[1, 2], 0], e: 0 }
    },
    {
      id: "w3", label: "A HashSet of values instead of nodes", defect: "collection-trap",
      code: "import java.util.*;\n\nclass Solution {\n    public ListNode detectCycle(ListNode head) {\n        Set<Integer> seen = new HashSet<>();\n        for (ListNode node = head; node != null; node = node.next) {\n            if (!seen.add(node.val)) return node;    // a repeated value, not a repeated node\n        }\n        return null;\n    }\n}\n",
      why: `<p>The idea of the set is right, but it must store the nodes. Storing values reports the first repeated value, which can happen in a list without any cycle: in [1, 1] the second node is returned although the list ends in <code>null</code>. A <code>Set&lt;ListNode&gt;</code> compares nodes by identity, because <code>ListNode</code> does not override <code>equals</code>.</p>`,
      test: { a: [[1, 1], -1], e: -1 }
    },
    {
      id: "w4", label: "Marking visited nodes by overwriting their values", defect: "contract",
      code: "class Solution {\n    public ListNode detectCycle(ListNode head) {\n        final int MARK = Integer.MIN_VALUE;          // a value no node can hold\n        for (ListNode node = head; node != null; node = node.next) {\n            if (node.val == MARK) return node;       // seen before: the start\n            node.val = MARK;                         // changes the caller's list\n        }\n        return null;\n    }\n}\n",
      why: `<p>This finds the right node in O(1) extra space, but it destroys the values, and the contract says the list must not be changed: the caller still owns it. The test driver checks every value and link after the call, so even [1, 2] with the tail linked to index 0 fails. The two-phase method gets O(1) space without touching a single node.</p>`,
      test: { a: [[1, 2], 0], e: 0 }
    }
  ],
  variations: [
    `<p><b>Find the Duplicate Number (LeetCode 287):</b> with <code>i → nums[i]</code> as the next pointer, the duplicate value is exactly the start of the cycle, found by these two phases in O(1) space without changing the array.</p>`,
    `<p><b>The length of the cycle:</b> after the meeting, keep one pointer still and walk the other round until it comes back, counting the steps; the count is c.</p>`,
    `<p><b>Intersection of Two Linked Lists (LeetCode 160):</b> a different two-pointer trick, where each pointer switches to the other list's head at the end, lines up two walks of different lengths so that they meet at the shared node.</p>`,
    `<p><b>When memory is not a concern:</b> the <code>HashSet&lt;ListNode&gt;</code> version is shorter and easy to argue correct (the first node seen twice is the start), and it is a good first answer to state before improving to O(1) space.</p>`
  ],
  explain: `<p>"First I detect the cycle with Floyd's slow and fast pointers, as in the previous problem; if fast reaches the end, there's no cycle and I return null. The meeting point usually isn't the start, so I need the distances. Say the tail before the cycle has a nodes and the cycle has c. When they meet after k moves, fast has walked k more steps than slow and is on the same node, so k is a whole number of laps. Slow is k minus a steps into the cycle; if it walks a more, it's k steps in, a whole number of laps, so it's on the first node of the cycle. A pointer from the head also gets there after a steps, and it can't meet slow earlier because it's still on the tail. So I put p at the head and move p and slow one step at a time until they're the same node, and return it. Both phases are O(n), the space is O(1), and the list isn't changed. I'd test a cycle through the head, a tail that points to itself, a meeting point that isn't the start, and repeated values without a cycle."</p>`,
  followups: [
    { q: "Why can't p and slow meet before the start of the cycle?", a: "Until step a, p is still on the tail, outside the cycle, while slow never leaves the cycle, so they cannot be the same node. At step a both reach the first node of the cycle." },
    { q: "How would you find the length of the cycle as well?", a: "From the meeting point, walk one pointer round until it returns to the other, counting the steps; that count is c. It costs at most c extra steps and no extra memory." }
  ],
  insight: {
    trigger: "Find where a cycle begins in a linked structure, or in an index map such as i → nums[i], with O(1) memory.",
    technique: "Floyd's two phases: slow and fast until they meet, then one pointer from the head and one from the meeting point, both one step at a time.",
    invariant: "At the meeting slow has walked a multiple of the cycle length, so a more steps from there lands on the start, the same a steps a pointer from the head needs.",
    trap: "Returning the meeting point, moving before the first comparison in phase 2 (fails when the cycle starts at the head), and comparing values instead of nodes."
  },
  related: ["P0141", "P0287", "P0160", "P0876"]
};
