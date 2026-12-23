export default {
  id: "P0092",
  source: "LeetCode 92",
  site: "leetcode",
  num: 92,
  title: "Reverse Linked List II",
  url: "https://leetcode.com/problems/reverse-linked-list-ii/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["linked-list"],
  module: "m10",

  contract: `<p>You get the head of a singly linked list and two positions <code>left ≤ right</code>, counted from 1. Reverse the nodes from position <code>left</code> to position <code>right</code>, inclusive, leave every other node where it was, and return the head of the resulting list.</p>`,
  clarify: [
    { q: "Are positions counted from 0 or from 1?", a: "From 1: position 1 is the head. With left = 1 the head is part of the piece, so the returned head is a different node." },
    { q: "Can left equal right?", a: "Yes. Then the piece is a single node and the list does not change." },
    { q: "Is right always inside the list?", a: "Yes: 1 ≤ left ≤ right ≤ n." },
    { q: "Can it be done in one pass?", a: "Yes, that is the follow-up: walk to the node before the piece, reverse the piece while walking on, and reconnect the two ends." }
  ],
  constraints: `<p>1 ≤ n ≤ 500 · −500 ≤ <code>Node.val</code> ≤ 500 · 1 ≤ <code>left</code> ≤ <code>right</code> ≤ n</p>`,
  target: `<p>With n ≤ 500 any approach is fast, even copying the values out and back. The expected answer is one pass, O(n) time and O(1) extra space, that relinks nodes instead of copying values.</p>`,
  handExample: {
    input: "head = [3, 5, 7, 9], left = 2, right = 3",
    answer: "[3, 7, 5, 9]",
    accept: ["[3, 7, 5, 9]", "3, 7, 5, 9", "3 -> 7 -> 5 -> 9", "3 → 7 → 5 → 9"],
    explain: `<p>Positions 2 and 3 hold 5 and 7. Reversed, they read 7, 5. The 3 before them and the 9 after them stay, so the list is 3 → 7 → 5 → 9.</p>`
  },
  six: {
    contract: "Reverse the nodes at positions left to right (from 1, inclusive), keep the rest in place, and return the head.",
    constraints: "n ≤ 500: one pass with O(1) space is the expected standard, not a speed need.",
    example: "[10, 20, 30, 40, 50], left = 2, right = 4 → [10, 40, 30, 20, 50].",
    brute: "Copy the values into an array, reverse the range, write them back: O(n) time and O(n) space, and it moves values instead of nodes.",
    bottleneck: "Not time but care: four nodes matter, the one before the piece, the piece's first and last nodes, and the one after it.",
    invariant: "prev heads the reversed part of the piece, curr is the next node to reverse, and before.next is still the old first node. It breaks without a dummy when left = 1."
  },
  hints: {
    h1: `<p>Draw the list and mark four nodes: the one just before position <code>left</code>, the first and last nodes of the piece, and the one just after it. Which links have to change?</p>`,
    h2: `<p>Walk a pointer <code>before</code> to the node at position <code>left − 1</code>; a dummy node in front of the head plays position 0. Then reverse <code>right − left + 1</code> nodes starting at <code>before.next</code> with the loop from Reverse Linked List. Where do <code>prev</code> and <code>curr</code> point when that loop ends?</p>`,
    idea: `<p>After the reversal, <code>prev</code> is the piece's new first node and <code>curr</code> is the first node after the piece, while <code>before.next</code> is still the old first node, which is now the piece's last. Reconnect with <code>before.next.next = curr</code> and <code>before.next = prev</code>, then return <code>dummy.next</code>.</p>`
  },
  steps: [
    { label: "Put a dummy in front", html: `<p><code>ListNode dummy = new ListNode(0, head)</code>. The dummy is position 0, so the node before the piece exists even when <code>left = 1</code>.</p>` },
    { label: "Walk to the node before the piece", html: `<p>Move <code>before</code> from the dummy <code>left − 1</code> times: <code>for (int i = 1; i &lt; left; i++) before = before.next</code>. It now stands at position <code>left − 1</code>.</p>` },
    { label: "Reverse the piece", html: `<p>With <code>prev = null</code> and <code>curr = before.next</code>, run the save, turn, move, move loop from LeetCode 206 exactly <code>right − left + 1</code> times. <code>before.next</code> is not touched, so it still points at the old first node of the piece.</p>` },
    { label: "Reconnect both ends", html: `<p><code>before.next.next = curr</code> joins the old first node, now the piece's last, to the rest of the list. <code>before.next = prev</code> joins the prefix to the piece's new first node. Return <code>dummy.next</code>.</p>` }
  ],
  correctness: `<p><b>The walk.</b> After <code>left − 1</code> steps from the dummy (position 0), <code>before</code> is the node at position <code>left − 1</code>, so <code>before.next</code> is the node at position <code>left</code>, the first node of the piece.</p>
<p><b>Invariant of the reversal.</b> After the iteration for position i, <code>prev</code> heads the nodes at positions <code>left..i</code> in reverse order, ending with the old first node, whose <code>next</code> is <code>null</code>; <code>curr</code> is the node at position <code>i + 1</code> (or <code>null</code>), and the nodes from <code>curr</code> on are untouched. <code>before.next</code> still points at the old first node, because no step changes <code>before</code>. It holds before the first iteration (empty reversed part, <code>curr</code> at position <code>left</code>), and each iteration moves exactly one node from the front of the rest to the front of the reversed part, as in LeetCode 206.</p>
<p><b>Termination and reconnection.</b> After the iteration for <code>right</code>, <code>prev</code> is the node at position <code>right</code> (the piece's new first node), <code>curr</code> is the node at position <code>right + 1</code> or <code>null</code>, and the old first node is the piece's last. <code>before.next.next = curr</code> attaches the rest after the piece, and <code>before.next = prev</code> attaches the reversed piece after the prefix. The prefix, the reversed piece and the rest are now linked in that order, which is the required list. When <code>left = 1</code> the head has changed, and <code>dummy.next</code> returns the new one.</p>`,
  complexity: `<p><b>Time:</b> the walk takes <code>left − 1</code> steps and the reversal <code>right − left + 1</code> steps, each O(1), so at most n steps: O(n), in a single pass over the first <code>right</code> nodes.</p>
<p><b>Space:</b> O(1): one dummy node and a few references. Copying the values into an array would also be O(n) time, but O(n) space.</p>`,
  traceNote: `<p>In each reverse row the piece grows in <code>prev</code> and the rest shrinks in <code>curr</code>. During the reversal the list from the head looks cut short, because the old first node of the piece (20) points at <code>null</code>; the reconnect row joins the three parts again.</p>`,
  wrong: [
    {
      id: "w1", label: "Walking from the head instead of a dummy", defect: "edge-case",
      find: "        ListNode before = dummy;\n        for (int i = 1; i < left; i++) before = before.next;   // before = the node at position left - 1",
      replace: "        ListNode before = head;\n        for (int i = 1; i < left - 1; i++) before = before.next;   // no node exists before position 1",
      why: `<p>Walking <code>left − 2</code> steps from the head reaches position <code>left − 1</code> for every <code>left ≥ 2</code>, so most tests pass. For <code>left = 1</code> there is no node before the piece; <code>before</code> stays on the head and the reversal starts one node too late. On [5] with left = right = 1 it starts at <code>null</code> and throws a <code>NullPointerException</code>.</p>`,
      test: { a: [[5], 1, 1], e: [5] }
    },
    {
      id: "w2", label: "Forgetting to reconnect the tail of the piece", defect: "null-pointer",
      find: "        before.next.next = curr;                 // the old first node of the piece now points at the rest\n",
      replace: "",
      why: `<p>During the reversal, the old first node of the piece gets <code>next = null</code>, because <code>prev</code> starts as <code>null</code>. Without <code>before.next.next = curr</code>, everything after position <code>right</code> stays cut off: [1, 2] with left = right = 1 returns [1].</p>`,
      test: { a: [[1, 2], 1, 1], e: [1, 2] }, stress: true
    },
    {
      id: "w3", label: "Walking one node too far", defect: "off-by-one",
      find: "        for (int i = 1; i < left; i++) before = before.next;",
      replace: "        for (int i = 1; i <= left; i++) before = before.next;",
      why: `<p>With <code>&lt;=</code> the walk takes <code>left</code> steps and stops on the first node of the piece instead of the node before it, so the reversal starts one position late and needs one node more than the list has near the end. On [1, 2] with left = 1, right = 2 it runs off the end and throws a <code>NullPointerException</code>. Say what the index means: after the walk, <code>before</code> is at position <code>left − 1</code>.</p>`,
      test: { a: [[1, 2], 1, 2], e: [2, 1] }
    }
  ],
  variations: [
    `<p><b>Reverse Nodes in k-Group (LeetCode 25):</b> the same reverse-and-reconnect for every block of k nodes. After each block, <code>before</code> moves to the block's old first node (now its last), and a final block shorter than k stays as it is.</p>`,
    `<p><b>Head insertion in one loop:</b> keep <code>before</code> and <code>tail = before.next</code> fixed, and <code>right − left</code> times move <code>tail.next</code> to just after <code>before</code>. The piece ends up reversed with no separate reconnection step.</p>`,
    `<p><b>Rotate List (LeetCode 61):</b> another cut-and-reconnect of a few nodes: join the tail to the head to make a ring, then cut the ring after the new tail.</p>`,
    `<p><b>Swap Nodes in Pairs (LeetCode 24):</b> the k = 2 case of reversing in groups, usually written with a dummy and three pointers per pair.</p>`
  ],
  explain: `<p>"Before coding I drew the list and marked four nodes: the node before the piece, the piece's first and last nodes, and the node after it. I put a dummy in front so that a piece starting at position one still has a node before it. I walk left minus one steps from the dummy to get before. Then I reverse right minus left plus one nodes, starting at before.next, with the same three-pointer loop as for the whole list. When it stops, prev is the new first node of the piece and curr is the node after the piece, while before.next is still the old first node, which is now the piece's last. So I reconnect: before.next.next becomes curr, then before.next becomes prev, and I return dummy.next. It's one pass, O(n) time and O(1) space. I'd test left equal to one, right equal to n, left equal to right, and a two-node list."</p>`,
  followups: [
    { q: "How would you reverse every group of k nodes?", a: "Repeat: check that k nodes remain, reverse them with the same loop, connect the group after the previous group's last node, and move before to this group's old first node, which is now its last. A dummy keeps the first group the same as the others (LeetCode 25)." },
    { q: "Why use a dummy instead of a special case for left = 1?", a: "With a dummy the node before the piece always exists, so the walk and the reconnection are the same code for every left, and the answer is always dummy.next. A special case adds a branch that tests often miss." }
  ],
  insight: {
    trigger: "Reverse, cut or splice a stretch of a linked list between two positions.",
    technique: "A dummy head, a walk to the node before the stretch, the three-pointer reversal for the stretch, then two reconnections.",
    invariant: "During the reversal before.next is the old first node; at the end prev is the new first node and curr is the node after the stretch.",
    trap: "No dummy when left = 1, forgetting before.next.next = curr, and walking one node too far."
  },
  related: ["P0206", "P0025", "P0061", "P0024"]
};
