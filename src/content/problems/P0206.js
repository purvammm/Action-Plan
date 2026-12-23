export default {
  id: "P0206",
  source: "LeetCode 206",
  site: "leetcode",
  num: 206,
  title: "Reverse Linked List",
  url: "https://leetcode.com/problems/reverse-linked-list/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["linked-list"],
  module: "m10",

  contract: `<p>You get the head of a singly linked list. Reverse it in place, so that every <code>next</code> pointer points the other way, and return the new head, which is the old last node. An empty list stays empty (<code>null</code>).</p>`,
  clarify: [
    { q: "Should I reverse the nodes or only produce the values in reverse?", a: "Reverse the links of the existing nodes and return the new head. Building new nodes gives the same values but uses O(n) extra space." },
    { q: "What about an empty list or a single node?", a: "Both are their own reverse: return head unchanged (null or the one node)." },
    { q: "Iterative or recursive?", a: "Either; the follow-up asks for both. The loop uses O(1) extra space, the recursion O(n) stack." },
    { q: "Can values repeat?", a: "Yes, but the values never matter here: only the links change." }
  ],
  constraints: `<p>0 ≤ number of nodes ≤ 5000 · −5000 ≤ <code>Node.val</code> ≤ 5000</p>`,
  target: `<p>With at most 5000 nodes, one pass is instant. The target is O(n) time with O(1) extra space: no array of values, no stack of nodes, no new nodes.</p>`,
  handExample: {
    input: "head = [8, 6, 4]",
    answer: "[4, 6, 8]",
    accept: ["[4, 6, 8]", "4, 6, 8", "4 -> 6 -> 8", "4 → 6 → 8"],
    explain: `<p>The 4 was last and becomes the head. Its <code>next</code> now points to 6, the 6 points to 8, and the 8, the old head, now points to <code>null</code>.</p>`
  },
  six: {
    contract: "Turn every next pointer around and return the old tail as the new head; null stays null.",
    constraints: "Up to 5000 nodes: one pass with O(1) extra space.",
    example: "[1, 2, 3, 4] → [4, 3, 2, 1].",
    brute: "Copy the values into an array and build a new list from the back (or push the nodes onto a stack): O(n) time and O(n) extra space.",
    bottleneck: "The extra copy. Each node can be turned around on the spot, as long as the rest of the list is remembered before its link is overwritten.",
    invariant: "prev heads the part already reversed (the nodes before curr), and curr heads the rest in its original order. It breaks if curr.next is overwritten before it is saved."
  },
  hints: {
    h1: `<p>Walk the list once. When you stand on a node, which way should its <code>next</code> pointer point by the time you leave it?</p>`,
    h2: `<p>Keep two lists apart: <code>prev</code>, the head of the part already reversed, and <code>curr</code>, the head of the part not touched yet. Moving one node from the second list to the first takes a few pointer changes; which value must you save before the others?</p>`,
    idea: `<p><code>prev = null</code>, <code>curr = head</code>. While <code>curr != null</code>: <code>next = curr.next</code>, <code>curr.next = prev</code>, <code>prev = curr</code>, <code>curr = next</code>. Return <code>prev</code>.</p>`
  },
  steps: [
    { label: "Start with an empty reversed part", html: `<p><code>prev = null</code> (nothing reversed yet) and <code>curr = head</code> (everything still to do).</p>` },
    { label: "Save the rest", html: `<p><code>ListNode next = curr.next</code> comes first: the next line overwrites <code>curr.next</code>, and without the saved reference the rest of the list would be lost.</p>` },
    { label: "Turn the node around and move on", html: `<p><code>curr.next = prev</code> puts <code>curr</code> at the front of the reversed part; <code>prev = curr</code> and <code>curr = next</code> move both heads one node on.</p>` },
    { label: "Return the new head", html: `<p>When <code>curr</code> is <code>null</code>, every node has been turned, and <code>prev</code> is the old tail: return it.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Before each iteration the nodes are split into two separate lists: the nodes already visited, which form the reversed prefix starting at <code>prev</code> and ending at the original head (whose <code>next</code> is <code>null</code>), and the nodes not yet visited, which still form the original list starting at <code>curr</code>. No link points from one list into the other.</p>
<p><b>Initialisation.</b> <code>prev = null</code> is an empty reversed part, and <code>curr = head</code> is the whole original list.</p>
<p><b>Maintenance.</b> <code>next</code> keeps the rest of the unvisited list. <code>curr.next = prev</code> attaches <code>curr</code> to the front of the reversed part, <code>prev = curr</code> makes it the new head of that part, and <code>curr = next</code> makes the saved node the head of the rest. The two lists still hold all the nodes between them, with one more node in the reversed part.</p>
<p><b>Termination.</b> Each iteration moves one node, so after n iterations <code>curr</code> is <code>null</code>, every node is in the reversed list, and <code>prev</code> is its head: the old tail.</p>`,
  complexity: `<p><b>Time:</b> n iterations, each with four reference assignments: O(n).</p>
<p><b>Space:</b> O(1): three references and no new nodes. The recursive version is also O(n) time, but it keeps one stack frame per node, O(n) space, and on a very long list it can throw <code>StackOverflowError</code>.</p>`,
  traceNote: `<p>Each row is taken after one node has moved. The two columns are the two lists of the invariant: the reversed part, read from <code>prev</code>, gains one node at its front, and the rest, read from <code>curr</code>, loses its first node. No node is ever in both.</p>`,
  wrong: [
    {
      id: "w1", label: "Overwriting next before saving it", defect: "null-pointer",
      find: "            ListNode next = curr.next;   // save the rest before overwriting the link\n            curr.next = prev;            // turn this node around",
      replace: "            curr.next = prev;            // overwritten first ...\n            ListNode next = curr.next;   // ... so this is prev, not the rest",
      why: `<p>Once <code>curr.next = prev</code> has run, <code>curr.next</code> no longer leads to the rest of the list, so <code>next</code> receives <code>prev</code>. On the first step that is <code>null</code>: the loop ends after one node and everything after the head is lost. [1, 2] gives [1].</p>`,
      test: { a: [[1, 2]], e: [2, 1] }, stress: true
    },
    {
      id: "w2", label: "Returning curr instead of prev", defect: "off-by-one",
      find: "        return prev;                     // curr is null here; prev is the old tail, the new head",
      replace: "        return curr;                     // always null when the loop ends",
      why: `<p>The loop runs until <code>curr</code> is <code>null</code>, so returning <code>curr</code> always returns the empty list. The reversal itself was right; the method hands back the wrong end of the invariant. Even [7] comes back as null.</p>`,
      test: { a: [[7]], e: [7] }
    },
    {
      id: "w3", label: "Recursion that keeps the old link", defect: "state-leak",
      code: "class Solution {\n    public ListNode reverseList(ListNode head) {\n        if (head == null || head.next == null) return head;\n        ListNode newHead = reverseList(head.next);   // reverses everything after head\n        head.next.next = head;                       // the node after head now points back to it\n        return newHead;                              // missing: head.next = null\n    }\n}\n",
      why: `<p>After the recursive call, the old second node points back to <code>head</code>, but <code>head.next</code> still points forwards to that same node. The two nodes now point at each other, so the list ends in a cycle instead of <code>null</code>: [1, 2] becomes 2 → 1 → 2 → … The old link has to be cleared with <code>head.next = null</code>.</p>`,
      test: { a: [[1, 2]], e: [2, 1] }
    }
  ],
  variations: [
    `<p><b>Recursive reversal:</b> <code>reverseList(head.next)</code> reverses the rest and returns its head; then <code>head.next.next = head</code> and <code>head.next = null</code>. Elegant, but O(n) stack.</p>`,
    `<p><b>Reverse Linked List II (LeetCode 92):</b> reverse only positions left to right with the same loop, then reconnect both ends of the reversed piece.</p>`,
    `<p><b>Reverse Nodes in k-Group (LeetCode 25):</b> run the same reversal on each block of k nodes and connect each block to the previous one; a dummy head makes the first block like all the others.</p>`,
    `<p><b>Palindrome Linked List (LeetCode 234):</b> find the middle with fast and slow pointers, reverse the second half, and compare the two halves node by node.</p>`
  ],
  explain: `<p>"I walk the list once and turn each node's next pointer around. I keep two pointers: prev is the head of the part already reversed, starting as null, and curr is the head of the part I haven't touched yet, starting at head. For each node I first save curr.next, because the next line overwrites it; then I point curr.next at prev, move prev onto curr, and move curr onto the saved node. The invariant is that prev and curr head two separate lists, the reversed prefix and the untouched rest. When curr becomes null everything is reversed, and prev is the old tail, which I return. It's O(n) time and O(1) space; the recursive version is shorter but uses O(n) stack. I'd test an empty list, one node, and two nodes, which is where the order of the pointer moves usually goes wrong."</p>`,
  followups: [
    { q: "Can you write it recursively?", a: "If head is null or head.next is null, return head. Otherwise newHead = reverseList(head.next); then head.next.next = head and head.next = null; return newHead. O(n) time and O(n) stack depth." },
    { q: "How would you reverse a doubly linked list?", a: "Walk the list and swap prev and next in every node, then return the last node visited. Nothing needs saving separately, because each node already knows both neighbours." }
  ],
  insight: {
    trigger: "Reverse all or part of a singly linked list in place.",
    technique: "Three pointers: prev, curr and a saved next. Save, turn, move, move.",
    invariant: "prev heads the reversed part and curr heads the untouched rest; no link crosses between them.",
    trap: "Overwriting curr.next before saving it, returning curr instead of prev, and (in the recursion) forgetting head.next = null."
  },
  related: ["P0092", "P0025", "P0234", "P0061"]
};
