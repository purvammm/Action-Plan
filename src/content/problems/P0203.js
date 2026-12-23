export default {
  id: "P0203",
  source: "LeetCode 203",
  site: "leetcode",
  num: 203,
  title: "Remove Linked List Elements",
  url: "https://leetcode.com/problems/remove-linked-list-elements/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["linked-list"],
  module: "m10",

  contract: `<p>You get the head of a singly linked list and an integer <code>val</code>. Remove every node whose value equals <code>val</code> and return the head of what is left. The head itself may be removed (several times in a row), so the returned head can be a different node, or <code>null</code> when every node is removed.</p>`,
  clarify: [
    { q: "Can the head be removed, maybe several nodes in a row?", a: "Yes: [7, 7, 1] with val = 7 becomes [1], and [7, 7] becomes the empty list, null." },
    { q: "Can the list be empty?", a: "Yes. Then return null." },
    { q: "Should I unlink the nodes or build a new list?", a: "Unlink them by changing next pointers, so the extra space is O(1). Copying the kept values into a new list also gives the right answer, with O(n) extra space." },
    { q: "What if val does not occur?", a: "Return the list unchanged." }
  ],
  constraints: `<p>0 ≤ number of nodes ≤ 10⁴ · 1 ≤ <code>Node.val</code> ≤ 50 · 0 ≤ <code>val</code> ≤ 50</p>`,
  target: `<p>With at most 10⁴ nodes any single pass is fast, so the target is one pass, O(n) time and O(1) extra space. The difficulty is pointer handling: removing the head, and two matching nodes in a row.</p>`,
  handExample: {
    input: "head = [5, 3, 5, 5, 8], val = 5",
    answer: "[3, 8]",
    accept: ["[3, 8]", "3, 8", "3 -> 8", "3 → 8"],
    explain: `<p>The 5 at the head goes, so 3 becomes the new head. The two 5's after the 3 go as well, so the 3 now points straight at the 8. The list is 3 → 8.</p>`
  },
  six: {
    contract: "Unlink every node whose value equals val; return the new head, which is null if nothing is left.",
    constraints: "Up to 10⁴ nodes: one pass with O(1) extra space.",
    example: "[7, 1, 7, 7, 2], val = 7 → [1, 2].",
    brute: "Copy the values to keep into a new list: O(n) time and O(n) space. Or first skip matching nodes at the head with a loop, then clean the rest.",
    bottleneck: "Not time. Removing a node means changing the node before it, and the head has no node before it, so without help it needs its own case.",
    invariant: "Everything from dummy.next to prev is kept and checked, and prev.next is the next node to check; prev moves only when that node is kept. It breaks if prev also moves after an unlink."
  },
  hints: {
    h1: `<p>To remove a node from a singly linked list, you change the <code>next</code> pointer of the node before it. Which node has no node before it, and how could you give it one?</p>`,
    h2: `<p>Put a dummy node in front of the head and walk a pointer <code>prev</code> that always stands on a node you have decided to keep. Look at <code>prev.next</code>: what do you do when it must go, and when should <code>prev</code> move?</p>`,
    idea: `<p><code>dummy = new ListNode(0, head)</code> and <code>prev = dummy</code>. While <code>prev.next != null</code>: if <code>prev.next.val == val</code>, set <code>prev.next = prev.next.next</code> and do not move; otherwise <code>prev = prev.next</code>. Return <code>dummy.next</code>.</p>`
  },
  steps: [
    { label: "Put a dummy in front", html: `<p><code>ListNode dummy = new ListNode(0, head)</code>. Now every real node, the head included, has a node before it, so one rule handles every removal.</p>` },
    { label: "Look one node ahead", html: `<p>Start <code>prev</code> at the dummy and always examine <code>prev.next</code>, the first node not checked yet. You need to stand on the node before the one you might remove.</p>` },
    { label: "Unlink or move on", html: `<p>If <code>prev.next.val == val</code>, unlink it with <code>prev.next = prev.next.next</code> and leave <code>prev</code> where it is: the node that slides into <code>prev.next</code> has not been checked. Otherwise the node stays, so move <code>prev</code> onto it.</p>` },
    { label: "Return dummy.next", html: `<p>The real head may have been removed, so the answer is <code>dummy.next</code>, not <code>head</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> At the top of the loop, the nodes from <code>dummy.next</code> to <code>prev</code> are exactly the kept nodes of the part already checked, in their original order, and none has value <code>val</code>. <code>prev.next</code> is the first unchecked node, and the unchecked nodes follow it in their original order.</p>
<p><b>Initialisation.</b> <code>prev</code> is the dummy, nothing has been checked, and <code>dummy.next</code> is the head, the first unchecked node.</p>
<p><b>Maintenance.</b> If <code>prev.next</code> has value <code>val</code>, pointing <code>prev.next</code> at the node after it removes it from the list; the checked part is unchanged, and the new <code>prev.next</code> is the next unchecked node, so <code>prev</code> correctly stays. Otherwise the node is kept, and moving <code>prev</code> onto it adds one kept node to the checked part.</p>
<p><b>Termination.</b> Every iteration either removes a node or moves <code>prev</code> past one, so after at most n iterations <code>prev.next</code> is <code>null</code>. Then every node has been checked, and the list starting at <code>dummy.next</code> holds exactly the kept nodes, in order.</p>`,
  complexity: `<p><b>Time:</b> each iteration unlinks one node or moves <code>prev</code> past one, and there are n nodes, so there are at most n iterations of O(1) pointer work: O(n).</p>
<p><b>Space:</b> O(1): one dummy node and one pointer. The removed nodes are not freed by hand; once nothing refers to them, the garbage collector reclaims them. A recursive version is shorter but uses one stack frame per node, which is a risk on very long lists.</p>`,
  traceNote: `<p>Each row is one look at <code>prev.next</code>. In the rows where the action is unlink, <code>prev</code> stays on the same node, because the node that slides into <code>prev.next</code> has not been checked yet. The first row removes the head, which works only because <code>prev</code> starts at the dummy.</p>`,
  wrong: [
    {
      id: "w1", label: "Returning head instead of dummy.next", defect: "edge-case",
      find: "        return dummy.next;                        // the old head may have been removed",
      replace: "        return head;                              // the old head may be gone",
      why: `<p><code>head</code> still points at the original first node, even after that node has been unlinked. When the head is removed the method returns a node that is no longer in the list, together with whatever it still points to: for [7] with val = 7 it returns [7] instead of null.</p>`,
      test: { a: [[7], 7], e: null }
    },
    {
      id: "w2", label: "Moving prev after an unlink", defect: "invariant",
      find: "            if (prev.next.val == val) {\n                prev.next = prev.next.next;       // unlink it; the node that slides in is still unchecked\n            } else {\n                prev = prev.next;                 // keep it and move on\n            }",
      replace: "            if (prev.next.val == val) {\n                prev.next = prev.next.next;\n            }\n            prev = prev.next;                     // moves on even after an unlink",
      why: `<p>After an unlink, <code>prev.next</code> is a node nobody has checked. Moving <code>prev</code> onto it skips that check, so the second of two matches in a row survives: [1, 7, 7] gives [1, 7]. When the removed node was the last one, <code>prev</code> even becomes <code>null</code> and the loop condition throws a <code>NullPointerException</code>.</p>`,
      test: { a: [[1, 7, 7], 7], e: [1] }, stress: true
    },
    {
      id: "w3", label: "No dummy, and an if for the head", defect: "edge-case",
      code: "class Solution {\n    public ListNode removeElements(ListNode head, int val) {\n        if (head != null && head.val == val) head = head.next;   // removes only one leading match\n        ListNode cur = head;\n        while (cur != null && cur.next != null) {\n            if (cur.next.val == val) cur.next = cur.next.next;\n            else cur = cur.next;\n        }\n        return head;\n    }\n}\n",
      why: `<p>Without a dummy the head needs its own rule, and here that rule is an <code>if</code>: it removes one matching head, but the next node can match too, and the loop only ever checks <code>cur.next</code>, never <code>cur</code> itself. [7, 7] keeps its second 7. It would need a <code>while</code>; the dummy removes the special case altogether.</p>`,
      test: { a: [[7, 7], 7], e: null }
    }
  ],
  variations: [
    `<p><b>Delete Node in a Linked List (LeetCode 237):</b> you get only the node to delete, not the head or the node before it, so copy the next node's value into it and unlink the next node instead.</p>`,
    `<p><b>Remove Duplicates from Sorted List (LeetCode 83) and II (LeetCode 82):</b> the same look-ahead unlink, but the test compares neighbours. In 82 every copy of a repeated value goes, the head included, so the dummy is needed again.</p>`,
    `<p><b>Partition List (LeetCode 86) and AC Coaches First (RS08):</b> instead of dropping nodes, move them: build two lists behind two dummy heads and join them at the end. That keeps the order inside each group and uses O(1) extra space.</p>`,
    `<p><b>Recursive version:</b> clean the rest with <code>removeElements(head.next, val)</code>, attach it to <code>head</code>, and return <code>head</code> or the cleaned rest. Short, but its recursion depth is the length of the list.</p>`
  ],
  explain: `<p>"To delete a node from a singly linked list I need the node before it, and the head has none. So I put a dummy node in front of the head; now every real node has a predecessor and the head isn't a special case. I walk a pointer prev that only stands on nodes I'm keeping, starting at the dummy, and I look at prev.next. If its value is val, I unlink it by pointing prev.next at the node after it, and I don't move prev, because the node that slides in hasn't been checked. Otherwise I move prev forward. When prev.next is null I'm done, and I return dummy.next, because the real head may have been removed. Each step removes a node or moves past one, so it's O(n) time and O(1) space. I'd test an empty list, a list where every node matches, matches at the head, and two matches in a row."</p>`,
  followups: [
    { q: "Can you do it without a dummy node?", a: "Yes: first move head forward while head != null && head.val == val, then run the same loop from head. The dummy removes that first loop, and with it the chance of writing it as an if." },
    { q: "What happens to the removed nodes?", a: "Nothing needs to be done in Java: once no reference points to them, the garbage collector reclaims them. In C or C++ you would have to free each unlinked node yourself." }
  ],
  insight: {
    trigger: "Remove or insert nodes in a singly linked list where the head itself may change.",
    technique: "A dummy (sentinel) node before the head, and a prev pointer that looks at prev.next.",
    invariant: "Everything up to prev is checked and kept; prev.next is the next node to check; prev moves only when it keeps a node.",
    trap: "Returning head instead of dummy.next, moving prev after an unlink, and an if instead of a while for matches at the head."
  },
  related: ["P0237", "P0083", "P0082", "P0086", "RS08"]
};
