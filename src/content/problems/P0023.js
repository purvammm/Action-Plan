export default {
  id: "P0023",
  source: "LeetCode 23",
  site: "leetcode",
  num: 23,
  title: "Merge k Sorted Lists",
  url: "https://leetcode.com/problems/merge-k-sorted-lists/",
  difficulty: "Hard",
  tier: 1,
  minutes: 30,
  patterns: ["heap", "linked-list", "divide-conquer"],
  module: "m10",

  contract: `<p>You get an array of <code>k</code> singly linked lists, each sorted in non-decreasing order. Merge them all into one list sorted in non-decreasing order and return its head. The array may be empty and any list in it may be empty; if there are no nodes at all, return <code>null</code>. Relinking the existing nodes is the expected approach.</p>`,
  clarify: [
    { q: "Can the array be empty, or contain empty lists?", a: "Both. k can be 0, and lists[i] can be null (an empty list). With no nodes at all the answer is null." },
    { q: "Can values repeat, inside one list or across lists?", a: "Yes. Equal values may come out in any order relative to each other; only the sorted order of values is checked." },
    { q: "How large are k and the total number of nodes?", a: "k is at most 10⁴ and the total number of nodes N is at most 10⁴, with each list at most 500 long." },
    { q: "Should I build new nodes?", a: "No need: relink the given nodes. Then the only extra memory is whatever structure picks the next node." }
  ],
  constraints: `<p>0 ≤ k ≤ 10⁴ · 0 ≤ length of each list ≤ 500 · −10⁴ ≤ <code>val</code> ≤ 10⁴ · every list is sorted in non-decreasing order · N, the total number of nodes, is at most 10⁴</p>`,
  target: `<p>At LeetCode's limits, O(N log k) is about 10⁴ × 14 = 1.4·10⁵ heap steps. Merging the lists one at a time costs O(kN) in the worst case, about 10⁸ steps here, and it grows with the square of the input: the first performance test (k = 2·10⁴, N = 2·10⁵, bigger than LeetCode's limits on purpose) needs about 2·10⁹ steps that way. Sorting all values is O(N log N) and fast enough, but it ignores the sorted input and builds new nodes. The target is O(N log k): a heap of size k, or merging in pairs.</p>`,
  handExample: {
    input: "lists = [[2, 6, 9], [1, 7], [3, 4]]",
    answer: "[1, 2, 3, 4, 6, 7, 9]",
    accept: ["[1, 2, 3, 4, 6, 7, 9]", "1, 2, 3, 4, 6, 7, 9", "1 2 3 4 6 7 9"],
    explain: `<p>Start with the three fronts 2, 1 and 3. Take 1 and its list offers 7; take 2, which offers 6; take 3, which offers 4; take 4, and that list is finished. Then 6 (offering 9), 7 and 9. At every step the answer's next node is the smallest of the current fronts.</p>`
  },
  six: {
    contract: "Merge k sorted lists (k may be 0, any list may be empty) into one sorted list and return its head, or null when there are no nodes.",
    constraints: "k ≤ 10⁴ lists and N ≤ 10⁴ nodes in total. O(N log k) is the target; O(kN) grows with the square of the input.",
    example: "[[2, 6, 9], [1, 7], [3, 4]] → [1, 2, 3, 4, 6, 7, 9].",
    brute: "Merge the lists one at a time into a growing result: every merge walks the result built so far, O(kN) time. Or collect all values, sort and rebuild: O(N log N) time and O(N) extra space.",
    bottleneck: "Each step only needs the smallest of the k current fronts. Scanning all k fronts costs O(k) per node; a min-heap of the fronts gives the smallest in O(log k).",
    invariant: "The heap holds exactly one node per list that still has untaken nodes, its first untaken node; the merged part is sorted and no taken node is bigger than a node in the heap. It breaks if an empty list (null) is offered to the heap, or if the successor of the polled node is not offered."
  },
  hints: {
    h1: `<p>Merging two sorted lists compares two fronts. With k lists, what do you need to find at every step, and which data structure finds it quickly?</p>`,
    h2: `<p>Keep the current front of every non-empty list in a <code>PriorityQueue&lt;ListNode&gt;</code> ordered by value. After you take the smallest front, which node becomes the new front of that list?</p>`,
    idea: `<p>Offer every non-null head to a min-heap ordered by <code>Comparator.comparingInt(node -&gt; node.val)</code>. While the heap is not empty: poll the smallest node, attach it after <code>tail</code>, and offer its <code>next</code> if there is one. Build behind a dummy node and return <code>dummy.next</code>.</p>`
  },
  steps: [
    { label: "Put each list's front into a min-heap", html: `<p>Create <code>new PriorityQueue&lt;&gt;(Comparator.comparingInt(node -&gt; node.val))</code> and offer every head that is not <code>null</code>. An empty list has no front, and <code>PriorityQueue</code> rejects <code>null</code>.</p>` },
    { label: "Take the smallest front", html: `<p><code>poll()</code> returns the smallest untaken node of all the lists. Attach it with <code>tail.next = smallest</code> and move <code>tail</code> to it.</p>` },
    { label: "Refill from the same list", html: `<p>If <code>smallest.next</code> is not <code>null</code>, offer it: it is now the front of that list. The heap never holds more than one node per list, so at most k nodes.</p>` },
    { label: "Return dummy.next", html: `<p>When the heap is empty every node has been attached. The last node attached is the end of its own list, so its <code>next</code> is already <code>null</code>. Return <code>dummy.next</code>, which is <code>null</code> when there were no nodes.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> At the top of the loop: (1) <code>dummy.next</code> to <code>tail</code> is sorted and consists of exactly the nodes taken so far; (2) the heap contains, for every list that still has untaken nodes, exactly its first untaken node, and nothing else; (3) no taken node is bigger than any untaken node.</p>
<p><b>Initialisation.</b> Nothing is taken, and the heap holds every non-null head, which is the first untaken node of each non-empty list.</p>
<p><b>Maintenance.</b> Each list is sorted, so its first untaken node is its smallest untaken node; by (2) the heap's minimum is therefore the smallest untaken node overall. Attaching it after <code>tail</code> keeps the merged part sorted, because by (3) it is at least every taken node, and keeps (3), because it is at most every remaining node. Its list's first untaken node is now its <code>next</code>, which is offered if it exists, so (2) holds again.</p>
<p><b>Termination.</b> Every iteration takes one node and there are N nodes, so the loop ends after N iterations. The heap is then empty, so by (2) no list has untaken nodes, and by (1) the merged list contains all N nodes in sorted order.</p>`,
  complexity: `<p><b>Time:</b> the first loop makes up to k <code>offer</code> calls, O(k log k). Then each of the N nodes is polled once and offered at most once, and each of those operations costs O(log k), because the heap never holds more than k nodes. Total O(N log k + k log k). Merging one list at a time is worse: the i-th merge walks the result so far, up to i·N/k nodes, so the merges add up to about kN/2 steps, which is O(kN).</p>
<p><b>Space:</b> O(k) for the heap, which is an array of up to k references inside <code>PriorityQueue</code>. The nodes are relinked, not copied, so nothing else grows with N.</p>`,
  traceNote: `<p>Each row shows the node taken, the node offered from the same list, the fronts left in the heap (as sorted values) and the merged list so far. The heap never holds two nodes from the same list, and the empty list contributes nothing at any point.</p>`,
  wrong: [
    {
      id: "w1", label: "Merging one list at a time", defect: "too-slow",
      code: `class Solution {
    public ListNode mergeKLists(ListNode[] lists) {
        ListNode result = null;
        for (ListNode list : lists) result = mergeTwo(result, list);   // the result keeps growing
        return result;
    }

    private ListNode mergeTwo(ListNode a, ListNode b) {
        ListNode dummy = new ListNode(), tail = dummy;
        while (a != null && b != null) {
            if (a.val <= b.val) { tail.next = a; a = a.next; }
            else { tail.next = b; b = b.next; }
            tail = tail.next;
        }
        tail.next = (a != null) ? a : b;
        return dummy.next;
    }
}
`,
      why: `<p>Each call is a correct two-list merge, but the first argument is the whole result so far. The i-th merge walks up to i·N/k nodes, so the total is about kN/2. With 2·10⁴ lists of 10 nodes that is about 2·10⁹ node visits, against about N log k = 3·10⁶ heap steps for the reference.</p>`,
      perf: 1
    },
    {
      id: "w2", label: "Offering empty lists to the heap", defect: "null-pointer",
      find: "        for (ListNode head : lists) if (head != null) fronts.offer(head);   // an empty list has no front\n",
      replace: "        for (ListNode head : lists) fronts.offer(head);\n",
      why: `<p>An empty list is a <code>null</code> head. <code>PriorityQueue.offer(null)</code> throws a <code>NullPointerException</code>, because the heap has to compare its elements. Two lists, one of them empty, are enough to fail.</p>`,
      test: { a: [[[], [1]]], e: [1] }, stress: true
    },
    {
      id: "w3", label: "Merging in pairs without the empty case", defect: "edge-case",
      code: `class Solution {
    public ListNode mergeKLists(ListNode[] lists) {
        return mergeRange(lists, 0, lists.length - 1);
    }

    private ListNode mergeRange(ListNode[] lists, int lo, int hi) {
        if (lo == hi) return lists[lo];
        int mid = lo + (hi - lo) / 2;
        return mergeTwo(mergeRange(lists, lo, mid), mergeRange(lists, mid + 1, hi));
    }

    private ListNode mergeTwo(ListNode a, ListNode b) {
        ListNode dummy = new ListNode(), tail = dummy;
        while (a != null && b != null) {
            if (a.val <= b.val) { tail.next = a; a = a.next; }
            else { tail.next = b; b = b.next; }
            tail = tail.next;
        }
        tail.next = (a != null) ? a : b;
        return dummy.next;
    }
}
`,
      why: `<p>Divide and conquer is a good O(N log k) alternative, but the base case only covers a range of one list. With k = 0 the first call is <code>mergeRange(0, -1)</code>; <code>mid</code> becomes 0 (Java's division truncates −1/2 to 0) and <code>lists[0]</code> throws <code>ArrayIndexOutOfBoundsException</code>. The fix is <code>if (lo &gt; hi) return null;</code>.</p>`,
      test: { a: [[]], e: null }
    }
  ],
  variations: [
    `<p><b>Merging in pairs (divide and conquer):</b> merge list 1 with list 2, list 3 with list 4, and so on, then merge the results in pairs again. There are log k rounds and each round touches every node once, so O(N log k) without a heap. Done bottom-up in a loop it needs O(1) extra space; recursively, O(log k) stack.</p>`,
    `<p><b>Kth Smallest Element in a Sorted Matrix (LeetCode 378) and Find K Pairs with Smallest Sums (LeetCode 373):</b> the same heap of fronts. Each popped item offers its successor (the next cell in its row, or the next pair), and you stop after k pops.</p>`,
    `<p><b>External merge sort:</b> a Rail Saathi nightly job that must sort more booking records than fit in memory sorts chunks into files, then merges k sorted files with exactly this heap, reading one record at a time from each file.</p>`
  ],
  explain: `<p>"First I check the edge cases: k can be zero and any list can be empty, and then I return null. In a two-list merge I compare two fronts; with k lists I need the smallest of k fronts at every step, which is a job for a min-heap. I put every non-null head in a PriorityQueue ordered with Comparator.comparingInt on the value. Then I loop: poll the smallest node, attach it after a tail pointer behind a dummy head, and if it has a next node I offer that, because it is now the front of its list. The invariant is that the heap holds exactly one node per unfinished list, its first untaken node, so the heap's minimum is the smallest untaken node overall. Each of the N nodes goes in and out of a heap of at most k nodes, so it's O(N log k) time and O(k) extra space. Merging one list at a time would be O(kN), because the result keeps growing. I'd test no lists, only empty lists, equal values across lists, and a single list."</p>`,
  followups: [
    { q: "Why is merging one list at a time slower, when each merge is linear?", a: "Each merge is linear in the size of the result so far, and that result keeps growing. The i-th merge walks about i·N/k nodes, so k merges cost about kN/2 in total: O(kN), compared with O(N log k) for the heap." },
    { q: "Can you do it without a heap?", a: "Yes, by merging in pairs: log k rounds of two-list merges, each round touching all N nodes, so O(N log k). Bottom-up, with a step that doubles each round, it needs O(1) extra space." }
  ],
  insight: {
    trigger: "Combine k sorted sequences into one, or repeatedly take the smallest of several moving fronts.",
    technique: "A min-heap of the current fronts, one per sequence: poll the smallest and offer its successor.",
    invariant: "The heap holds the first untaken node of every unfinished list, so its top is the smallest untaken node overall.",
    trap: "Offering null for an empty list; merging one list at a time, which is O(kN); writing the comparator as a subtraction instead of Comparator.comparingInt."
  },
  related: ["P0021", "P0378", "P0373", "P0148"]
};
