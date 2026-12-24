export default {
  id: "CSES1084",
  source: "CSES 1084",
  site: "cses",
  num: 1084,
  title: "Apartments",
  url: "https://cses.fi/problemset/task/1084",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["two-pointers", "greedy", "sorting"],
  module: "m28",

  contract: `<p><b>Input:</b> the first line holds n, m and k; the second line holds the n sizes the applicants want; the third holds the sizes of the m free apartments. An applicant accepts an apartment whose size differs from the wanted size by at most k (a difference of exactly k is fine). Each apartment goes to at most one applicant, and each applicant gets at most one apartment. <b>Output:</b> one integer, the largest possible number of applicants who get an apartment. The program is a <code>public class Main</code> that reads standard input and writes standard output.</p>`,
  clarify: [
    { q: "Is the tolerance inclusive?", a: "Yes. An applicant who wants size a accepts every apartment of size a − k to a + k, both ends included." },
    { q: "Must every applicant get an apartment?", a: "No. The task is to maximise the number who do; some applicants or apartments may be left over." },
    { q: "Can sizes repeat?", a: "Yes, on both sides. Two applicants may want the same size and two apartments may have the same size; each apartment still goes to one applicant only." },
    { q: "Can a + k overflow an int?", a: "No. a + k is at most 2·10⁹, below 2³¹ − 1 ≈ 2.147·10⁹, and a − k may be negative, which is harmless." }
  ],
  constraints: `<p>1 ≤ n, m ≤ 2·10⁵ · 0 ≤ k ≤ 10⁹ · 1 ≤ every size ≤ 10⁹ · time limit 1 s on CSES</p>`,
  target: `<p>A general maximum matching is far too heavy, and even checking every applicant against every apartment is n·m = 4·10¹⁰ comparisons. Each applicant's acceptable sizes form an interval, so after sorting both lists one left-to-right pass decides everything: O(n log n + m log m) for the sorts, about 7·10⁶ steps, and O(n + m) for the pass. <code>Arrays.sort</code> on an <code>int[]</code> is O(n log n) even on bad inputs: JDK 21's dual-pivot quicksort switches to heap sort when its recursion gets too deep.</p>`,
  handExample: {
    input: "4 3 2\n10 3 7 12\n5 11 13",
    answer: "3",
    accept: ["3", "three"],
    explain: `<p>Sorted, the applicants want 3, 7, 10, 12 and the apartments are 5, 11, 13. The applicant wanting 3 accepts 1 to 5 and takes 5. The one wanting 7 accepts 5 to 9, and no free apartment is left in that range. 10 takes 11 and 12 takes 13. Three applicants are housed.</p>`
  },
  six: {
    contract: "Match applicants to apartments whose size is within k of the wanted size (inclusive), at most one each way; print the largest number of matched applicants.",
    constraints: "n, m ≤ 2·10⁵ and sizes ≤ 10⁹: sort both lists and make one linear pass; int is enough for a + k.",
    example: "k = 2, applicants 10 3 7 12, apartments 5 11 13 → 3 (3→5, 10→11, 12→13; 7 has nothing in range).",
    brute: "For each applicant, scan every apartment for a free one that fits: O(n·m) = 4·10¹⁰.",
    bottleneck: "Rescanning apartments that can never fit again. With both lists sorted, an apartment too small for the current applicant is too small for every later one, so a pointer only moves forward.",
    invariant: "Applicants before i and apartments before j are settled exactly as some maximum matching settles them. It breaks if the pointers move the wrong way, or if an applicant grabs the closest apartment instead of the smallest that fits."
  },
  hints: {
    h1: `<p>Each applicant accepts an interval of sizes. If you sort both lists, what can you say about an apartment that is too small for the applicant who wants the least?</p>`,
    h2: `<p>Sort both lists and walk them with two pointers. Look at the smallest remaining applicant and the smallest remaining apartment: there are three cases, and in each one, one of the two can be settled for good.</p>`,
    idea: `<p>If <code>size[j] &lt; want[i] − k</code>, apartment j fits nobody left: <code>j++</code>. If <code>size[j] &gt; want[i] + k</code>, applicant i fits no apartment left: <code>i++</code>. Otherwise match them and advance both. Count the matches.</p>`
  },
  steps: [
    { label: "Read and sort both lists", html: `<p>Read the three lines with a <code>BufferedReader</code> and a <code>StringTokenizer</code>, store the sizes in two <code>int[]</code> arrays and sort both with <code>Arrays.sort</code>.</p>` },
    { label: "Discard an apartment that is too small", html: `<p>If <code>size[j] &lt; want[i] − k</code>, the apartment is too small for applicant i, and every later applicant wants at least as much, so nobody can use it: <code>j++</code>.</p>` },
    { label: "Discard an applicant who is too small for everything left", html: `<p>If <code>size[j] &gt; want[i] + k</code>, apartment j and every later apartment are too big for applicant i, so i can never be housed: <code>i++</code>.</p>` },
    { label: "Match the smallest fitting pair", html: `<p>Otherwise the apartment is within k of the wanted size. Give it to applicant i, count one match and advance both pointers. Stop when either list runs out and print the count.</p>` }
  ],
  correctness: `<p><b>The two discards.</b> Both lists are sorted. If <code>size[j] &lt; want[i] − k</code>, then for every applicant i' ≥ i, <code>size[j] &lt; want[i] − k ≤ want[i'] − k</code>, so apartment j fits nobody who is left and dropping it loses nothing. If <code>size[j] &gt; want[i] + k</code>, then every apartment j' ≥ j has <code>size[j'] ≥ size[j] &gt; want[i] + k</code>, so applicant i fits nothing that is left.</p>
<p><b>The match (an exchange argument).</b> Suppose apartment j fits applicant i, and take any maximum matching M of the applicants from i on and the apartments from j on. If neither i nor j is matched in M, adding (i, j) would make M bigger, which is impossible. If only one of them is matched, say i to j' (or i' to j), replace that pair with (i, j): the size stays the same. If i is matched to j' and i' is matched to j, swap them to (i, j) and (i', j'). The new pair (i', j') still fits: <code>size[j'] ≥ size[j] ≥ want[i'] − k</code> because j fitted i', and <code>size[j'] ≤ want[i] + k ≤ want[i'] + k</code> because j' fitted i. So some maximum matching contains (i, j), and matching them is safe.</p>
<p><b>Conclusion.</b> Every step settles one applicant or one apartment in a way some maximum matching agrees with, so by induction on the number of steps the final count equals the maximum.</p>`,
  complexity: `<p><b>Time.</b> Reading is O(n + m). The two sorts cost O(n log n + m log m), about 7·10⁶ comparisons for 2·10⁵ values each; on <code>int[]</code> Java uses dual-pivot quicksort with a heap-sort fallback, so that bound holds on any input. The loop advances i or j (or both) on every step, so it runs at most n + m times: O(n + m).</p>
<p><b>Space.</b> O(n + m) for the two arrays, 1.6 MB of <code>int</code>s at the limits; the sorts work in place.</p>`,
  wrong: [
    {
      id: "w1", label: "Moving the wrong pointer", defect: "greedy",
      find: "            if (size[j] < want[i] - k) j++;           // too small for this applicant and every later one\n            else if (size[j] > want[i] + k) i++;      // too big for this applicant: nothing later fits either",
      replace: "            if (size[j] < want[i] - k) i++;           // pointers swapped\n            else if (size[j] > want[i] + k) j++;",
      why: `<p>When the apartment is too small, it is the <i>apartment</i> that can never be used; this version gives up on the applicant instead. With k = 0, one applicant wanting 5 and apartments 1 and 5, the apartment of size 1 is too small, so the applicant is dropped and the answer is 0 instead of 1. Each branch must discard the side that the sorted order proves useless.</p>`,
      testIndex: 5
    },
    {
      id: "w2", label: "Giving each applicant the closest apartment", defect: "greedy",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken()), k = Integer.parseInt(st.nextToken());\n        int[] want = new int[n];\n        st = new StringTokenizer(in.readLine());\n        for (int i = 0; i < n; i++) want[i] = Integer.parseInt(st.nextToken());\n        TreeMap<Integer, Integer> free = new TreeMap<>();               // size -> number of free apartments\n        st = new StringTokenizer(in.readLine());\n        for (int j = 0; j < m; j++) free.merge(Integer.parseInt(st.nextToken()), 1, Integer::sum);\n        Arrays.sort(want);\n        int matched = 0;\n        for (int w : want) {\n            Integer below = free.floorKey(w), above = free.ceilingKey(w);\n            Integer best = null;                                        // the closest free apartment in range\n            if (below != null && w - below <= k) best = below;\n            if (above != null && above - w <= k && (best == null || above - w < w - best)) best = above;\n            if (best == null) continue;\n            matched++;\n            if (free.merge(best, -1, Integer::sum) == 0) free.remove(best);\n        }\n        System.out.println(matched);\n    }\n}\n",
      why: `<p>"Best fit" sounds fair, but it is not the safe choice. With k = 2, applicants wanting 3 and 4 and apartments 1 and 4, the first applicant takes 4 (distance 1) instead of 1 (distance 2), and the second applicant is left with nothing in range: 1 instead of 2. The exchange argument only works for the <i>smallest</i> apartment that fits: any larger apartment may be the only one that fits someone later.</p>`,
      testIndex: 4
    },
    {
      id: "w3", label: "Rescanning every apartment for each applicant", defect: "too-slow",
      code: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        StringTokenizer st = new StringTokenizer(in.readLine());\n        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken()), k = Integer.parseInt(st.nextToken());\n        int[] want = new int[n], size = new int[m];\n        st = new StringTokenizer(in.readLine());\n        for (int i = 0; i < n; i++) want[i] = Integer.parseInt(st.nextToken());\n        st = new StringTokenizer(in.readLine());\n        for (int j = 0; j < m; j++) size[j] = Integer.parseInt(st.nextToken());\n        Arrays.sort(want);\n        Arrays.sort(size);\n        boolean[] taken = new boolean[m];\n        int matched = 0;\n        for (int i = 0; i < n; i++) {\n            for (int j = 0; j < m; j++) {                       // starts again from the smallest apartment\n                if (!taken[j] && Math.abs(want[i] - size[j]) <= k) { taken[j] = true; matched++; break; }\n            }\n        }\n        System.out.println(matched);\n    }\n}\n",
      why: `<p>The answers are right: each applicant, in increasing order, takes the smallest free apartment that fits, which is the same greedy choice. But the inner loop starts from the first apartment every time. When nobody fits, as in the second performance test, every applicant scans all m apartments: 4·10¹⁰ checks. The two-pointer version never looks at an apartment again once it is passed.</p>`,
      testIndex: 15
    }
  ],
  variations: [
    `<p><b>Assign Cookies (LeetCode 455).</b> The one-sided version: a cookie fits a child when it is at least as big as the child's need. Sort both and use the same two pointers.</p>`,
    `<p><b>Ferris Wheel (CSES 1090) and Boats to Save People (LeetCode 881).</b> Pair up people of one sorted list under a weight limit: two pointers from both ends, with the same kind of exchange argument for pairing the heaviest with the lightest.</p>`,
    `<p><b>Rail Saathi berth requests.</b> Passengers ask for a coach position within k coaches of a preferred one, and each berth goes to one passenger. The model is the same, and so is the greedy rule: serve passengers in order of their preference and give each the lowest free position that fits.</p>`,
    `<p><b>Different tolerances per applicant.</b> If applicant i accepts [a<sub>i</sub> − k<sub>i</sub>, a<sub>i</sub> + k<sub>i</sub>], the intervals are no longer in the same order as their centres. Sort applicants by the right end of their interval, and give each the smallest free apartment at or above the left end, using a <code>TreeMap</code> of free sizes: O((n + m) log m).</p>`
  ],
  explain: `<p>"Each applicant accepts an interval of sizes, from a minus k to a plus k, and I want the most matches. With two hundred thousand on each side I can't compare all pairs, so I sort both lists and walk them with two pointers. Look at the smallest applicant and the smallest apartment. If the apartment is below a minus k, it's too small for everyone left, so I skip the apartment. If it's above a plus k, every remaining apartment is too big for this applicant, so I skip the applicant. Otherwise I match them and move both. The proof is an exchange argument: if the optimum gives this apartment to someone else, swapping keeps both pairs valid because the lists are sorted. One subtle point: the applicant must take the smallest apartment that fits, not the closest one, because a larger apartment might be the only option for a later applicant. Sorting is O(n log n), the pass is linear, and a plus k fits in an int. I'd test k equal to zero, duplicates, and a case where nobody fits."</p>`,
  followups: [
    { q: "Why is matching the smallest applicant with the smallest fitting apartment safe?", a: "Take any optimal matching. If it gives that apartment to a later applicant and gives our applicant a later apartment, swap the two. Because both lists are sorted, the later applicant still fits the later apartment, so the swap keeps the number of matches. Repeating this turns any optimal matching into ours." },
    { q: "What if applicants arrive one at a time and must be answered immediately?", a: "Keep the free apartments in a TreeMap from size to count and give each arriving applicant ceilingKey(a − k) if it is at most a + k. That is the right online rule, but without the sorted arrival order it can no longer guarantee the overall maximum." }
  ],
  insight: {
    trigger: "Pair items from two lists when each item accepts an interval of values, maximising the number of pairs.",
    technique: "Sort both lists; two pointers that discard whichever side can no longer be used, or match the smallest fitting pair.",
    invariant: "Everything before the pointers is settled exactly as some maximum matching settles it.",
    trap: "Moving the wrong pointer, picking the closest apartment instead of the smallest that fits, and rescanning from the start."
  },
  related: ["P0455", "P0881", "P1679"]
};
