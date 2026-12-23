export default {
  id: "P0274",
  source: "LeetCode 274",
  site: "leetcode",
  num: 274,
  title: "H-Index",
  url: "https://leetcode.com/problems/h-index/",
  difficulty: "Medium",
  tier: 3,
  minutes: 25,
  patterns: ["linear-sort", "sorting"],
  module: "m07",

  contract: `<p>You get an array <code>citations</code> where <code>citations[i]</code> is how many times paper i has been cited. Return the researcher's h-index: the largest number h such that at least h of the papers have h or more citations each. The array is not sorted, and h = 0 is a valid answer.</p>`,
  clarify: [
    { q: "Can the h-index be larger than the number of papers?", a: "No. h papers are needed to reach h, so 0 ≤ h ≤ n. That bound is what makes counting work." },
    { q: "Is the array sorted?", a: "No. (LeetCode 275, H-Index II, gives it sorted, and then binary search finds h in O(log n).)" },
    { q: "Can citation counts be zero?", a: "Yes. If every count is zero, the answer is 0." },
    { q: "Do papers with far more than h citations count specially?", a: "No. A paper with 900 citations counts once towards every h it reaches, just like a paper with exactly n citations." }
  ],
  constraints: `<p>1 ≤ n = <code>citations.length</code> ≤ 5000 · 0 ≤ <code>citations[i]</code> ≤ 1000.</p>`,
  target: `<p>n ≤ 5000, so even trying every h with a full count (O(n²) = 2.5·10⁷ steps) would pass, and sorting is O(n log n). The interesting target is O(n): the answer lies in [0, n], so citation counts above n can be capped at n and counted in an array of n + 1 buckets. A bounded range of keys is the signal for counting sort.</p>`,
  handExample: {
    input: "citations = [4, 0, 2, 2, 7]",
    answer: "2",
    accept: ["2", "two"],
    explain: `<p>Four papers have at least 2 citations (4, 2, 2, 7), so h = 2 works. For h = 3 only two papers (4 and 7) have 3 or more, which is fewer than 3. So the h-index is 2.</p>`
  },
  six: {
    contract: "Return the largest h such that at least h papers have at least h citations each; 0 ≤ h ≤ n.",
    constraints: "n ≤ 5000, citations ≤ 1000. O(n²) and O(n log n) both pass; the bounded answer range allows O(n).",
    example: "[4, 0, 2, 2, 7] → 2 (four papers reach 2, only two reach 3).",
    brute: "For each h from n down to 0, count the papers with at least h citations and stop at the first h whose count is at least h: O(n²).",
    bottleneck: "Each h recounts all papers. The count for h is the count for h + 1 plus the papers with exactly h citations, so bucket counts and a running sum give every count in O(n) total.",
    invariant: "Scanning h downward, atLeast is the number of papers with at least h citations (counts capped at n). It breaks if you index buckets by the uncapped count, keep only the bucket for h, or test > instead of ≥."
  },
  hints: {
    h1: `<p>What is the largest value the h-index could possibly take? Does a paper with 900 citations behave any differently from a paper with exactly n citations?</p>`,
    h2: `<p>Let atLeast(h) be the number of papers with at least h citations. It can only go down as h grows. If you had atLeast(h) for every h from n down to 0, how would you read off the answer, and how does atLeast(h) relate to atLeast(h + 1)?</p>`,
    idea: `<p>Count the papers into an array of n + 1 buckets, using <code>min(citations[i], n)</code> as the index. Walk h from n down to 0, adding bucket h to a running total; the first h where the total is at least h is the h-index.</p>`
  },
  steps: [
    { label: "Bound the answer", html: `<p>At least h papers are needed for an h-index of h, so h is at most n. That means a citation count above n can be treated as n without changing any comparison we will make.</p>` },
    { label: "Count with a cap", html: `<p>Create <code>int[] papers = new int[n + 1]</code> and for each count do <code>papers[Math.min(c, n)]++</code>. This is the counting step of counting sort.</p>` },
    { label: "Scan h downward with a running sum", html: `<p>Start with <code>atLeast = 0</code>. For h = n, n − 1, …, 0 add <code>papers[h]</code>; now <code>atLeast</code> counts the papers with at least h citations.</p>` },
    { label: "Stop at the first h that qualifies", html: `<p>The first h with <code>atLeast &gt;= h</code> is the largest such h, so return it. The loop always returns by h = 0, because <code>atLeast</code> is then n ≥ 0.</p>` }
  ],
  correctness: `<p>Let A(h) be the number of papers with at least h citations. A(h) never increases as h grows, and the h-index is the largest h in [0, n] with A(h) ≥ h. No h above n qualifies, because A(h) ≤ n &lt; h.</p>
<p><b>Capping is safe.</b> For every h ≤ n, a paper with c citations satisfies c ≥ h exactly when min(c, n) ≥ h: if c ≥ n both sides hold, and if c &lt; n then min(c, n) = c. So counting capped values gives the same A(h) for every h the loop tests.</p>
<p><b>Invariant.</b> After the step for h, <code>atLeast</code> = papers[h] + papers[h + 1] + … + papers[n] = A(h). <b>Initialisation:</b> before the loop the sum is empty and equals 0. <b>Maintenance:</b> moving from h + 1 to h adds exactly the papers whose capped count is h, so the sum becomes A(h). <b>Termination:</b> the loop returns the first h, scanning downward, with A(h) ≥ h, which is the largest such h. It always returns by h = 0 because A(0) = n ≥ 0.</p>`,
  complexity: `<p><b>Time.</b> One pass over the n citation counts to fill the buckets, then at most n + 1 loop steps, each one addition and one comparison: O(n). No sorting is needed, which is why this is a linear-time sort idea and not a comparison sort.</p>
<p><b>Space.</b> One <code>int[]</code> of n + 1 counters (about 20 KB for n = 5000), so O(n). Sorting the input in place instead would use O(1) extra space but O(n log n) time.</p>`,
  traceNote: `<p>The <code>papers</code> column is the same in every row: it is the bucket array after counting, with 6 and 5 both capped into bucket 5. Watch <code>atLeast</code> grow as h goes down until it catches up with h.</p>`,
  wrong: [
    {
      id: "w1", label: "Indexing the buckets by the raw count", defect: "constraint",
      find: "papers[Math.min(c, n)]++;",
      replace: "papers[c]++;",
      why: `<p>The bucket array has n + 1 slots, but citation counts go up to 1000 and are often larger than n. A single paper with 5 citations already indexes past the end of an array of length 2. The constraint that matters is that counts can exceed n, and the fix is the cap, which the bound h ≤ n justifies.</p>`,
      test: { a: [[5]], e: 1 }
    },
    {
      id: "w2", label: "Testing > instead of ≥", defect: "off-by-one",
      find: "if (atLeast >= h) return h;",
      replace: "if (atLeast > h) return h;",
      why: `<p>The definition asks for <i>at least</i> h papers with at least h citations, so exactly h papers is enough. With <code>&gt;</code>, one paper with one citation gives h = 0 instead of 1, and any researcher whose count lands exactly on h loses a point.</p>`,
      test: { a: [[1]], e: 1 }, stress: true
    },
    {
      id: "w3", label: "Counting only the papers with exactly h citations", defect: "invariant",
      find: "atLeast += papers[h];",
      replace: "atLeast = papers[h];",
      why: `<p>The invariant needs the number of papers with <i>at least</i> h citations, which is a running sum over the buckets h, h + 1, …, n. Assigning instead of adding keeps only the papers with exactly h. In [1, 2, 3] each bucket holds one paper, so h = 2 is never accepted although the papers with 2 and 3 citations make it valid.</p>`,
      test: { a: [[1, 2, 3]], e: 2 }
    }
  ],
  variations: [
    `<p><b>H-Index II (LeetCode 275):</b> the counts arrive sorted in ascending order. The answer is n − i for the first index i with <code>citations[i] &gt;= n − i</code>; that predicate is monotone, so binary search finds i in O(log n) (M8).</p>`,
    `<p><b>Sort, then scan:</b> sort in descending order and count how many leading positions i satisfy <code>citations[i] &gt; i</code>. O(n log n) time and O(1) extra space; a fine first answer to say aloud.</p>`,
    `<p><b>Counting sort in general:</b> when keys lie in a small range [0, R), count each key and rebuild the array in O(n + R). Prefix sums of the counts give each key's first output position, which makes the sort stable (the basis of radix sort).</p>`
  ],
  explain: `<p>"The h-index can't exceed the number of papers, because you need h papers to reach h. So any citation count above n behaves exactly like n, and I can count papers into n plus one buckets with the count capped at n. Then I walk h from n down to zero keeping a running total of papers with at least h citations: each step adds the bucket for h. The invariant is that the total equals the number of papers with at least h citations, so the first h where the total reaches h is the largest valid one, and I return it. It always returns by h equals zero. That's two linear passes, O(n) time and O(n) space, instead of sorting in O(n log n). I'd test a single paper with zero citations, a single paper with many citations, all counts above n, and a case where the count lands exactly on h."</p>`,
  followups: [
    { q: "Why is it safe to cap the citation counts at n?", a: "The loop only tests h ≤ n. For those h, a paper with more than n citations satisfies 'at least h' exactly when a paper with n citations does, so the capped counts give the same answer." },
    { q: "What changes if the array is already sorted?", a: "Use binary search: in ascending order, find the first index i with citations[i] ≥ n − i; the answer is n − i. O(log n) time, no extra space (LeetCode 275)." }
  ],
  insight: {
    trigger: "The keys or the answer lie in a small bounded range (here 0..n), and only counts per value matter.",
    technique: "Counting sort: buckets by value, capping values that behave alike, then a running suffix sum over the buckets.",
    invariant: "Scanning h downward, the running sum is the number of papers with at least h citations; the first h it reaches is the answer.",
    trap: "Uncapped counts index past the bucket array, and > instead of ≥ loses the case where exactly h papers qualify."
  },
  related: ["P0912", "P0347", "P0034"]
};
