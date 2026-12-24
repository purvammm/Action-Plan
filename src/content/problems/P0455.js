export default {
  id: "P0455",
  source: "LeetCode 455",
  site: "leetcode",
  num: 455,
  title: "Assign Cookies",
  url: "https://leetcode.com/problems/assign-cookies/",
  difficulty: "Easy",
  tier: 2,
  minutes: 15,
  patterns: ["greedy", "sorting", "two-pointers"],
  module: "m21",

  contract: `<p>You get two integer arrays: <code>g[i]</code> is the greed factor of child i, and <code>s[j]</code> is the size of cookie j. A child is content when they receive one cookie whose size is at least their greed factor. Each child gets at most one cookie and each cookie goes to at most one child. Return the largest number of children that can be made content.</p>`,
  clarify: [
    { q: "Can a child get two cookies, or can a cookie be split?", a: "No. Each child gets at most one whole cookie, and each cookie goes to at most one child." },
    { q: "Is a cookie exactly as large as the greed factor enough?", a: "Yes. Content means size ≥ greed, so an exact fit counts." },
    { q: "Can there be no cookies at all?", a: "Yes. s may be empty, and then the answer is 0. There is always at least one child." },
    { q: "Are the arrays sorted, and can values repeat?", a: "Neither array is sorted, and both may contain duplicates. Sorting is part of the solution; note that Arrays.sort changes the caller's arrays, so clone them first if the caller still needs the original order." },
    { q: "Can the values overflow?", a: "They go up to 2³¹ − 1, but they are only compared, never added, so int is safe." }
  ],
  constraints: `<p>1 ≤ <code>g.length</code> ≤ 3·10⁴ · 0 ≤ <code>s.length</code> ≤ 3·10⁴ · 1 ≤ <code>g[i]</code>, <code>s[j]</code> ≤ 2³¹ − 1</p>`,
  target: `<p>Trying every assignment is exponential. Scanning all cookies for each child is about 3·10⁴ × 3·10⁴ = 9·10⁸ steps, too slow to be comfortable. Sorting both arrays costs O(n log n + m log m), roughly 10⁶ comparisons, and one pass afterwards is O(n + m).</p>`,
  handExample: {
    input: "g = [5, 10, 2], s = [1, 3, 6]",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>Sorted, the greed factors are [2, 5, 10] and the sizes [1, 3, 6]. Cookie 1 is too small even for the least greedy child, so it is useless. Cookie 3 makes the child with greed 2 content, and cookie 6 the child with greed 5. Nothing is left for the child with greed 10.</p>`
  },
  six: {
    contract: "Each child takes at most one cookie and is content if size ≥ greed; maximise the number of content children.",
    constraints: "Up to 3·10⁴ of each, values up to 2³¹ − 1 (only compared): sort both, O(n log n + m log m).",
    example: "g = [5, 10, 2], s = [1, 3, 6] → 2 (3 to greed 2, 6 to greed 5).",
    brute: "Try every way to hand out the cookies: exponential. Or, for each child, scan for the smallest unused cookie that fits: O(n · m).",
    bottleneck: "Scanning for the best cookie again and again. After sorting, the smallest cookie that fits the least greedy child is found by moving one pointer forward.",
    invariant: "With both arrays sorted, the first child least greedy children are content, and every skipped cookie fits none of the children still waiting. It breaks if a large cookie is spent on a child that a smaller cookie would satisfy."
  },
  hints: {
    h1: `<p>Think about the least greedy child. Which cookie should they get, if any, so that the remaining cookies are as useful as possible for everyone else?</p>`,
    h2: `<p>The least greedy child should get the <i>smallest</i> cookie that fits them: any bigger cookie is at least as useful to a greedier child. A cookie that does not fit the least greedy child fits nobody. Sorting both arrays turns this into one forward pass.</p>`,
    idea: `<p>Sort <code>g</code> and <code>s</code>. Keep a pointer <code>child</code> at the least greedy child still waiting. Scan the cookies from smallest to largest; when <code>s[cookie] &gt;= g[child]</code>, that child is content and <code>child++</code>; otherwise the cookie is useless and you move on. Return <code>child</code>.</p>`
  },
  steps: [
    { label: "Sort both arrays", html: `<p><code>Arrays.sort(g)</code> and <code>Arrays.sort(s)</code>. After sorting, "the least greedy child still waiting" and "the smallest cookie not yet used" are both the next index.</p>` },
    { label: "Offer each cookie to the least greedy waiting child", html: `<p>Scan the cookies in increasing size while children are waiting. If the cookie fits <code>g[child]</code>, that child is content: <code>child++</code>. If not, it fits no waiting child, because all of them are at least as greedy, so it is skipped for good.</p>` },
    { label: "Stop when either side runs out", html: `<p>The loop ends when every cookie has been offered or every child is content. The number of content children is <code>child</code>.</p>` }
  ],
  correctness: `<p><b>Exchange argument.</b> Sort both arrays. Let c be the smallest cookie that fits child 0, the least greedy child. Take any optimal assignment O and change it, without losing a content child, until child 0 gets c:</p>
<ul>
<li>If child 0 gets some other cookie c′ in O, then c′ ≥ c, since c is the smallest that fits. If c is unused, give child 0 c instead of c′. If c belongs to child j, swap them: child 0 gets c, and child j gets c′, which still fits because c′ ≥ c ≥ <code>g[j]</code>.</li>
<li>If child 0 gets nothing in O and c belongs to child j, give c to child 0 instead: one content child leaves and one joins. If c is unused, giving it to child 0 would beat the optimum, which is impossible, so this case cannot happen.</li>
</ul>
<p>So some optimal assignment agrees with the greedy's first choice. <b>The rest is the same problem.</b> After child 0 takes c, what remains is children 1..n−1 and the cookies other than c. The cookies smaller than c fit nobody, since they do not even fit the least greedy child, and the scan skips exactly those. By induction on the number of children, every choice of the scan can be extended to an optimal assignment, so its count is the optimum.</p>
<p><b>Why the scan finds c.</b> Within the loop, the cookies passed over without a match were each smaller than the greed of the least greedy waiting child, so each fits none of the waiting children. The first cookie that fits is therefore the smallest one that does.</p>`,
  complexity: `<p><b>Time.</b> <code>Arrays.sort</code> on an <code>int[]</code> is a dual-pivot quicksort, O(n log n) and O(m log m) on average. The scan moves the cookie index forward on every step and the child index at most n times, so it is O(n + m). Total O(n log n + m log m).</p>
<p><b>Space.</b> O(1) besides the sort's own stack of O(log n) frames, because both arrays are sorted in place. Cloning them first, to keep the caller's order, would cost O(n + m).</p>`,
  traceNote: `<p>Watch the second row: a cookie of size 1 does not fit the waiting child with greed 2, so the count stays the same and the cookie is skipped for good. The child keeps waiting for the next, larger cookie.</p>`,
  wrong: [
    {
      id: "w1", label: "Giving each child the largest cookie", defect: "greedy",
      code: "import java.util.*;\n\nclass Solution {\n    public int findContentChildren(int[] g, int[] s) {\n        Arrays.sort(g);\n        Arrays.sort(s);\n        int count = 0, big = s.length - 1;                // the largest cookie left\n        for (int child = 0; child < g.length && big >= 0; child++) {\n            if (s[big] >= g[child]) {                     // the biggest cookie surely makes the child content\n                count++;\n                big--;\n            }\n        }\n        return count;\n    }\n}\n",
      why: `<p>"The biggest cookie is sure to make this child content" is a choice that feels safe, but it spends a large cookie where a small one would do. For greed factors [1, 2] and sizes [1, 2], the child with greed 1 takes the cookie of size 2, and the child with greed 2 is left with size 1: one content child instead of two. The exchange argument shows why the smallest cookie that fits is the right gift: any bigger cookie is at least as useful to a greedier child.</p>`,
      test: { a: [[1, 2], [1, 2]], e: 2 }, stress: true
    },
    {
      id: "w2", label: "Pairing the sorted arrays index by index", defect: "invariant",
      code: "import java.util.*;\n\nclass Solution {\n    public int findContentChildren(int[] g, int[] s) {\n        Arrays.sort(g);\n        Arrays.sort(s);\n        int count = 0;\n        for (int i = 0; i < Math.min(g.length, s.length); i++)\n            if (s[i] >= g[i]) count++;                    // the i-th smallest cookie for the i-th least greedy child\n        return count;\n    }\n}\n",
      why: `<p>Moving both indices together gives up on a child as soon as one cookie is too small. For greed [2] and sizes [1, 3], cookie 1 does not fit, the child is dropped, and cookie 3 is never offered. The scan's rule is one-sided: a cookie that does not fit is useless, but the child is still waiting for a bigger one.</p>`,
      test: { a: [[2], [1, 3]], e: 1 }
    },
    {
      id: "w3", label: "Sorting the children but not the cookies", defect: "contract",
      find: "        Arrays.sort(s);                                   // smallest cookie first\n",
      replace: "",
      why: `<p>Small examples often list the cookies in increasing order, so it is easy to assume they arrive sorted. They need not. With sizes [3, 1] in that order, cookie 3 goes to the child with greed 1, and cookie 1 is too small for the child with greed 3: one content child instead of two. The scan is only correct when the first cookie that fits is also the smallest that fits.</p>`,
      test: { a: [[1, 3], [3, 1]], e: 2 }
    }
  ],
  variations: [
    `<p><b>Maximum Matching of Players With Trainers (LeetCode 2410):</b> the same problem with other names. Sort both and use the same two-pointer scan.</p>`,
    `<p><b>Advantage Shuffle (LeetCode 870):</b> to beat as many opponents as possible, give each opponent the smallest card that beats it, and spend the cards that beat nobody on the strongest opponents. It is the same "smallest that fits" exchange.</p>`,
    `<p><b>Boats to Save People (LeetCode 881):</b> one sorted array and pairs from both ends: the heaviest person shares a boat with the lightest if they fit together, otherwise goes alone.</p>`,
    `<p><b>A child may eat several cookies whose sizes add up to the greed factor:</b> the problem becomes a packing problem, and no simple greedy order is correct any more. Small inputs need a search or a DP over subsets.</p>`
  ],
  explain: `<p>"Each child takes at most one cookie, and a cookie works if it's at least the child's greed. I'd sort both arrays. The key choice is for the least greedy child: they should get the smallest cookie that fits, because any bigger cookie is at least as useful to someone greedier. If a cookie doesn't fit the least greedy child, it fits nobody, so I can throw it away. That gives a two-pointer scan: walk the cookies from smallest to largest, and whenever the current cookie fits the waiting child, that child is content and I move to the next child. The proof is an exchange argument: in any optimal assignment I can swap cookies until the least greedy child has the smallest cookie that fits, without losing anyone, and then the rest is the same problem. It's O(n log n plus m log m) for the sorts and linear for the scan, with O(1) extra space. I'd test no cookies, a cookie that fits nobody, duplicates and unsorted input."</p>`,
  followups: [
    { q: "Why not give the biggest cookie to the greediest child instead?", a: "That also works if you go from the greediest child down and skip children the biggest remaining cookie cannot satisfy: it is the mirror image of the same exchange argument. What fails is mixing the two, such as the largest cookie for the least greedy child." },
    { q: "What if the cookies arrive one at a time and each must be given away or thrown away immediately?", a: "Keep the waiting children in a TreeMap from greed to count and give each cookie to the greediest child it satisfies, found with floorKey(size). Each step is O(log n)." }
  ],
  insight: {
    trigger: "Match items to people, each person needs an item of at least some size, maximise the number matched.",
    technique: "Sort both sides; offer items from smallest to largest to the least demanding person still waiting.",
    invariant: "The least demanding person waiting gets the smallest item that fits them; an item too small for them is too small for everyone waiting, so skipping it loses nothing.",
    trap: "Spending a big item on an easy person, giving up on a person after one item is too small, and assuming the input is sorted."
  },
  related: ["P0881", "P0870", "P0435", "P1029"]
};
