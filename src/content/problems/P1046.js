export default {
  id: "P1046",
  source: "LeetCode 1046",
  site: "leetcode",
  num: 1046,
  title: "Last Stone Weight",
  url: "https://leetcode.com/problems/last-stone-weight/",
  difficulty: "Easy",
  tier: 1,
  minutes: 15,
  patterns: ["heap"],
  module: "m12",

  contract: `<p>You get an array <code>stones</code> of positive weights. Repeat one step while at least two stones remain: take the two heaviest stones, with weights x ≤ y. If x = y, both are destroyed. Otherwise the lighter one is destroyed and the heavier one stays with the new weight y − x. When at most one stone is left, return its weight, or 0 if no stone is left.</p>`,
  clarify: [
    { q: "If several stones share the heaviest weight, which ones do I take?", a: "Any of them. Stones of equal weight are interchangeable, so the final answer does not depend on which copy you pick." },
    { q: "Does the stone of weight y − x take part in later steps?", a: "Yes. It goes back among the remaining stones and can be one of the two heaviest in the very next step." },
    { q: "What if every stone is destroyed?", a: "Return 0. This happens, for example, when the last two stones have equal weight." },
    { q: "Can there be only one stone at the start?", a: "Yes, n can be 1. Then no step happens and the answer is that stone's weight." }
  ],
  constraints: `<p>1 ≤ <code>stones.length</code> ≤ 30 · 1 ≤ <code>stones[i]</code> ≤ 1000</p>`,
  target: `<p>With n ≤ 30 the constraints allow almost anything: even sorting all stones again before every step costs at most 30 sorts of 30 numbers, a few thousand comparisons. So this problem is not about passing a time limit. It is the smallest clean use of a max-heap: every step needs the two largest values of a collection that changes by one insertion per step. The heap does a step in O(log n), and the same loop is what you need when it runs over 10⁵ items (see the variations).</p>`,
  handExample: {
    input: "stones = [3, 5, 8, 1]",
    answer: "1",
    accept: ["1", "one"],
    explain: `<p>Smash 8 and 5: a stone of weight 3 goes back, leaving [3, 3, 1]. Smash the two 3s: both are destroyed, leaving [1]. One stone is left, so the answer is 1.</p>`
  },
  six: {
    contract: "Repeatedly smash the two heaviest stones; equal ones both vanish, otherwise the heavier keeps weight y − x; return the last weight, or 0 if none is left.",
    constraints: "n ≤ 30 and weights ≤ 1000, so any polynomial method passes; a heap makes each step O(log n).",
    example: "[3, 5, 8, 1] → smash 8 and 5 → [3, 3, 1] → smash 3 and 3 → [1] → 1.",
    brute: "Sort the remaining stones before every step and take the last two: at most n − 1 steps of O(n log n) each, so O(n² log n) time and O(n) space.",
    bottleneck: "Each step sorts everything again although only one stone changed. A max-heap gives the largest stone in O(1) and restores its order after one insertion in O(log n).",
    invariant: "The heap holds exactly the stones still on the table, with the heaviest at the root. It breaks with Java's default PriorityQueue (a min-heap), or when the new stone is put back into a list without restoring the order."
  },
  hints: {
    h1: `<p>Each step needs the two largest values of a collection, and the collection changes by at most one insertion per step. Which structure gives you the largest value quickly and stays correct after an insertion?</p>`,
    h2: `<p>Keep every remaining stone in a max-heap. One step is two polls (the heaviest y, then the next heaviest x) and at most one offer. Be careful: Java's <code>PriorityQueue</code> keeps the <i>smallest</i> element at the root unless you give it a comparator.</p>`,
    idea: `<p>Create <code>new PriorityQueue&lt;Integer&gt;(Comparator.reverseOrder())</code> and offer every stone. While the size is above 1, poll y, poll x, and offer <code>y − x</code> if it is not 0. At the end return 0 if the heap is empty, otherwise <code>peek()</code>.</p>`
  },
  steps: [
    { label: "Choose a max-heap", html: `<p><code>PriorityQueue</code> is a binary min-heap. <code>new PriorityQueue&lt;&gt;(Comparator.reverseOrder())</code> reverses the order, so <code>poll()</code> returns the heaviest stone. Prefer it to <code>(a, b) -&gt; b - a</code>: subtraction is safe for weights up to 1000, but it overflows for large values of opposite sign, and <code>reverseOrder()</code> says what you mean.</p>` },
    { label: "Load the stones", html: `<p>Offer every stone. Each <code>offer</code> appends at the end of the internal array and sifts the stone up, O(log n).</p>` },
    { label: "Smash the two heaviest", html: `<p>While at least two stones remain, <code>int y = heap.poll()</code> and <code>int x = heap.poll()</code>, so x ≤ y. If they differ, offer <code>y − x</code>; if they are equal, offer nothing, because both stones are destroyed.</p>` },
    { label: "Return the survivor", html: `<p>The loop ends with zero stones or one. <code>peek()</code> returns <code>null</code> on an empty heap, and unboxing <code>null</code> to <code>int</code> throws, so test <code>isEmpty()</code> first and return 0 in that case.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Before each step, the heap contains exactly the stones on the table (as a multiset of weights), and every element is at least as heavy as its children, so the root is a heaviest stone.</p>
<p><b>Initialisation.</b> Every stone is offered once before the loop, and <code>offer</code> keeps the heap property.</p>
<p><b>Maintenance.</b> The first <code>poll</code> returns a heaviest stone y. The second returns a heaviest stone among the rest, x, so x ≤ y. These are the two stones the rules pick; if several stones tie, any choice gives the same multiset afterwards. Removing both and offering y − x when it is positive changes the multiset exactly as the rules say, and <code>poll</code> and <code>offer</code> restore the heap property.</p>
<p><b>Termination.</b> Each step removes two stones and adds at most one, so the count drops by at least 1 and the loop runs at most n − 1 times. It stops with 0 or 1 stones, and the return line gives 0 or that stone's weight.</p>`,
  complexity: `<p><b>Time.</b> Building the heap is n offers of O(log n) each. There are at most n − 1 steps, and each does two <code>poll</code> calls (move the last element to the root and sift it down, O(log n)) and at most one <code>offer</code> (O(log n)). In total O(n log n); for n = 30 that is a few hundred comparisons. <code>peek</code> and <code>size</code> are O(1).</p>
<p><b>Space.</b> O(n): <code>PriorityQueue</code> keeps its elements in an <code>Object[]</code> that grows as needed. The elements are boxed <code>Integer</code> objects; values from −128 to 127 come from Java's cache, larger weights are separate objects.</p>
<p><b>Building in O(n).</b> Lesson 12.1 shows that a heap can be built from an array in O(n) by sifting down from the middle. <code>PriorityQueue</code> does this only in its constructor that copies a collection, and that constructor uses natural (min-first) order for an ordinary list, so for a max-heap the simple way is n offers.</p>`,
  traceNote: `<p>The heap array column prints the <code>PriorityQueue</code> in iteration order, which is its internal array, not sorted order. Check two things in each row: index 0 holds the heaviest stone, and the element at index i is at least as heavy as those at 2i + 1 and 2i + 2. That is the array layout from lesson 12.1.</p>`,
  wrong: [
    {
      id: "w1", label: "The default PriorityQueue, a min-heap", defect: "collection-trap",
      find: "PriorityQueue<Integer> heap = new PriorityQueue<>(Comparator.reverseOrder());",
      replace: "PriorityQueue<Integer> heap = new PriorityQueue<>();      // smallest first",
      why: `<p>Without a comparator, <code>PriorityQueue</code> orders by natural order and <code>poll()</code> returns the <i>smallest</i> element. The loop then smashes the two lightest stones. For [1, 1, 2] it destroys the two 1s and returns 2, but the rules smash 2 and 1 first, then 1 and 1, leaving nothing.</p>`,
      test: { a: [[1, 1, 2]], e: 0 },
      stress: true
    },
    {
      id: "w2", label: "Sorting once and appending the remainder", defect: "invariant",
      code: "import java.util.*;\n\nclass Solution {\n    public int lastStoneWeight(int[] stones) {\n        List<Integer> left = new ArrayList<>();\n        for (int stone : stones) left.add(stone);\n        Collections.sort(left);                          // sorted once, before the loop\n        while (left.size() > 1) {\n            int y = left.remove(left.size() - 1);\n            int x = left.remove(left.size() - 1);\n            if (y != x) left.add(y - x);                 // appended at the end: no longer sorted\n        }\n        return left.isEmpty() ? 0 : left.get(0);\n    }\n}\n",
      why: `<p>The loop assumes the last two elements are the two heaviest, which is true only while the list stays sorted. The remainder y − x is appended at the end even when it is lighter than other stones, so the next step takes the wrong pair, and the difference can even become negative. For [2, 3, 4] the first step leaves [2, 1]; the next step takes y = 1 and x = 2 and returns −1 instead of 1. Restoring the order after every insertion is exactly the job a heap does in O(log n).</p>`,
      test: { a: [[2, 3, 4]], e: 1 }
    },
    {
      id: "w3", label: "Returning peek() when no stone is left", defect: "edge-case",
      find: "return heap.isEmpty() ? 0 : heap.peek();",
      replace: "return heap.peek();                       // null when every stone was destroyed",
      why: `<p>When the last two stones are equal, the heap ends empty and <code>peek()</code> returns <code>null</code>. The method returns <code>int</code>, so Java unboxes the <code>null</code> and throws a <code>NullPointerException</code>. The contract says to return 0 in this case; [3, 3] is the smallest input that shows it.</p>`,
      test: { a: [[3, 3]], e: 0 }
    }
  ],
  variations: [
    `<p><b>Take Gifts From the Richest Pile (LeetCode 2558):</b> the same loop with one poll and one offer per step: take the largest pile, leave its integer square root, and repeat k times. The final total can exceed an <code>int</code>, so sum into a <code>long</code>.</p>`,
    `<p><b>Remove Stones to Minimize the Total (LeetCode 1962):</b> halve the largest pile k times, with n and k up to 10⁵. Re-sorting every step would be about 10¹⁰ operations, so here the max-heap is required, not just tidy.</p>`,
    `<p><b>Last Stone Weight II (LeetCode 1049):</b> you may smash <i>any</i> two stones and want the smallest possible final weight. Greedy on the heaviest pair no longer works; the problem becomes splitting the stones into two groups with sums as close as possible, a subset-sum DP from M22.</p>`,
    `<p><b>Write the heap yourself:</b> lesson 12.1 builds a max-heap on an <code>int[]</code> with <code>siftUp</code> and <code>siftDown</code>. Plugging it into this loop is a good test of your implementation; in an interview, use <code>PriorityQueue</code> unless asked.</p>`
  ],
  explain: `<p>"Each step needs the two heaviest stones, and after the step at most one new stone comes back. Sorting before every step would work for thirty stones, but the structure that fits is a max-heap: the heaviest is at the root and an insertion costs log n. Java's PriorityQueue is a min-heap by default, so I build it with Comparator.reverseOrder() and offer every stone. Then, while at least two stones remain, I poll y, the heaviest, and x, the next one. If they differ I offer y minus x; if they're equal, both are gone. The invariant is that the heap holds exactly the stones on the table with the heaviest at the root. Every step removes at least one stone, so there are at most n minus one steps of log n each: O(n log n) time and O(n) space. At the end the heap is empty or has one stone, and I check isEmpty before peek, because peek returns null and unboxing it would throw. I'd test one stone, two equal stones, and 1, 1, 2, which catches a min-heap by mistake."</p>`,
  followups: [
    { q: "Can you do it without a heap, using the fact that weights are at most 1000?", a: "Yes, with a count array over weights 1 to 1000 and a pointer that starts at the top weight and only moves down. Take the two heaviest by walking the pointer; the new stone y − x is lighter than y, so it never lands above the pointer. The pointer moves at most 1000 times in total, so the whole run is O(n + W) for W = 1000." },
    { q: "Why Comparator.reverseOrder() rather than (a, b) -> b - a?", a: "The subtraction comparator returns the wrong sign when b − a overflows, for example b = 2·10⁹ and a = −2·10⁹. Weights here are at most 1000, so it would work, but reverseOrder() or (a, b) -> Integer.compare(b, a) is correct for every int and says what it means." }
  ],
  insight: {
    trigger: "Repeatedly take the largest item (or the two largest), combine them, and put the result back.",
    technique: "A max-heap: PriorityQueue with Comparator.reverseOrder(); poll, poll, offer.",
    invariant: "The heap holds exactly the remaining items, with the largest at the root.",
    trap: "Java's PriorityQueue is a min-heap by default, and peek() returns null on an empty heap, which throws when unboxed to int."
  },
  related: ["P0215", "P0703", "P0502", "P1642"]
};
