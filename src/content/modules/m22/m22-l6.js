// Lesson 22.6 · Partition and segmentation DP. Outputs were recorded with Java 21.0.13 from the files
// in practice/examples/m22-l6/.
const LETTERS = "vapianand".split("");
const CAN = [true, false, false, false, true, true, true, false, true, true];
const lx = i => 70 + i * 56;
// charter requests sorted by end: [start, end, fee]
const JOBS = [[1, 3, 50], [2, 5, 20], [4, 6, 70], [6, 7, 30], [5, 8, 60], [0, 9, 140], [7, 9, 40]];
const TAKEN = [0, 2, 3, 6];
const hx = h => 150 + h * 48, jy = k => 28 + k * 26;

export default {
  id: "m22-l6",
  minutes: 60,
  label: "Core",
  prereqs: ["m22-l2", "m08-l2"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Some problems cut a sequence into consecutive pieces: a string into dictionary words, a day on one track into charter trains that do not overlap. The state is the best answer (or whether one exists) for a prefix, and the transition tries every possible last piece: the last word that ends here, or whether the last job is taken. For jobs, sorting by end time makes "the jobs that fit before this one" a prefix too, and a binary search finds where it ends.</p>`,
  analogy: {
    text: `<p>A station announcement was recorded without pauses, and you have the list of station names. To check that the whole recording is a sequence of names, you look at where the last name could start: if the last few letters are a name and the part before them can itself be split into names, the whole recording can. Writing down the answer for every shorter part, from the left, means you never have to recheck a part.</p>`,
    limit: `<p>A listener guesses the pauses from rhythm and meaning; the DP has no such clues, so it tries every place where a name could end, which is affordable only because each shorter part's answer is stored.</p>`
  },
  how: `<p><b>Segmentation over prefixes.</b> State: <code>can[i]</code> = whether the first i characters of s can be cut into dictionary words. The last word of such a cut is <code>s[j..i)</code> for some j &lt; i, and what precedes it must itself be a valid cut of the first j characters. So <code>can[i]</code> is true if some j has <code>can[j]</code> true and <code>s[j..i)</code> in the dictionary. Base case: <code>can[0] = true</code>, the empty prefix needs no words. Order: i increasing. Answer: <code>can[n]</code>. Put the words in a <code>HashSet</code>, and only try the j that leave a last piece no longer than the longest word, L: that is O(n · L) lookups, each paying O(L) for <code>substring</code> and hashing.</p>
<p><b>Why not greedy.</b> Taking the longest name that fits looks natural and fails: "vapianand" with the names vapi, vapia, anand, an and and is greedily read as "vapia" and then gets stuck at "nand", while vapi | anand works (P0139#w1 is the same trap). The table never commits to a first word; it remembers every prefix that can be cut.</p>
<p><b>One skeleton, many questions.</b> Keep the loops and change the combine: OR for "is it possible", <code>min</code> + 1 for "the fewest words", + for "the number of cuttings" (with <code>ways[0] = 1</code>), <code>max</code> of scores for "the best cutting". Change the test and the pieces change: valid codes (Decode Ways 91, lesson 22.2), palindromes (Palindrome Partitioning II), groups with a size limit. To report a cutting, store the start of the winning last piece for each i and walk back from n.</p>
<p><b>Listing every sentence</b> (Word Break II, 140). Now the output itself can be exponential, so no DP can be polynomial. Fill <code>can</code> first, then backtrack from the end over words whose preceding prefix is splittable: the table prunes every dead end, so each branch you explore produces at least one sentence. A memo from start index to its list of sentences does the same top-down.</p>
<p><b>Weighted job scheduling</b> (Maximum Profit in Job Scheduling, 1235). Jobs have a start, an end and a profit, may touch (one can start when another ends) but not overlap, and you maximise the total profit. Greedy rules fail in both directions: earliest end first ignores the profits, and the highest profit first can block many smaller jobs. Sort the jobs by end. State: <code>best[k]</code> = the most profit using only the first k jobs in that order. The last of them is skipped, leaving <code>best[k − 1]</code>, or taken, and then every other chosen job must end by its start. Because the jobs are sorted by end, those jobs are exactly a prefix, the first p of them, where p is the number of ends that are at most the start: an upper-bound binary search over the sorted ends (lesson 8.2). So <code>best[k] = max(best[k − 1], profit + best[p])</code>. It is take or skip from lesson 22.2, with the gap found by binary search instead of a fixed k. Touching jobs need <code>≤</code> in the search; <code>&lt;</code> would forbid a job that starts exactly when another ends (P1235#w1).</p>
<p><b>The worked example's charters.</b> Seven Rail Saathi charter requests on one single-line section; the second diagram shows them sorted by end with the four that the table accepts, for Rs 190 thousand. Accepting the most valuable request first takes the all-day charter worth 140 and blocks everything else.</p>`,
  diagrams: [
    {
      id: "word-break", title: "can[i] for the recorded announcement: a prefix splits if its last name follows a split prefix",
      alt: "The letters v, a, p, i, a, n, a, n, d at positions 0 to 8, and below them can[0] to can[9]: true, false, false, false, true, true, true, false, true, true. can[4] is true because vapi is a name and can[0] is true; can[9] is true because anand is a name and can[4] is true. The cut vapi | anand uses the fewest names. Taking the longest name first, vapia, leaves nand, which no name starts, so the greedy gets stuck.",
      svg: `<svg viewBox="0 0 620 220" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="4" y="44">letters</text><text class="t-s" x="4" y="124">can</text>
${LETTERS.map((ch, i) => `<rect class="${i < 4 ? "c-hl" : "c-alt"}" x="${lx(i) + 28}" y="24" width="50" height="30" rx="5"/><text class="t" x="${lx(i) + 53}" y="44" text-anchor="middle">${ch}</text>`).join("")}
${CAN.map((v, i) => `<rect class="${v ? "c-box" : "c-mute"}" x="${lx(i)}" y="104" width="50" height="30" rx="5"/><text class="t-s" x="${lx(i) + 25}" y="124" text-anchor="middle">${v ? "true" : "false"}</text><text class="t-s" x="${lx(i) + 25}" y="152" text-anchor="middle">${i}</text>`).join("")}
<path class="ar" d="M ${lx(0) + 25} 102 Q ${lx(2) + 25} 76 ${lx(4) + 20} 102"/>
<path class="ar" d="M ${lx(4) + 25} 102 Q ${lx(6) + 40} 70 ${lx(9) + 20} 102"/>
<text class="t-s" x="${lx(1)}" y="84">vapi</text><text class="t-s" x="${lx(6) + 10}" y="80">anand</text>
<text class="t-s" x="4" y="184">fewest names: vapi | anand (2); cuttings: vapi | anand and vapi | an | and</text>
<text class="t-s" x="4" y="204">longest name first: vapia, then nand matches no name: stuck</text>
</svg>`
    },
    {
      id: "charters", title: "Charter requests sorted by end: take or skip, with the compatible prefix found by binary search",
      alt: "Seven requests on a time axis from hour 0 to 9, sorted by end: 1–3 for 50, 2–5 for 20, 4–6 for 70, 6–7 for 30, 5–8 for 60, 0–9 for 140 and 7–9 for 40. The highlighted requests 1–3, 4–6, 6–7 and 7–9 are accepted for 190. For the request 7–9, the requests that end by hour 7 are the first four, so p = 4 and best = max(150, 40 + best[4] = 190). Accepting the highest fee first takes 0–9 for 140 and blocks all others.",
      svg: `<svg viewBox="0 0 640 260" xmlns="http://www.w3.org/2000/svg">
${JOBS.map(([s, e, f], k) => `<text class="t-s" x="8" y="${jy(k) + 15}">${k}: ${s}–${e}, ${f}</text><rect class="${TAKEN.includes(k) ? "c-hl" : "c-mute"}" x="${hx(s)}" y="${jy(k)}" width="${hx(e) - hx(s)}" height="20" rx="4"/>`).join("")}
${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(h => `<text class="t-s" x="${hx(h)}" y="${jy(7) + 10}" text-anchor="middle">${h}</text>`).join("")}
<path class="ln-dash" d="M ${hx(7)} ${jy(0)} L ${hx(7)} ${jy(7) - 6}"/>
<text class="t-s" x="8" y="${jy(7) + 34}">request 6 (7–9): the first p = 4 requests end by hour 7; best = max(150, 40 + 150) = 190</text>
<text class="t-s" x="8" y="${jy(7) + 54}">highest fee first takes 0–9 for 140 and blocks the rest</text>
</svg>`
    }
  ],
  example: {
    title: "A recorded announcement and a day of charter requests",
    tabs: [
      { label: "Segments.java", file: "practice/examples/m22-l6/Segments.java",
        output: "announcement \"vapianand\", names [vapi, vapia, anand, an, and]\ncan = [true, false, false, false, true, true, true, false, true, true]\nfewest names 2: vapi | anand; number of splits 2\nlongest name first: stuck after [vapia]\nrequests sorted by end: [1, 3, 50] [2, 5, 20] [4, 6, 70] [6, 7, 30] [5, 8, 60] [0, 9, 140] [7, 9, 40]\np = [0, 0, 1, 3, 2, 0, 4], best = [0, 50, 50, 120, 150, 150, 150, 190]\naccepted [[1, 3, 50], [4, 6, 70], [6, 7, 30], [7, 9, 40]] for 190\nhighest fee first: 140\n" }
    ],
    note: `<p>Run it with <code>java --source 21 Segments.java</code>. One pair of loops fills three tables at once: whether each prefix splits, the fewest names, and the number of cuttings; the start of the winning last name is stored so that the cut can be printed. For the charters, <code>p[k]</code> is the number of earlier requests (by end) that finish by request k's start, found by an upper-bound binary search; touching requests such as 4–6 and 6–7 are both accepted. The walk back reads <code>best</code>: a value equal to the one before means "skipped", otherwise the request was taken and the walk jumps to <code>p</code>.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>How many ways are there to cut <code>"anandvapi"</code> into the names an, and, anand, vapi and dvapi? Fill <code>ways[i]</code> with <code>ways[0] = 1</code>.</p>`,
      answer: "3", accept: ["3", "three"],
      explain: `<p>an | and | vapi, an | an | dvapi and anand | vapi. The table is <code>[1, 0, 1, 0, 1, 2, 0, 0, 0, 3]</code>: <code>ways[5] = 2</code> (anand, and an | and), and <code>ways[9]</code> adds <code>ways[5]</code> for "vapi" and <code>ways[4]</code> for "dvapi". <code>CountSplits.java</code> prints exactly that array.</p>` },
    { type: "choose", q: `<p>Why does weighted job scheduling sort the jobs by <b>end</b> time before the DP?</p>`,
      options: [
        { t: "Then the jobs that can come before a job are exactly a prefix of the sorted list, so best[p] covers them", ok: true, why: "Every job that ends by this job's start comes earlier in the order, and every job that comes earlier ends no later, so compatibility is a prefix found by binary search." },
        { t: "Because the greedy rule \"earliest end first\" is then optimal", ok: false, why: "That greedy is optimal only when every job is worth the same; with profits it can lose." },
        { t: "So that jobs with equal profit are next to each other", ok: false, why: "Profits play no part in the order; only the times decide compatibility." },
        { t: "Sorting is optional; it only speeds up the loop", ok: false, why: "Without the sort, the jobs compatible with job k are not a prefix, and best[p] means nothing (P1235#w3)." }
      ] },
    { type: "fixbug", q: `<p>This search should count the jobs among <code>ends[0..k)</code> (sorted) that finish by the current job's <code>start</code>; jobs may touch. It returns 0 for a job that starts at hour 3 when one job ends at hour 3. Fix the condition line.</p>`,
      code: "int lo = 0, hi = k;\nwhile (lo < hi) {\n    int mid = lo + (hi - lo) / 2;\n    if (ends[mid] < start) lo = mid + 1;\n    else hi = mid;\n}\nbest[k + 1] = Math.max(best[k], profit + best[lo]);",
      answer: "if (ends[mid] <= start) lo = mid + 1;",
      accept: ["if (ends[mid] <= start) lo = mid + 1;", "if(ends[mid]<=start)lo=mid+1;", "if (ends[mid] <= start) lo = mid + 1"],
      explain: `<p>A job that ends exactly at <code>start</code> is compatible, so it must be counted: the search needs the first end strictly greater than <code>start</code>, the upper bound, hence <code>&lt;=</code>. With <code>&lt;</code> it stops at the first end equal to <code>start</code> and excludes touching jobs (P1235#w1: the jobs 1–2 worth 5 and 2–3 worth 6 must give 11).</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m22-l6/CountSplits.java", run: true, output: "ways = [1, 0, 1, 0, 1, 2, 0, 0, 0, 3]\n" }
  ],
  mistakes: [
    { mistake: `<p>Committing to the longest (or shortest) word that matches.</p>`, fix: `<p>A word that matches now can leave a remainder that no word starts: "abcd" with ab, abc and cd fails greedily after "abc" (P0139#w1). Let the table try every last word.</p>` },
    { mistake: `<p>Checking only that the last piece is a word.</p>`, fix: `<p><code>can[i]</code> needs both halves: <code>can[j]</code> for the prefix and the dictionary test for <code>s[j..i)</code>. Testing the word alone accepts "ab" with the dictionary {b} (P0139#w2).</p>` },
    { mistake: `<p>Excluding jobs that touch.</p>`, fix: `<p>"May start when another ends" means an end equal to the start is compatible, so count it with <code>ends[mid] &lt;= start</code> (P1235#w1). Read the contract for <code>&lt;</code> or <code>≤</code> before writing the search.</p>` },
    { mistake: `<p>Running the job DP on the input order.</p>`, fix: `<p>The prefix trick only works after sorting by end; on unsorted jobs <code>best[p]</code> mixes compatible and incompatible jobs (P1235#w3). Sort first, with <code>Comparator.comparingInt(j -&gt; j[1])</code>.</p>` },
    { mistake: `<p>Trying every j from 0 for every i in word break.</p>`, fix: `<p>A last piece longer than the longest word can never match, so start j at <code>i − maxLen</code>. That cuts the work from O(n²) substrings to O(n · L), which matters for a long string and short words.</p>` }
  ],
  production: `<p>Segmentation DPs split text where the boundaries are not written: tokenisers for languages without spaces between words choose the most likely sequence of dictionary words, and hashtag or domain-name splitters ("trainstatus" into "train status") do the same with word frequencies as scores. Weighted interval scheduling is the core of single-resource booking: a meeting room, an operating theatre, a broadcast slot or a hired machine, where requests have values and you accept the most valuable non-overlapping set; the sort-by-end plus binary search shape keeps it fast for thousands of requests a day. In the Rail Saathi capstone, the section controller uses this lesson's table to accept charter trains on a single-line section, and the announcement checker uses the segmentation table to flag recordings that cannot be split into station names, a sign of a corrupted audio feed.</p>`,
  deeper: `<p><b>Word break with a trie.</b> Instead of hashing every substring, walk a trie of the words (M16) forward from each j with <code>can[j]</code> true, marking <code>can[j + len]</code> for every word end you pass. That is O(n · L) character steps with no <code>substring</code> copies, and it stops early when no word continues.</p>
<p><b>Palindrome partitioning.</b> The fewest cuts that leave only palindromes is the same skeleton with the test "<code>s[j..i)</code> is a palindrome". Precompute that test for all pairs in O(n²) with expand-around-centre (lesson 9.3) or a small DP, and the whole solution is O(n²).</p>
<p><b>Exponential output.</b> For s = "aaaa…a" (n letters) and the words a, aa and aaa, the number of sentences grows like the tribonacci numbers, so Word Break II must take exponential time on it; good solutions are output-sensitive: no work is wasted on branches that produce nothing.</p>
<p><b>Other "sorted events plus binary search" DPs.</b> At most k jobs (LeetCode 1751) adds a count to the state, best[k][j]. Booking with a cooldown after each job shifts the search to <code>ends &lt;= start − gap</code>. When the times are huge but few, compress them to ranks first and index the DP by rank (CSES 1140 Projects).</p>`,
  interview: {
    answer: `<p>"Greedy by end time or by profit both fail when jobs have different profits, so I'd use a DP. First I sort the jobs by end time. My state is best of k, the most profit using only the first k jobs in that order. For the k-th job there are two cases: skip it, which leaves best of k minus 1, or take it, and then every other job I take must end by its start. Because the jobs are sorted by end, those compatible jobs are exactly a prefix, the first p jobs, where p is the number of end times that are at most this start. I find p with an upper-bound binary search on the sorted ends; it's less-than-or-equal because a job may start when another ends. So best of k is the max of best of k minus 1 and the profit plus best of p, with best of 0 equal to 0, and the answer is best of n. Correctness is induction: an optimal plan of the first k jobs either uses job k or not, and if it does, the rest is an optimal plan of that prefix. Cost: O(n log n) for the sort and n binary searches, O(n) space."</p>`,
    followups: [
      { q: "How do you return the chosen jobs?", a: "Keep best and p. Walk back from n: if best[k] equals best[k − 1], job k − 1 was skipped; otherwise it was taken and the walk jumps to p of that job." },
      { q: "What if at most k jobs may be taken?", a: "Add the count to the state: best[c][j] for c jobs among the first j, with the same skip-or-take transition reading best[c − 1][p]. That is O(n · k) states, each with one binary search, which can be done once per job." }
    ]
  },
  recall: {
    line: "Segmentation: can[i] = some j with can[j] and s[j..i) a word, can[0] = true, j from i − maxLen. Weighted jobs: sort by end, best[k] = max(best[k − 1], profit + best[p]), p = upper bound of the start in the ends.",
    cards: [
      { front: "Which cues point to a partition or segmentation DP?", back: "Cut a string or a sequence into consecutive pieces that each satisfy a rule (dictionary words, palindromes, valid codes), or choose non-overlapping jobs with profits on one resource." },
      { front: "The word-break invariant?", back: "Before i, can[j] is final for every j < i: true exactly when the first j letters split into words; can[0] = true for the empty prefix." },
      { front: "Weighted job scheduling: the state and the transition?", back: "Sort by end; best[k] = the most profit from the first k jobs; best[k] = max(best[k − 1], profit[k − 1] + best[p]), where p = the number of jobs ending by job k − 1's start." },
      { front: "Costs of word break and of weighted scheduling?", back: "Word break: O(n · L) lookups, each O(L) for substring and hashing, so O(n · L²). Scheduling: O(n log n) for the sort plus n binary searches; O(n) space." },
      { front: "Java pitfall in the job DP's binary search?", back: "< against <= decides whether touching jobs are compatible; \"may start when another ends\" needs ends[mid] <= start (the upper bound)." }
    ]
  },
  references: [
    { title: "Jeff Erickson, Algorithms, chapter 3: Dynamic Programming (text segmentation)", url: "https://jeffe.cs.illinois.edu/teaching/algorithms/book/03-dynprog.pdf" },
    { title: "Java SE 21 API: String.substring", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/String.html#substring(int,int)" }
  ],
  quick: [
    { type: "single", q: "In word break, why is can[0] set to true?",
      options: [
        { t: "The empty prefix can be split, with no words; every split of a longer prefix extends it", ok: true, why: "can[4] for \"vapi\" is true only because can[0] is true and \"vapi\" is a word." },
        { t: "Because the first letter is always a word", ok: false, why: "can[0] is about zero letters, not the first letter." },
        { t: "It is only a convention; false would work as well", ok: false, why: "With false, no prefix could ever become true, and every answer would be false." }
      ] },
    { type: "short", q: "Requests (start, end, fee), sorted by end: (1, 3, 50), (2, 5, 20), (4, 6, 70). Requests may touch. What is the largest total fee?",
      answers: ["120"], why: "Take 1–3 and 4–6 for 50 + 70. The request 2–5 overlaps both, and 20 + nothing is worse." },
    { type: "single", q: "Every job has profit 1, so the task is the most jobs without overlap. What is the simplest correct method?",
      options: [
        { t: "Greedy: sort by end and take every job that starts at or after the last taken end", ok: true, why: "With equal weights the earliest-end greedy is optimal (lesson 13.2); the DP also works but is not needed." },
        { t: "Greedy by longest job first", ok: false, why: "A long job can block several short ones." },
        { t: "The weighted DP is required, because greedy never works for intervals", ok: false, why: "Greedy is provably right for the unweighted case; weights are what break it." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Split or segment the string into words from a dictionary\", or into pieces that each satisfy a rule (palindromes, valid codes)",
      "\"Choose non-overlapping jobs, bookings or intervals with profits\" on one resource",
      "The answer for a prefix decides the answer for a longer prefix: the last piece starts somewhere and the part before it must be valid",
      "n up to about 10⁴ for strings with short words, up to 10⁵ for jobs (O(n log n) with sorting and binary search)"
    ],
    not: [
      "Not when every interval is worth the same and you want the most of them: greedy by earliest end (13.2)",
      "Not when the pieces can be chosen in any order or reused freely to reach a total: knapsack (22.4)",
      "Not when every split must be listed: backtracking, guided by the can table (Word Break II)"
    ]
  },
  idea: "Index the state by a prefix (of the string, or of the jobs sorted by end), try every possible last piece (a word that ends here, or taking the last job), and combine it with the stored answer for the prefix that the piece leaves.",
  invariant: "// before i: can[j] is final for every j < i, true exactly when the first j letters split into dictionary words; can[0] = true",
  correctness: `<p><b>Word break</b> (induction on i). <i>Base:</i> the empty prefix has the empty cut, so <code>can[0] = true</code>. <i>Step:</i> if the first i letters have a valid cut, its last word is <code>s[j..i)</code> for some j &lt; i, and the words before it are a valid cut of the first j letters, so <code>can[j]</code> is true by the hypothesis and the loop finds j. Conversely, if the loop finds j with <code>can[j]</code> true and <code>s[j..i)</code> a word, appending that word to a valid cut of the first j letters gives a valid cut of the first i. So <code>can[i]</code> is exactly right. Limiting j to <code>i − maxLen ≤ j</code> loses nothing, because a longer last piece is never a word. The counting and minimising versions follow the same case split, with + over the disjoint cases or a minimum over them.</p>
<p><b>Weighted job scheduling</b> (induction on k over the jobs sorted by end). <i>Base:</i> <code>best[0] = 0</code>. <i>Step:</i> take an optimal plan O for the first k jobs. If O does not use job k − 1, it is a plan of the first k − 1 jobs, worth at most <code>best[k − 1]</code>. If it does, every other job in O ends no later than job k − 1 (the sort) and does not overlap it, so it ends by its start (a job ending later than that start but no later than its end would overlap); those jobs all lie in the first p, and they form a plan of them worth at most <code>best[p]</code>. Both bounds are achievable, so the maximum is optimal. <i>Termination:</i> <code>best[n]</code> covers all jobs. The binary search returns p correctly because the ends are sorted: the predicate "end ≤ start" is true on a prefix and false after it.</p>`,
  cost: `<p><b>Word break:</b> n positions × at most L candidate last pieces, each a <code>substring</code> (O(L) to copy) and a <code>HashSet.contains</code> (O(L) to hash, O(1) expected to find): O(n · L²) time, O(n) for the table plus the set of words. Without the <code>maxLen</code> limit it is O(n³) in the worst case. <b>Counting or the fewest words:</b> the same. <b>Listing all sentences:</b> proportional to the output, which can be exponential. <b>Weighted scheduling:</b> <code>Arrays.sort</code> on <code>int[][]</code> with a comparator, TimSort, O(n log n); then n upper-bound searches over at most n ends, O(n log n); <code>best</code> and <code>ends</code> are O(n) memory. Profits up to 10⁴ for 5 · 10⁴ jobs reach 5 · 10⁸, inside an <code>int</code>, but <code>long</code> costs nothing and survives larger limits.</p>`,
  template: {
    file: "practice/templates/m22-l6.java",
    varies: `<p>What varies: what a <b>piece</b> is (a dictionary word, a palindrome, a valid code, a job), how its validity is <b>tested</b> (a <code>HashSet</code>, a precomputed table, a trie walk), the <b>combine</b> (OR, min + 1, +, max with a profit), and for jobs the <b>compatibility search</b> (an upper bound when touching is allowed, a lower bound when it is not, a shift for a cooldown).</p>`
  },
  trace: {
    widget: "dp", engine: "word-break",
    input: { s: "vapianand", dict: ["vapi", "vapia", "anand", "an", "and"] },
    intro: `<p>The worked example's announcement. For every prefix, predict whether it can be split into station names: look for a name that ends at i and starts where an earlier prefix is splittable. Watch i = 9: which earlier prefix makes it true?</p>`,
    second: { input: { s: "agra", dict: ["a", "ag", "gr", "ra"] }, columns: ["i", "can"],
      intro: `<p>Now fill the table for <code>"agra"</code> with the pieces a, ag, gr and ra, without the visualiser: one row per i from 1 to 4, with the whole <code>can</code> array after that row is decided. Then check it.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put weighted job scheduling in order and indent it (the jobs are already sorted by end)",
    lines: [
      { code: "long[] best = new long[n + 1];", indent: 0 },
      { code: "for (int k = 0; k < n; k++) {", indent: 0 },
      { code: "int lo = 0, hi = k;", indent: 1 },
      { code: "while (lo < hi) {", indent: 1 },
      { code: "int mid = lo + (hi - lo) / 2;", indent: 2 },
      { code: "if (ends[mid] <= starts[k]) lo = mid + 1; else hi = mid;", indent: 2 },
      { code: "}", indent: 1 },
      { code: "best[k + 1] = Math.max(best[k], profits[k] + best[lo]);", indent: 1 },
      { code: "}", indent: 0 },
      { code: "return best[n];", indent: 0 }
    ],
    distractors: [
      { code: "if (ends[mid] < starts[k]) lo = mid + 1; else hi = mid;", indent: 2, defect: "off-by-one", why: "A job that ends exactly at the start is compatible; with < it is excluded (P1235#w1)." },
      { code: "best[k + 1] = Math.max(best[k], profits[k] + best[k]);", indent: 1, defect: "invariant", why: "best[k] may contain a job that overlaps job k; only the first lo jobs are guaranteed compatible." },
      { code: "int lo = 0, hi = n;", indent: 1, defect: "off-by-one", why: "Only jobs before k in the sorted order can come before it; searching all n can count job k itself or later jobs." }
    ]
  },
  ladder: {
    warmup: ["P0091"],
    core: ["P0139", "P1235", "P0140"],
    stretch: ["P0410"],
    disguised: ["P0435"],
    deeper: [
      { title: "CSES 1140 Projects (weighted scheduling with large times)", url: "https://cses.fi/problemset/task/1140" },
      { title: "AtCoder Educational DP Contest W Intervals", url: "https://atcoder.jp/contests/dp/tasks/dp_w" }
    ]
  },
  bugs: [{ ref: "P0139#w1" }, { ref: "P0139#w2" }, { ref: "P1235#w1" }, { ref: "P1235#w3" }],
  whatIf: [
    { q: "What if the dictionary had 10⁵ words but no word were longer than 20 letters?", a: "Limit the last piece to maxLen = 20 letters, so each position tries at most 20 substrings; or walk a trie forward from each splittable position. Either way the work no longer depends on the number of words." },
    { q: "What if you had to list every sentence?", a: "Backtrack from the end over words whose prefix is splittable, or memoise start index → list of sentences. The output can be exponential (\"aaaa…\" with a, aa, aaa), so no method is polynomial in the worst case." },
    { q: "What if every job had profit 1?", a: "Then it is the classic interval scheduling problem: sort by end and take every job that starts at or after the last taken end, O(n log n), proved by an exchange argument (lesson 13.2)." },
    { q: "What if the resource had two parallel tracks instead of one?", a: "The prefix trick breaks, because a job can overlap one taken job if the other track is free. Model it as a min-cost flow or a DP over (time, jobs running on each track); in interviews, say why the single-track DP no longer applies." }
  ],
  contrast: {
    pattern: "intervals",
    text: `<p><b>Weighted scheduling or the interval greedy?</b> If every interval counts the same and you want the most of them, sort by end and keep greedily (lesson 13.2). If intervals carry different profits, the greedy breaks: one long, valuable job can beat several short ones, and a high-profit job can block more profit than it brings. The cue is the word "profit", "fee" or "weight" on the intervals; then sort by end and use take or skip with a binary search.</p>`
  }
};
