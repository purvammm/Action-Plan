export default {
  id: "RS08",
  source: "Rail Saathi original",
  site: "original",
  title: "AC Coaches First",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["linked-list"],
  module: "m10",

  statement: `<p>At the Rail Saathi yard in Vadodara, each train is stored as a singly linked list of coaches, starting from the coach next to the engine. A node holds a coach code: a positive code is an AC coach and a negative code is a non-AC coach. For the coach-position board on the platform, the yard wants every AC coach first and every non-AC coach after them, with each group still in its original order.</p>
<p>Reorder the train <b>in place</b> and return its new head. Relink the existing nodes: do not create new coaches and do not change any node's code. A dummy node that you leave out of the answer is fine. Use O(1) extra space.</p>
<p><b>Input:</b> <code>head</code>, the first coach, or <code>null</code> for an empty train. <b>Output:</b> the head of the reordered train (<code>null</code> if it is empty).</p>
<p><b>Method:</b> <code>public ListNode acCoachesFirst(ListNode head)</code></p>
<p><b>Constraints:</b> 0 ≤ number of coaches ≤ 2·10⁵ · every code is a non-zero integer with |code| ≤ 10⁹ · codes may repeat · the tests check that the answer consists of the original nodes, each still carrying its own code, and that it ends in <code>null</code>.</p>`,
  examples: [
    { input: "head = [3, -1, 5, -2, 7]", output: "[3, 5, 7, -1, -2]", explain: `<p>The AC coaches are 3, 5 and 7, in that order, so they come first. The non-AC coaches -1 and -2 follow, also in their original order.</p>` },
    { input: "head = [-4, -8, 6]", output: "[6, -4, -8]", explain: `<p>The only AC coach is at the rear, so it becomes the new head. Coach -8 used to point at coach 6; it is now the last coach, so its <code>next</code> must become <code>null</code>.</p>` },
    { input: "head = []", output: "[]", explain: `<p>An empty train stays empty: return <code>null</code>.</p>` }
  ],

  contract: `<p>You get the head of a singly linked list whose values are non-zero coach codes. Rearrange the nodes so that every node with a positive code comes before every node with a negative code, and the nodes inside each group keep the order they had. This is a <i>stable partition</i>. Return the new head. The answer must reuse the original nodes with their codes unchanged and must end in <code>null</code>; only O(1) extra space is allowed.</p>`,
  clarify: [
    { q: "Which coaches count as AC?", a: "Those with a positive code. Codes are never 0, so the sign alone decides the group." },
    { q: "Must each group keep its order?", a: "Yes. [3, -1, 5] becomes [3, 5, -1]; [5, 3, -1] would be wrong even though it also puts AC coaches first." },
    { q: "May I copy the codes into an array, sort them and write them back?", a: "No. The nodes themselves must move (the tests check node identity and that each node keeps its code), and the extra space must be O(1). A constant number of dummy nodes is fine as long as they are not part of the answer." },
    { q: "What if every coach is in one group, or the train is empty?", a: "Return the train unchanged; for an empty train return null. These cases still need care, because the join step then works with an empty group." }
  ],
  constraints: `<p>0 ≤ n ≤ 2·10⁵ coaches · codes are non-zero with |code| ≤ 10⁹ · codes may repeat · relink the original nodes · O(1) extra space</p>`,
  target: `<p>n = 2·10⁵ allows O(n) or O(n log n). An approach that walks from the front to the end of the AC group for every AC coach costs about (n/2)²/2 = 5·10⁹ steps on a train that alternates non-AC and AC coaches, which is far too slow. One pass with a constant number of pointers is 2·10⁵ steps, O(n) time and O(1) extra space. The codes are only compared with 0, so their size does not matter.</p>`,
  handExample: {
    input: "head = [-2, 4, -6, 8, 1]",
    answer: "[4, 8, 1, -2, -6]",
    accept: ["[4, 8, 1, -2, -6]", "4, 8, 1, -2, -6", "4 8 1 -2 -6"],
    explain: `<p>The AC coaches in order are 4, 8 and 1; the non-AC coaches in order are -2 and -6. Put the first group in front of the second: [4, 8, 1, -2, -6]. Coach 1 was last and stays last in its group, but coach -6 now ends the train, so its <code>next</code> (which pointed at 8) must be cleared.</p>`
  },
  six: {
    contract: "Stable partition of a linked list: positive codes first, then negative codes, each group in its original order; relink the original nodes, O(1) extra space, return the new head.",
    constraints: "n ≤ 2·10⁵ and codes are non-zero: aim for one O(n) pass with O(1) extra space.",
    example: "[3, -1, 5, -2, 7] → [3, 5, 7, -1, -2]; [-4, -8, 6] → [6, -4, -8].",
    brute: "Collect the nodes of each group in two ArrayLists, then relink them in that order: O(n) time but O(n) extra space, which the contract forbids. Moving each AC coach by walking from the front is O(1) space but O(n²) time.",
    bottleneck: "Both groups can be built while walking the list once, if we always know where each group ends. A tail pointer per group gives O(1) appends, and a dummy head per group removes the empty-group special cases.",
    invariant: "After each coach, the AC list holds exactly the AC coaches seen so far and the non-AC list the non-AC ones, each in original order. It breaks if the last non-AC coach keeps its old next pointer (the train loops) or if the old head is returned."
  },
  hints: {
    h1: `<p>You may only change links, never codes. Picture a yard with two empty sidings: how would you sort the coaches into them while the train passes once, so that each siding keeps the order in which its coaches arrived?</p>`,
    h2: `<p>Keep two lists, each with a dummy head and a pointer to its last node. Appending a node at a tail keeps arrival order, and the dummy means the first append is no different from the others. What must be true of the two lists after each coach is placed?</p>`,
    idea: `<p>Walk the train once and append each node to the tail of its group (<code>tail.next = cur; tail = cur</code>). Afterwards set <code>nonAcTail.next = null</code>, because that node may still point at an AC coach. Then join the groups with <code>acTail.next = nonAcDummy.next</code> and return <code>acDummy.next</code>, which is correct even when one group is empty.</p>`
  },
  steps: [
    { label: "Set up two dummy heads", html: `<p>Create <code>acDummy</code> and <code>nonAcDummy</code>, and let <code>acTail</code> and <code>nonAcTail</code> point at them. The dummies are never part of the answer; they only spare you the "is this group still empty?" branch.</p>` },
    { label: "Append each coach to its group", html: `<p>Walk the train with <code>cur</code>. If <code>cur.val &gt; 0</code>, link it after <code>acTail</code> and move <code>acTail</code> to it; otherwise do the same with the non-AC tail. The loop reads <code>cur.next</code> only after the body, and the body never changes <code>cur.next</code>, so the rest of the train is never lost.</p>` },
    { label: "Close the non-AC group", html: `<p>Set <code>nonAcTail.next = null</code>. During the walk every node kept its old <code>next</code>, so the last non-AC coach may still point at a later AC coach; without this line the train becomes a loop.</p>` },
    { label: "Join the groups and return", html: `<p>Set <code>acTail.next = nonAcDummy.next</code> and return <code>acDummy.next</code>. If there are no AC coaches, <code>acTail</code> is the dummy itself and the answer is the non-AC group; if there are no non-AC coaches, <code>nonAcDummy.next</code> is <code>null</code> and the AC group ends there.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Before each loop step, the list from <code>acDummy.next</code> to <code>acTail</code> consists of exactly the AC coaches that came before <code>cur</code>, in their original order, and the list from <code>nonAcDummy.next</code> to <code>nonAcTail</code> consists of exactly the non-AC coaches before <code>cur</code>, in order. The nodes from <code>cur</code> onwards are still linked as in the input.</p>
<p><b>Initialisation.</b> Before the first coach both groups are empty (each tail is its dummy), and <code>cur = head</code> is the untouched input.</p>
<p><b>Maintenance.</b> Suppose <code>cur</code> is an AC coach. Setting <code>acTail.next = cur</code> appends it after the last AC coach seen so far, so the AC group gains exactly this coach, at the end, which keeps the order. The non-AC group is unchanged. The assignment changes the <code>next</code> field of an earlier node, never of <code>cur</code>, so <code>cur.next</code> still leads to the unplaced coaches and the loop can advance. The non-AC case is symmetric.</p>
<p><b>Termination.</b> When <code>cur</code> becomes <code>null</code>, the two groups together hold every coach, each group in original order. Every node except the two tails points at the next node of its own group, or still at its old successor if it is a tail. Setting <code>nonAcTail.next = null</code> ends the non-AC group, and <code>acTail.next = nonAcDummy.next</code> makes the AC group continue into it. The result is one chain that visits every original node exactly once and ends in <code>null</code>, with all AC coaches first: the required stable partition. No node was created for the answer and no code was changed.</p>`,
  complexity: `<p><b>Time:</b> the loop visits each of the n nodes once and does a comparison and two pointer assignments for it, O(1) per node. The two steps after the loop are O(1). Total O(n): 2·10⁵ steps at the maximum.</p>
<p><b>Space:</b> O(1) extra: two dummy nodes (an <code>int</code> and a reference each, about 24 bytes) and three pointers, whatever the length of the train. The brute force with two <code>ArrayList</code>s stores a reference per node, about 0.8 MB for 2·10⁵ coaches plus the arrays' growth, which is what the contract rules out.</p>`,
  traceNote: `<p>Each row is one coach. Watch each group grow only at its tail, so the order inside a group never changes. After the last row the AC group ends with 7, whose <code>next</code> is then pointed at the non-AC group, and coach -2's old link is cleared.</p>`,
  wrong: [
    {
      id: "w1", label: "Leaving the last non-AC coach linked onwards", defect: "null-pointer",
      find: "        nonAcTail.next = null;                  // the last non-AC coach may still point at an AC coach\n",
      replace: "",
      why: `<p>During the walk every node keeps its old <code>next</code>. When the train ends with an AC coach that follows a non-AC coach, the last non-AC coach still points at that AC coach. On [-1, 2] the answer becomes 2 → -1 → 2 → … a loop, and any code that walks the train never stops. The tail of the group that ends the answer must be set to <code>null</code> explicitly.</p>`,
      test: { a: [[-1, 2]], e: [2, -1] }, stress: true
    },
    {
      id: "w2", label: "Returning the old head", defect: "edge-case",
      find: "        return acDummy.next;",
      replace: "        return head;                           // the old first coach",
      why: `<p>The first coach is only the new head when it is an AC coach (or when there are no AC coaches). On [-7, 7] the new head is 7, but this version returns -7, which is now the last coach, so the answer is just [-7]. The new head is whatever follows the dummy of the group that comes first.</p>`,
      test: { a: [[-7, 7]], e: [7, -7] }
    },
    {
      id: "w3", label: "Detaching a coach before moving past it", defect: "null-pointer",
      find: "                nonAcTail = cur;\n            }\n",
      replace: "                nonAcTail = cur;\n            }\n            cur.next = null;                    // detach the coach from the rest\n",
      why: `<p>Clearing <code>cur.next</code> inside the body looks tidy, but the loop's update <code>cur = cur.next</code> reads that field afterwards, so the walk stops after the first coach and the rest of the train is lost. On [3, -1] the answer is only [3]. Save the next node in a variable before changing any link, or do not change <code>cur.next</code> at all.</p>`,
      test: { a: [[3, -1]], e: [3, -1] }
    },
    {
      id: "w4", label: "Walking from the front for every AC coach", defect: "too-slow",
      code: "class Solution {\n    public ListNode acCoachesFirst(ListNode head) {\n        ListNode dummy = new ListNode(0, head);\n        ListNode prev = dummy, cur = head;\n        while (cur != null) {\n            if (cur.val > 0) {\n                ListNode lastAc = dummy;                       // find the end of the AC group again\n                while (lastAc.next != cur && lastAc.next.val > 0) lastAc = lastAc.next;\n                if (lastAc.next == cur) { prev = cur; cur = cur.next; continue; }   // already in place\n                prev.next = cur.next;                          // unlink cur\n                cur.next = lastAc.next;                        // and insert it after the AC group\n                lastAc.next = cur;\n                cur = prev.next;\n            } else {\n                prev = cur;\n                cur = cur.next;\n            }\n        }\n        return dummy.next;\n    }\n}\n",
      why: `<p>This version is correct and uses O(1) space, but it finds the end of the AC group by walking from the front every time it moves a coach. On a train that alternates non-AC and AC coaches, the k-th AC coach walks past k − 1 earlier ones, about 5·10⁹ steps for 2·10⁵ coaches. A tail pointer per group makes every append O(1).</p>`,
      perf: 1
    }
  ],
  variations: [
    `<p><b>Partition List (LeetCode 86):</b> the same two dummy heads and tails, with "value less than x" deciding the group instead of the sign.</p>`,
    `<p><b>Odd Even Linked List (LeetCode 328):</b> the group depends on the node's position, not its value; the same append-to-tail loop works, and the last tail must again be closed with <code>null</code>.</p>`,
    `<p><b>Three groups:</b> if the board wanted AC, then sleeper, then general coaches, keep three dummies and three tails and join them in order. On an array, a stable partition into groups in O(1) extra space is hard (it needs rotations, O(n log n)), and the unstable Dutch national flag method of Sort Colors (LeetCode 75) loses the order. On a linked list, stability is free because moving a node is only relinking.</p>`,
    `<p><b>Merge Two Sorted Lists (LeetCode 21):</b> the reverse operation uses the same tool, a dummy head and a tail pointer that only ever appends.</p>`
  ],
  explain: `<p>"I'm asked for a stable partition of a linked list, in place, with AC coaches first. Since I may only relink nodes, I'll build two separate chains while I walk the train once: one for AC coaches and one for non-AC coaches, each with a dummy head and a tail pointer. For each coach I append it at the tail of its group, which keeps the original order inside the group, and the dummy means I never special-case an empty group. The invariant is that each chain holds exactly the coaches of its group seen so far, in order. At the end there are two things to remember: the last non-AC coach may still point at an AC coach, so I set its next to null, and the head may have changed, so I return acDummy.next after joining acTail to the non-AC chain. That's one pass, O(n) time, and O(1) extra space, just two dummies and a few pointers. I'd test an empty train, a train with only one kind of coach, and a train that ends with an AC coach after a non-AC one, which is the case that creates a loop if I forget the null."</p>`,
  followups: [
    { q: "Can you do it without dummy nodes?", a: "Yes: start the four head and tail pointers at null and handle the first node of each group separately, then join carefully when either group is empty. The dummies remove all of those branches, which is why I prefer them; they cost two small objects." },
    { q: "How would you check your answer for a loop in a test?", a: "Walk the returned list with Floyd's fast and slow pointers, or count nodes and stop after n + 1 steps: a correct answer has exactly n nodes and ends in null. The course harness checks node identity with an IdentityHashMap for the same reason." }
  ],
  insight: {
    trigger: "Reorder a linked list into groups while keeping the order inside each group, in place.",
    technique: "One pass with a dummy head and a tail pointer per group, appending each node to its group's tail; then close the last group with null and join the groups.",
    invariant: "Each group's chain holds exactly the nodes of that group seen so far, in their original order.",
    trap: "Forgetting to set the last tail's next to null (the list becomes a loop) and returning the old head."
  },
  related: ["P0086", "P0021", "P0148", "P0075"]
};
