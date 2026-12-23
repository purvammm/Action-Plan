export default {
  id: "P0021",
  source: "LeetCode 21",
  site: "leetcode",
  num: 21,
  title: "Merge Two Sorted Lists",
  url: "https://leetcode.com/problems/merge-two-sorted-lists/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["linked-list", "two-pointers"],
  module: "m10",

  contract: `<p>You get the heads of two singly linked lists, each sorted in non-decreasing order. Join them into one sorted list by relinking their nodes (no new nodes) and return its head. Either list may be empty; if both are, return <code>null</code>.</p>`,
  clarify: [
    { q: "Should I create new nodes or reuse the existing ones?", a: "Reuse them: the merged list is made by changing next pointers of the input nodes, so the extra space is O(1)." },
    { q: "What if one or both lists are empty?", a: "Return the other list; if both are empty, return null." },
    { q: "How should equal values be ordered?", a: "The values come out the same either way, but taking from list1 first on a tie keeps the merge stable, which matters when nodes carry more than a number." },
    { q: "Are both lists sorted the same way?", a: "Yes, both are in non-decreasing order." }
  ],
  constraints: `<p>0 ≤ number of nodes in each list ≤ 50 · −100 ≤ <code>Node.val</code> ≤ 100 · both lists are sorted in non-decreasing order</p>`,
  target: `<p>At most 100 nodes in total, so speed is not the issue. The target is the standard linear merge, O(m + n) time with O(1) extra space; it is also the merge step of merge sort.</p>`,
  handExample: {
    input: "list1 = [2, 5], list2 = [1, 5, 9]",
    answer: "[1, 2, 5, 5, 9]",
    accept: ["[1, 2, 5, 5, 9]", "1, 2, 5, 5, 9", "1 -> 2 -> 5 -> 5 -> 9", "1 → 2 → 5 → 5 → 9"],
    explain: `<p>Compare the fronts: 1 &lt; 2, take list2's 1; 2 &lt; 5, take list1's 2; 5 = 5, take list1's 5 first. list1 is now empty, so the rest of list2, [5, 9], is attached in one step.</p>`
  },
  six: {
    contract: "Relink the nodes of two sorted lists into one sorted list and return its head (null if both are empty).",
    constraints: "At most 50 nodes each: O(m + n) time and O(1) extra space is the standard.",
    example: "[1, 4, 6] and [2, 3, 7] → [1, 2, 3, 4, 6, 7].",
    brute: "Copy every value into an array, sort it and build new nodes: O((m + n) log(m + n)) time and O(m + n) space, ignoring that the inputs are already sorted.",
    bottleneck: "Sorting from scratch. The smallest value not yet placed is always at the front of one of the two lists, so one comparison per node is enough.",
    invariant: "dummy.next to tail is the sorted merge of the nodes taken so far, and none of them is bigger than a node still waiting. It breaks if tail is not moved on, or if the leftover list is not attached."
  },
  hints: {
    h1: `<p>Both lists are sorted. Where is the smallest node that has not been placed yet?</p>`,
    h2: `<p>Build the result behind a dummy node with a <code>tail</code> pointer. Compare the fronts of the two lists, attach the smaller one at <code>tail</code>, and move on in that list. What should happen when one list runs out?</p>`,
    idea: `<p><code>dummy = new ListNode()</code>, <code>tail = dummy</code>. While both lists are non-empty, attach the smaller front (list1's on a tie) to <code>tail.next</code>, advance that list, and move <code>tail</code> on. Then attach whatever is left in one step, <code>tail.next = list1 != null ? list1 : list2</code>, and return <code>dummy.next</code>.</p>`
  },
  steps: [
    { label: "Put a dummy in front of the result", html: `<p><code>ListNode dummy = new ListNode()</code> and <code>tail = dummy</code>. The first node attached is handled like every other one, so there is no separate decision about the head.</p>` },
    { label: "Take the smaller front", html: `<p>While both lists have nodes: if <code>list1.val &lt;= list2.val</code>, attach <code>list1</code> and advance <code>list1</code>; otherwise attach and advance <code>list2</code>. Then <code>tail = tail.next</code>, so <code>tail</code> is always the last node placed.</p>` },
    { label: "Attach the leftover", html: `<p>When one list is empty, the other is already sorted and every node in it is at least as big as everything placed. One assignment attaches all of it: <code>tail.next = (list1 != null) ? list1 : list2</code>.</p>` },
    { label: "Return dummy.next", html: `<p>The dummy is only a placeholder; the merged list starts at <code>dummy.next</code>, which is <code>null</code> when both inputs were empty.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> At the top of the loop, the list from <code>dummy.next</code> to <code>tail</code> is sorted and consists of exactly the nodes taken so far; each taken node is at most every node still in <code>list1</code> and <code>list2</code>; and <code>list1</code> and <code>list2</code> point at the untaken parts, each still sorted.</p>
<p><b>Initialisation.</b> Nothing has been taken, the merged part is empty, and both inputs are untouched.</p>
<p><b>Maintenance.</b> Each list is sorted, so its front is its smallest node, and the smaller of the two fronts is the smallest untaken node overall. Attaching it after <code>tail</code> keeps the merged part sorted (it is at least every taken node, by the invariant) and keeps "taken ≤ untaken" (it is at most every untaken node). Advancing that list and <code>tail</code> restores the pointers.</p>
<p><b>Termination.</b> Every iteration takes one node, so the loop ends after at most m + n iterations, when one list is empty. The other list then holds all the remaining nodes, sorted and none smaller than a taken node, so attaching it in one step gives the complete sorted merge.</p>`,
  complexity: `<p><b>Time:</b> each loop iteration places one node with one comparison and a few assignments, and the leftover is attached at once: at most m + n iterations of O(1) work, O(m + n).</p>
<p><b>Space:</b> O(1): one dummy node and a few references; no input node is copied. The recursive version (the smaller head, with its <code>next</code> set to the merge of the rest) is just as clear, but it uses one stack frame per node.</p>`,
  traceNote: `<p>Each row shows what is left in each list after one node is taken; the last column shows only the nodes placed so far, from <code>dummy.next</code> to <code>tail</code>. In the last row the rest of list2, [7], is attached in one step.</p>`,
  wrong: [
    {
      id: "w1", label: "Dropping the leftover nodes", defect: "edge-case",
      find: "        tail.next = (list1 != null) ? list1 : list2;   // at most one list is left, and it is sorted\n",
      replace: "",
      why: `<p>The loop stops as soon as one list is empty, and the other may still hold nodes. Without the final assignment they are never attached. When one input is empty the loop does not run at all, so [] and [1] give <code>null</code>.</p>`,
      test: { a: [[], [1]], e: [1] }, stress: true
    },
    {
      id: "w2", label: "Not moving tail on", defect: "invariant",
      find: "            tail = tail.next;\n",
      replace: "",
      why: `<p><code>tail</code> must always be the last node placed. If it stays on the dummy, every iteration overwrites <code>dummy.next</code>, so each new node replaces the previous one instead of following it. [1] and [2] give [2]: the 1 was attached and then replaced.</p>`,
      test: { a: [[1], [2]], e: [1, 2] }
    },
    {
      id: "w3", label: "Returning the dummy itself", defect: "off-by-one",
      find: "        return dummy.next;",
      replace: "        return dummy;                             // includes the placeholder node",
      why: `<p>The dummy is a placeholder with value 0 in front of the real result. Returning it adds a 0 at the front of every answer, and for two empty lists the answer is [0] instead of <code>null</code>.</p>`,
      test: { a: [[], []], e: null }
    }
  ],
  variations: [
    `<p><b>Merge k Sorted Lists (LeetCode 23, in this module's practice):</b> keep the k fronts in a <code>PriorityQueue</code> ordered by value and repeatedly attach the smallest: O(N log k) for N nodes in total.</p>`,
    `<p><b>Sort List (LeetCode 148):</b> merge sort on a linked list: split at the middle with fast and slow pointers, sort both halves, and join them with this merge.</p>`,
    `<p><b>Merge Sorted Array (LeetCode 88):</b> the same merge on arrays, written from the back so that no value is overwritten before it has been read.</p>`,
    `<p><b>Recursive merge:</b> if either list is empty, return the other; otherwise the smaller head's <code>next</code> becomes the merge of the rest. Short, with O(m + n) recursion depth.</p>`
  ],
  explain: `<p>"Both lists are sorted, so the smallest node not yet placed is always at the front of one of them. I build the result behind a dummy node with a tail pointer, so I never have to choose the head separately. While both lists have nodes, I compare the two fronts, attach the smaller one at tail.next, taking list1's on a tie so the merge is stable, advance that list, and move tail on. When one list runs out, the other is already sorted and every node in it is at least as big as everything placed, so I attach it in one step. The invariant is that dummy.next to tail is the sorted merge of everything taken, and nothing taken is bigger than anything left. I return dummy.next. It's O(m plus n) time and O(1) extra space, because I only relink existing nodes. I'd test one empty list, both empty, equal values, and one list entirely smaller than the other."</p>`,
  followups: [
    { q: "How would you merge k sorted lists?", a: "Keep the current front of each list in a PriorityQueue<ListNode> ordered by Comparator.comparingInt(node -> node.val); poll the smallest, attach it, and offer its next. O(N log k) for N nodes in total (LeetCode 23)." },
    { q: "Why take from list1 on a tie?", a: "It makes the merge stable: equal elements keep their original order, list1's before list2's. With plain numbers nothing changes, but when nodes carry records, such as two trains with the same departure time, stability is part of the contract, and merge sort relies on it." }
  ],
  insight: {
    trigger: "Combine two sorted sequences into one sorted sequence.",
    technique: "A linear merge with a dummy head and a tail pointer; attach the leftover in one step.",
    invariant: "dummy.next to tail is the sorted merge of the nodes taken, and every taken node is at most every node still waiting.",
    trap: "Forgetting the leftover list, not moving tail on, and returning dummy instead of dummy.next."
  },
  related: ["P0023", "P0148", "P0088", "P0206"]
};
