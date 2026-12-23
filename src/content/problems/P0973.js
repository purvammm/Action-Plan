export default {
  id: "P0973",
  source: "LeetCode 973",
  site: "leetcode",
  num: 973,
  title: "K Closest Points to Origin",
  url: "https://leetcode.com/problems/k-closest-points-to-origin/",
  difficulty: "Medium",
  tier: 1,
  minutes: 30,
  patterns: ["sorting", "heap", "quickselect"],
  module: "m07",

  contract: `<p>You get a list of points on a plane, each an <code>[x, y]</code> pair of integers, and an integer <code>k</code>. Return the <code>k</code> points nearest to the origin <code>(0, 0)</code> by ordinary straight-line (Euclidean) distance. The points may be returned in any order. The inputs are chosen so that the set of k nearest points is unique, so there is never a tie at the edge of the answer.</p>`,
  clarify: [
    { q: "Do I need the actual distance, with a square root?", a: "No. √(x² + y²) and x² + y² put points in the same order, so compare squared distances. The largest is 2·10⁸, which fits in an int." },
    { q: "In what order should the points come back?", a: "Any order. Only the set of points is checked." },
    { q: "What if two points are equally far away?", a: "Ties can occur inside the answer, but never at its edge: the k-th and (k + 1)-th distances always differ, so the answer is unique." },
    { q: "Can a point appear twice in the input?", a: "Yes, and then it can appear twice in the answer. Each entry of the list counts as one point." }
  ],
  constraints: `<p>1 ≤ <code>k</code> ≤ <code>points.length</code> ≤ 10⁴ · −10⁴ ≤ <code>x</code>, <code>y</code> ≤ 10⁴ · the answer is unique apart from its order.</p>`,
  target: `<p>n ≤ 10⁴, so sorting all points (O(n log n), about 1.4·10⁵ comparisons) passes easily and is the right first answer. An interviewer will then ask for better: a heap of size k gives O(n log k), and quickselect gives O(n) expected time. Squared distances reach 2·10⁸ &lt; 2³¹ − 1, so int arithmetic is safe.</p>`,
  handExample: {
    input: "points = [[2, 2], [-1, 3], [0, -2], [3, 0]], k = 2",
    answer: "[[0, -2], [2, 2]]",
    accept: ["[[0,-2],[2,2]]", "[[2,2],[0,-2]]", "[0,-2],[2,2]", "[2,2],[0,-2]"],
    explain: `<p>Squared distances: [2, 2] → 8, [−1, 3] → 10, [0, −2] → 4, [3, 0] → 9. The two smallest are 4 and 8, so the answer is [0, −2] and [2, 2], in either order.</p>`
  },
  six: {
    contract: "Return the k points with the smallest Euclidean distance to the origin, in any order; the answer set is unique.",
    constraints: "n ≤ 10⁴ and |x|, |y| ≤ 10⁴: squared distances fit in an int; O(n log n) passes, O(n log k) or O(n) expected is the follow-up.",
    example: "[[2,2],[−1,3],[0,−2],[3,0]], k = 2 → [[0,−2],[2,2]] (squared distances 4 and 8).",
    brute: "Sort all points by squared distance and take the first k: O(n log n) time, O(n) space for the sort.",
    bottleneck: "Sorting ranks all n points, but we only need to know which k are smallest. Keep only k candidates and throw away the worst one whenever a better point arrives.",
    invariant: "After each point, the heap holds the closest k points seen so far, with the farthest of them at the root. It breaks with a min-heap (the root is the wrong end) or a comparator that loses small differences."
  },
  hints: {
    h1: `<p>Two observations: you never need the actual distance, only which of two points is closer; and you need the k closest, not a full ranking of all n points.</p>`,
    h2: `<p>Scan the points and keep the best k seen so far. When a new point arrives and you have k + 1 candidates, which one do you throw away? Which data structure hands you that point in O(log k)?</p>`,
    idea: `<p>A <code>PriorityQueue&lt;int[]&gt;</code> ordered by squared distance, largest first: a max-heap. Offer each point; whenever the heap holds k + 1 points, <code>poll()</code> removes the farthest. At the end the heap holds the k closest points; return them in any order.</p>`
  },
  steps: [
    { label: "Compare squared distances", html: `<p>Use <code>x * x + y * y</code> as the key. It orders points exactly like the true distance, needs no floating point, and fits in an int.</p>` },
    { label: "Start with the simple answer", html: `<p>Sorting works: <code>Arrays.sort(points, Comparator.comparingInt(p -&gt; p[0] * p[0] + p[1] * p[1]))</code>, then return the first k. Say it first, with its O(n log n) cost, then improve it.</p>` },
    { label: "Keep only k candidates", html: `<p>Create a max-heap by squared distance: the comparator <code>(p, q) -&gt; Integer.compare(dist(q), dist(p))</code> puts the farthest point at the root.</p>` },
    { label: "Offer, then trim", html: `<p>For each point, <code>offer</code> it; if the heap now has k + 1 points, <code>poll</code> the root. The point removed is never closer than any point that stays.</p>` },
    { label: "Return the heap's contents", html: `<p><code>kept.toArray(new int[0][])</code> gives the k points. Their order is the heap's internal order, which is fine because any order is accepted.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After the first i points are processed, the heap holds min(i, k) of them, and every point already discarded is at least as far from the origin as every point in the heap.</p>
<p><b>Initialisation.</b> Before any point, the heap is empty and nothing is discarded.</p>
<p><b>Maintenance.</b> Offer point p. If the heap has at most k points, nothing is discarded and the invariant holds. Otherwise the heap has k + 1 points and we remove its farthest point f. Every remaining point is at most as far as f, so f satisfies the condition for discarded points. Any point d discarded earlier was at least as far as every old heap point; the remaining points are old heap points or p, and p is no farther than f, which is no farther than the old maximum, so d is still at least as far as all of them.</p>
<p><b>Termination.</b> After all n points the heap holds k points, and every other point is at least as far as each of them, so the heap is a set of k closest points. The answer is unique, so it is the answer.</p>`,
  complexity: `<p><b>Time.</b> Each of the n points costs one <code>offer</code> and at most one <code>poll</code> on a binary heap of at most k + 1 elements, O(log k) each; every comparison computes two squared distances in O(1). Total O(n log k). With n = 10⁴ and k = 5000 that is about 10⁴ × 13 × 2 heap steps. <code>toArray</code> adds O(k).</p>
<p><b>Space.</b> O(k) for the heap. It stores references to the original <code>int[]</code> points, so no point is copied. Sorting instead costs O(n log n) time and sorts the input in place (or a copy).</p>`,
  traceNote: `<p>The last column lists the kept points with the farthest first, which is the heap's root. Watch the row for [−2, 4]: the heap briefly holds three points and drops [5, −1], the farthest.</p>`,
  wrong: [
    {
      id: "w1", label: "A min-heap instead of a max-heap", defect: "invariant",
      find: "Integer.compare(dist(q), dist(p))",
      replace: "Integer.compare(dist(p), dist(q))",
      why: `<p>With the natural order the root is the <i>closest</i> point, so trimming the heap to k throws away the best candidate each time and keeps the k farthest points. The invariant needs the worst kept point at the root, which for "k smallest" means a max-heap.</p>`,
      test: { a: [[[1, 1], [3, 3]], 1], e: [[1, 1]] }, stress: true
    },
    {
      id: "w2", label: "Subtracting real distances and casting to int", defect: "collection-trap",
      find: "Integer.compare(dist(q), dist(p))",
      replace: "(int) (Math.sqrt(dist(q)) - Math.sqrt(dist(p)))",
      why: `<p>The cast truncates towards zero, so any two distances less than 1 apart compare as equal: √2 − 1 ≈ 0.41 becomes 0. The heap then treats [1, 0] and [1, 1] as tied and may drop the closer one. Use <code>Integer.compare</code> on squared distances (or <code>Double.compare</code>), never a subtraction.</p>`,
      test: { a: [[[1, 0], [1, 1]], 1], e: [[1, 0]] }
    },
    {
      id: "w3", label: "Trimming when the heap reaches k", defect: "off-by-one",
      find: "if (kept.size() > k) kept.poll();",
      replace: "if (kept.size() >= k) kept.poll();",
      why: `<p>The heap may hold k points; it must be trimmed only when it holds k + 1. Polling at size k leaves k − 1 points after every step, and with k = 1 the heap ends empty.</p>`,
      test: { a: [[[0, 0]], 1], e: [[0, 0]] }
    }
  ],
  variations: [
    `<p><b>Quickselect (M7.4):</b> partition the points by squared distance around a random pivot and recurse only into the side that contains the k-th position. O(n) expected time and O(1) extra space, but it reorders the input and has an O(n²) worst case.</p>`,
    `<p><b>A stream of points:</b> the heap version works unchanged on a stream and uses O(k) memory; sorting and quickselect need all points at once.</p>`,
    `<p><b>Kth Largest Element in an Array (LeetCode 215):</b> the same "keep k candidates" idea with a min-heap, because there the worst candidate is the smallest.</p>`,
    `<p><b>Find K Closest Elements (LeetCode 658):</b> the values are already sorted, so binary search for the start of a window of length k instead of using a heap.</p>`
  ],
  explain: `<p>"I only need to compare distances, so I'll use x squared plus y squared, which fits in an int and avoids square roots. The simplest answer is to sort all points by that key and take the first k, which is O(n log n) and fine for ten thousand points. To do better I keep only k candidates in a max-heap ordered by squared distance, so the root is the farthest candidate. For each point I offer it, and if the heap now has k plus one points I poll the root. The invariant is that every discarded point is at least as far as every point I keep, so at the end the heap holds the k closest. That's O(n log k) time and O(k) space. Quickselect would get O(n) expected time if needed. I'd test k equal to n, a point at the origin, duplicate points, and two distances that differ by less than one."</p>`,
  followups: [
    { q: "Why a max-heap when you want the closest points?", a: "The heap holds the candidates, and the one to throw away is the farthest. A max-heap keeps exactly that point at the root, so each trim is one poll in O(log k)." },
    { q: "Can you beat O(n log k)?", a: "Quickselect on squared distances: partition around a random pivot, keep the side containing position k, repeat. Expected O(n), worst case O(n²) unless you use median of medians." }
  ],
  insight: {
    trigger: "Return the k smallest or largest items by some key, in any order, and n is much larger than k.",
    technique: "A heap of size k ordered the opposite way (a max-heap for the k smallest), or quickselect for O(n) expected.",
    invariant: "The heap holds the best k items seen so far, and its root is the worst of them: the next one to drop.",
    trap: "A min-heap keeps the wrong end, and a comparator that subtracts and casts distances to int loses differences below 1."
  },
  related: ["P0215", "P0347", "P0912"]
};
