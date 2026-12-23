export default {
  id: "P0019",
  source: "LeetCode 19",
  site: "leetcode",
  num: 19,
  title: "Remove Nth Node From End of List",
  url: "https://leetcode.com/problems/remove-nth-node-from-end-of-list/",
  difficulty: "Medium",
  tier: 1,
  minutes: 20,
  patterns: ["fast-slow", "linked-list"],
  module: "m10",

  contract: `<p>You get the head of a singly linked list and an integer <code>n</code>. Remove the n-th node counted from the end of the list (n = 1 is the last node) and return the head of the result. <code>n</code> is always valid, between 1 and the number of nodes, so the head itself may be the node removed.</p>`,
  clarify: [
    { q: "Is n counted from 1?", a: "Yes: n = 1 removes the last node, and n equal to the length removes the head." },
    { q: "What if the head is the node removed?", a: "Then the second node becomes the head, or the list becomes empty (null) if it had one node." },
    { q: "Is n always valid?", a: "Yes, 1 ≤ n ≤ the number of nodes, so there is always a node to remove." },
    { q: "Can it be done in one pass?", a: "That is the follow-up: two pointers with a gap of n find the node before the target in a single walk." }
  ],
  constraints: `<p>1 ≤ number of nodes ≤ 30 · 0 ≤ <code>Node.val</code> ≤ 100 · 1 ≤ <code>n</code> ≤ number of nodes</p>`,
  target: `<p>With at most 30 nodes speed is not the issue: counting the nodes first and walking again is also O(L). The target is the follow-up, one pass with O(1) extra space, which is what a fixed gap between two pointers gives.</p>`,
  handExample: {
    input: "head = [4, 8, 15, 16], n = 3",
    answer: "[4, 15, 16]",
    accept: ["[4, 15, 16]", "4, 15, 16", "4 -> 15 -> 16", "4 → 15 → 16"],
    explain: `<p>Counting from the end, 16 is first, 15 second and 8 third. Removing the 8 links the 4 straight to the 15: 4 → 15 → 16.</p>`
  },
  six: {
    contract: "Remove the n-th node from the end (n = 1 is the last) and return the head; the head itself may be the one removed.",
    constraints: "At most 30 nodes: any O(L) method works; the follow-up asks for one pass.",
    example: "[10, 20, 30, 40, 50], n = 2 → [10, 20, 30, 50].",
    brute: "Count the nodes (L), then walk L − n steps from a dummy to the node before the target and unlink it: two passes, O(L) time, O(1) space.",
    bottleneck: "The first pass only counts. A second pointer that starts n nodes behind the first finds the same node during the same walk.",
    invariant: "lead is exactly n nodes ahead of trail; when lead is the last node, trail is just before the target. It breaks without a dummy when n equals the length."
  },
  hints: {
    h1: `<p>The n-th node from the end is the (L − n + 1)-th from the front, but you do not know L yet. Could two pointers turn "from the end" into "from the front"?</p>`,
    h2: `<p>Start two pointers at a dummy node in front of the head and move one of them n steps ahead. If they then move together, where is the trailing pointer when the leading one stands on the last node?</p>`,
    idea: `<p><code>lead</code> and <code>trail</code> start at a dummy. Move <code>lead</code> n times. Then move both until <code>lead.next == null</code>: <code>lead</code> is the last node and <code>trail</code> is n + 1 nodes from the end, just before the target. Unlink it with <code>trail.next = trail.next.next</code> and return <code>dummy.next</code>.</p>`
  },
  steps: [
    { label: "Put a dummy in front", html: `<p><code>ListNode dummy = new ListNode(0, head)</code>. When n equals the length the head is removed, and a removal needs the node before the target.</p>` },
    { label: "Open a gap of n", html: `<p>Start <code>lead</code> and <code>trail</code> at the dummy and move <code>lead</code> forwards n times. Because n is at most the length, <code>lead</code> is still a real node.</p>` },
    { label: "Walk together to the end", html: `<p>While <code>lead.next != null</code>, move both one step. When the loop stops, <code>lead</code> is the last node and the gap is still n.</p>` },
    { label: "Unlink and return", html: `<p><code>trail</code> is the node before the target, so <code>trail.next = trail.next.next</code> removes it. Return <code>dummy.next</code>, which covers the case where the head was removed.</p>` }
  ],
  correctness: `<p><b>Positions.</b> Number the dummy 0 and the real nodes 1 to L. The node to remove, n-th from the end, is at position L − n + 1, so the node before it is at position L − n, which exists because n ≤ L (it is the dummy when n = L).</p>
<p><b>Invariant.</b> After the first loop, and after every iteration of the second, <code>lead</code> is exactly n positions ahead of <code>trail</code>. The first loop moves only <code>lead</code>, n times from position 0, so <code>lead</code> is at n and <code>trail</code> at 0. Each iteration of the second loop moves both by one, which keeps the gap.</p>
<p><b>Termination.</b> The second loop stops when <code>lead</code> is the last node, at position L, so <code>trail</code> is at L − n: exactly the node before the target. <code>trail.next = trail.next.next</code> removes the target and nothing else, and <code>dummy.next</code> is the head of the result in every case.</p>`,
  complexity: `<p><b>Time:</b> the first loop takes n steps and the second L − n steps, so <code>lead</code> walks the list exactly once: O(L) in one pass.</p>
<p><b>Space:</b> O(1): one dummy node and two references. The two-pass version (count, then walk) costs the same O(L) time; the gap removes the counting pass, which is what the follow-up asks for.</p>`,
  traceNote: `<p>The first two rows open the gap: <code>lead</code> moves twice while <code>trail</code> stays on the dummy. Then both move together until <code>lead</code> stands on the last node, 50; <code>trail</code> is then on 30, just before the target 40.</p>`,
  wrong: [
    {
      id: "w1", label: "Starting both pointers at the head", defect: "edge-case",
      find: "        ListNode lead = dummy, trail = dummy;",
      replace: "        ListNode lead = head, trail = head;       // no node before the head",
      why: `<p>Starting at the head shifts both pointers by one, and with <code>lead.next != null</code> as the loop test the result is still right whenever the target is not the head. When n equals the length, though, there is no node before the target: <code>lead</code> walks past the last node to <code>null</code>, and <code>lead.next</code> throws a <code>NullPointerException</code>. On [5] with n = 1 that happens straight away.</p>`,
      test: { a: [[5], 1], e: null }
    },
    {
      id: "w2", label: "A gap of n + 1", defect: "off-by-one",
      find: "        for (int i = 0; i < n; i++) {",
      replace: "        for (int i = 0; i <= n; i++) {",
      why: `<p>With <code>&lt;=</code> the first loop runs n + 1 times, so the gap is one node too wide and <code>trail</code> stops one node too early: the node before the node before the target. On [1, 2] with n = 1 it removes the head instead of the last node, and when n equals the length <code>lead</code> runs off the end.</p>`,
      test: { a: [[1, 2], 1], e: [1] }, stress: true
    },
    {
      id: "w3", label: "Walking until lead is null", defect: "off-by-one",
      find: "        while (lead.next != null) {",
      replace: "        while (lead != null) {",
      why: `<p>Walking one more step puts <code>trail</code> on the target itself instead of the node before it, and a singly linked list cannot unlink a node from itself: the method removes the node after the target. On [1, 2] with n = 2 it removes the 2 instead of the 1, and with n = 1 <code>trail.next</code> is <code>null</code>, so <code>trail.next.next</code> throws.</p>`,
      test: { a: [[1, 2], 2], e: [2] }
    }
  ],
  variations: [
    `<p><b>Two passes:</b> count L, then walk L − n steps from the dummy. Same cost and easier to explain; a good first answer before the one-pass version.</p>`,
    `<p><b>Middle of the Linked List (LeetCode 876):</b> a difference in speed instead of a fixed gap: when <code>fast</code> reaches the end, <code>slow</code> is in the middle.</p>`,
    `<p><b>Swapping Nodes in a Linked List (LeetCode 1721):</b> find the k-th node from the front, then the k-th from the end with the same gap, and swap their values.</p>`,
    `<p><b>Rotate List (LeetCode 61):</b> rotating right by k moves the last k mod L nodes to the front; the node just before them is found with a gap of k mod L after counting L.</p>`
  ],
  explain: `<p>"The n-th node from the end is awkward because I don't know the length. I could count first and walk again, but the follow-up asks for one pass, so I use two pointers with a fixed gap. Both start at a dummy node in front of the head; the dummy matters because when n equals the length, the head itself is removed and still needs a node before it. I move lead n steps ahead. Then I move both together until lead.next is null, so lead is the last node. Because the gap is n, trail is n plus one nodes from the end, which is exactly the node before the one to remove. I unlink it with trail.next equals trail.next.next and return dummy.next. It's one pass, O(L) time and O(1) space. I'd test a single node, n equal to the length, n equal to one, and a two-node list."</p>`,
  followups: [
    { q: "What if n could be larger than the length?", a: "Check while opening the gap: if lead runs out of nodes before n steps, there is no such node, so return head unchanged (or report an error), whichever the contract says." },
    { q: "Why stop when lead.next is null rather than when lead is null?", a: "trail must stop on the node before the target. Stopping when lead is the last node leaves trail n + 1 from the end; walking until lead is null would put trail on the target itself, which cannot unlink itself in a singly linked list." }
  ],
  insight: {
    trigger: "Find a node counted from the end of a singly linked list, in one pass.",
    technique: "Two pointers with a fixed gap of n, both starting at a dummy head.",
    invariant: "lead is exactly n nodes ahead of trail; when lead is the last node, trail is just before the n-th node from the end.",
    trap: "No dummy when the head is the target, a gap of n + 1, and stopping at lead == null instead of lead.next == null."
  },
  related: ["P0876", "P1721", "P0061", "P0203"]
};
