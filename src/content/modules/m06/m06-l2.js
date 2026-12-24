// Lesson 6.2 · Same-direction and partition pointers.
const FLAG = [0, 0, 1, 1, 1, 2, 0, 1, 2, 2];   // a mid-run state: low = 2, mid = 5, high = 7
const RAIN = [3, 1, 0, 2, 1, 4, 1];
const RAIN_LEVEL = [3, 3, 3, 3, 3, 4, 1];      // min(tallest at or left, tallest at or right)

export default {
  id: "m06-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m06-l1", "m05-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Not every two-pointer scan starts at opposite ends. In a same-direction scan, a fast pointer reads ahead while a slow pointer marks where the finished part ends. In a partition, a few pointers split the array into regions that each hold one kind of value, and every step moves one unexamined value into the region where it belongs. At any moment you can say exactly what each region holds.</p>`,
  analogy: {
    text: `<p>A porter at Howrah sorts a row of parcels along the platform: red tags (for Delhi) to the left end, blue tags (for Chennai) to the right end, white tags in the middle. She keeps one hand on the next unchecked parcel and two chalk marks on the platform: where the red group ends and where the blue group begins. A red parcel is swapped to just after the red mark; a blue one is swapped to just before the blue mark, and she then checks the parcel that came back from there before moving on; a white one stays where it is.</p>`,
    limit: `<p>A real porter sees every tag at a glance and could carry parcels anywhere, whereas the algorithm learns one value per step and can only swap, which is exactly why the parcel that comes back from the blue end must be checked before the hand moves on.</p>`
  },
  how: `<p><b>Same direction: fast and slow.</b> Both pointers move from left to right. The fast one, <code>read</code>, visits every element once; the slow one, <code>write</code>, marks the end of the finished part. Invariant: <code>a[0..write)</code> holds, in their original order, the kept values among <code>a[0..read)</code>. Because <code>write</code> never passes <code>read</code>, every write lands on a cell that has already been read, so no unread value is lost. This one shape removes values in place (27, 283), keeps at most two copies in a sorted array (80: keep <code>a[read]</code> when it differs from <code>a[write − 2]</code>) and walks two sequences side by side (Is Subsequence, 392).</p>
<p><b>Partition: three finished regions and one that shrinks.</b> The Dutch national flag problem, posed by Edsger Dijkstra, groups an array of three kinds of value in one pass. Three indices split the array into four regions: <code>[0, low)</code> holds 0s, <code>[low, mid)</code> holds 1s, <code>[mid, high]</code> is not examined yet, and <code>(high, n − 1]</code> holds 2s (first diagram). Each step looks at <code>nums[mid]</code>:</p>
<ul>
<li>a 0 is swapped with <code>nums[low]</code>, which is a 1 (or the same cell when there are no 1s yet), so both <code>low</code> and <code>mid</code> move up;</li>
<li>a 1 is already in its region, so only <code>mid</code> moves;</li>
<li>a 2 is swapped with <code>nums[high]</code> and <code>high</code> moves down, but <code>mid</code> stays, because the value that came back from <code>high</code> has not been examined.</li>
</ul>
<p>The loop runs while <code>mid &lt;= high</code>: when they are equal, that one cell is still unexamined. Every step shrinks the unexamined region by exactly one, so n steps finish the job.</p>
<p><b>The same code partitions around any pivot.</b> Read 0, 1 and 2 as "below", "equal to" and "above" a pivot value and you have the three-way partition that keeps quicksort fast on arrays with many equal keys (M7). The worked example uses it to put fares into three bands. It is not stable: the fares below the pivot come out in a different order from the booking order. When the order inside a group matters, use a fast/slow scan for each group instead.</p>
<p><b>Palindromes: converging pointers that skip.</b> To test a palindrome while ignoring punctuation and case (125), move <code>i</code> from the left and <code>j</code> from the right, skip characters that do not count, and compare the others in lower case. When one deletion is allowed (680), the first mismatch at (i, j) leaves only two candidates: delete <code>s[i]</code> or delete <code>s[j]</code>. Check <code>s[i + 1..j]</code> and <code>s[i..j − 1]</code> with a plain helper that takes indices, so nothing is copied. That is one O(n) scan instead of n trial deletions.</p>
<p><b>Running maxima from both ends: Trapping Rain Water (42).</b> The water above bar i rises to the lower of its two walls: the tallest bar at or left of i and the tallest bar at or right of i (second diagram). <i>With prefix maxima</i>, fill <code>leftMax</code> from the left and <code>rightMax</code> from the right, then add <code>min(leftMax[i], rightMax[i]) − height[i]</code> for every i: three passes, O(n) time and O(n) space. <i>With two pointers</i>, keep the running maximum of each side and always settle the lower of the two end bars. No bar outside <code>[left, right]</code> is taller than the tallest bar inside, and when <code>height[left] &lt; height[right]</code> that tallest bar stands to the right of <code>left</code>, so the left side's running maximum is the lower wall of bar <code>left</code>. That gives O(n) time and O(1) space. Practice session 3 asks you to choose between these, and a window, in writing before you code.</p>`,
  diagrams: [
    {
      id: "flag-regions", title: "Four regions during the Dutch flag partition",
      alt: "An array of 10 cells in the middle of a run: 0, 0, 1, 1, 1, then 2, 0, 1 not yet examined, then 2, 2. low is at index 2, mid at index 5 and high at index 7. Indices 0 to 1 are the 0s region, 2 to 4 the 1s region, 5 to 7 the unexamined region, 8 to 9 the 2s region. nums[mid] is 2, so it will be swapped with nums[high], which is 1, high becomes 6 and mid stays at 5 to examine the 1 that arrived.",
      svg: `<svg viewBox="0 0 620 230" xmlns="http://www.w3.org/2000/svg">
<g>${FLAG.map((v, i) => `<rect class="${i < 2 ? "c-hl" : i < 5 ? "c-box" : i <= 7 ? "c-mute" : "c-alt"}" x="${20 + i * 58}" y="40" width="52" height="40" rx="6"/><text class="t" x="${46 + i * 58}" y="65" text-anchor="middle">${v}</text><text class="t-s" x="${46 + i * 58}" y="98" text-anchor="middle">${i}</text>`).join("")}</g>
<text class="t-s" x="${20 + 0 * 58}" y="28">0s: [0, low)</text>
<text class="t-s" x="${20 + 2 * 58}" y="28">1s: [low, mid)</text>
<text class="t-s" x="${20 + 5 * 58}" y="28">not examined: [mid, high]</text>
<text class="t-s" x="${20 + 8 * 58}" y="28">2s: (high, n − 1]</text>
<text class="t t-b" x="${46 + 2 * 58}" y="122" text-anchor="middle">low</text>
<text class="t t-b" x="${46 + 5 * 58}" y="122" text-anchor="middle">mid</text>
<text class="t t-b" x="${46 + 7 * 58}" y="122" text-anchor="middle">high</text>
<text class="t-s" x="20" y="156">nums[mid] == 0: swap with nums[low], then low++ and mid++ (what came back is a 1)</text>
<text class="t-s" x="20" y="176">nums[mid] == 1: mid++ only</text>
<text class="t-s" x="20" y="196">nums[mid] == 2: swap with nums[high], then high-- only (what came back is unexamined)</text>
<text class="t t-b" x="20" y="222">Here nums[5] = 2 swaps with nums[7] = 1; mid stays at 5 to examine the 1.</text>
</svg>`
    },
    {
      id: "rain-levels", title: "The water above a bar is decided by the lower of its two walls",
      alt: "Seven bars with heights 3, 1, 0, 2, 1, 4, 1. The tallest bar at or left of each position is 3, 3, 3, 3, 3, 4, 4 and the tallest at or right is 4, 4, 4, 4, 4, 4, 1. The water level is the smaller of the two: 3, 3, 3, 3, 3, 4, 1. Subtracting the heights gives water 0, 2, 3, 1, 2, 0, 0, a total of 8 units.",
      svg: `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
<g>${RAIN.map((h, i) => `<rect class="c-alt" x="${40 + i * 78}" y="${180 - RAIN_LEVEL[i] * 34}" width="60" height="${(RAIN_LEVEL[i] - h) * 34}"/><rect class="c-box" x="${40 + i * 78}" y="${180 - h * 34}" width="60" height="${h * 34}"/><text class="t-s" x="${70 + i * 78}" y="198" text-anchor="middle">h=${h}</text><text class="t" x="${70 + i * 78}" y="218" text-anchor="middle">+${RAIN_LEVEL[i] - h}</text>`).join("")}</g>
<path class="ln" d="M 30 180 L 590 180"/>
<text class="t-s" x="30" y="18">level = min(tallest at or left, tallest at or right); water = level − height</text>
<text class="t t-b" x="30" y="242">total water = 0 + 2 + 3 + 1 + 2 + 0 + 0 = 8</text>
</svg>`
    }
  ],
  example: {
    title: "Fare bands in one pass, and mirror codes",
    tabs: [
      { label: "FareBands.java", file: "practice/examples/m06-l2/FareBands.java",
        output: "three-way partition around 300 of [450, 300, 120, 300, 680, 90, 300, 210]\n  450 > 300 swap with high low=0 mid=0 high=6  [210, 300, 120, 300, 680, 90, 300, 450]\n  210 < 300 swap with low  low=1 mid=1 high=6  [210, 300, 120, 300, 680, 90, 300, 450]\n  300 = 300 mid++ only     low=1 mid=2 high=6  [210, 300, 120, 300, 680, 90, 300, 450]\n  120 < 300 swap with low  low=2 mid=3 high=6  [210, 120, 300, 300, 680, 90, 300, 450]\n  300 = 300 mid++ only     low=2 mid=4 high=6  [210, 120, 300, 300, 680, 90, 300, 450]\n  680 > 300 swap with high low=2 mid=4 high=5  [210, 120, 300, 300, 300, 90, 680, 450]\n  300 = 300 mid++ only     low=2 mid=5 high=5  [210, 120, 300, 300, 300, 90, 680, 450]\n  90 < 300  swap with low  low=3 mid=6 high=5  [210, 120, 90, 300, 300, 300, 680, 450]\nresult: [210, 120, 90, 300, 300, 300, 680, 450]\nfares below 300 in booking order: [120, 90, 210]\n" },
      { label: "MirrorCodes.java", file: "practice/examples/m06-l2/MirrorCodes.java",
        output: "isMirror(\"KT-7-tk\") = true\nisMirror(\"Step on no pets\") = true\nisMirror(\"RS-12-SR\") = false\nisMirror(\"\") = true\nmirrorAfterOneDeletion(\"radkar\") = true\nmirrorAfterOneDeletion(\"abcab\") = false\nmirrorAfterOneDeletion(\"deified\") = true\n" }
    ],
    note: `<p>Run each file with <code>java --source 21</code>. In <code>FareBands</code>, look at the first line: 450 is swapped with 210 from the far end, and <code>mid</code> stays at 0, so the next line examines the 210 that arrived. On the second line <code>low</code> and <code>mid</code> are the same cell, so the swap changes nothing and both move. The last two lines show the difference between the two shapes: the partition gives the low fares as 210, 120, 90, while the fast/slow scan keeps them in booking order, 120, 90, 210. <code>MirrorCodes</code> passes indices to its helper instead of building substrings, so each check stays O(n) with no copies.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The three-way partition from the worked example runs on <code>[3, 5, 1, 3, 2]</code> with pivot 3. What is the array afterwards?</p>`,
      answer: "[2, 1, 3, 3, 5]", accept: ["[2, 1, 3, 3, 5]", "2 1 3 3 5", "2, 1, 3, 3, 5", "[2,1,3,3,5]"],
      explain: `<p>3 = pivot: mid moves. 5 &gt; 3: swap with the 2 at the end, high = 3, mid stays. 2 &lt; 3: swap with the 3 at low, low = 1, mid = 2. 1 &lt; 3: swap with the 3 at low, low = 2, mid = 3. 3 = pivot: mid = 4 &gt; high, stop. <code>ThreeWayPredict.java</code> prints <code>[2, 1, 3, 3, 5] low=2 mid=4 high=3</code>. The values below the pivot are 2, 1, not 1, 2: the partition groups, it does not sort inside a group.</p>` },
    { type: "choose", q: `<p>In the Dutch flag loop, why does <code>mid</code> stay where it is after <code>swap(nums, mid, high--)</code>, while it moves after <code>swap(nums, low++, mid++)</code>?</p>`,
      options: [
        { t: "The value that arrives from high has never been examined, while the value that arrives from low is a 1 that is already in place", ok: true, why: "nums[low] sits in the 1s region (or is mid itself), so after the swap mid holds a finished 1. The cell at high was inside the unexamined region." },
        { t: "Moving mid after a swap with high would make the loop run past the end of the array", ok: false, why: "The bound mid <= high stops the loop either way; the real damage is that an unexamined value is skipped and may be left in the wrong region (P0075#w1)." },
        { t: "It is an optimisation: mid could move in both cases, but staying saves a comparison", ok: false, why: "It is required for correctness. On [2, 1, 2], moving mid leaves [2, 1, 2] partly unsorted." }
      ] },
    { type: "write", q: `<p>Trapping Rain Water with two pointers: in two or three sentences, explain why the lower end bar can be settled using only the running maximum of its own side. You will need exactly this argument when you justify your technique in practice session 3.</p>`,
      answer: `Say height[left] < height[right]. The water above bar left is the smaller of its two walls, the tallest bar at or left of it and the tallest at or right of it. Every bar to its left has been passed, and no bar outside [left, right] is taller than the tallest bar inside; since height[right] > height[left], that tallest bar is to the right of left. So the right wall is at least as tall as anything on the left, and the left running maximum (including bar left) is the lower wall: add leftMax − height[left] and move left.`,
      explain: `<p>Check your answer for three things: the per-bar formula (the lower of the two walls), the reason the far wall is at least as tall as the near side's maximum, and the conclusion that the near side's maximum is the one that decides. Answers that only say "the smaller side decides" without the reason are the hand-waving an interviewer will push on.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m06-l2/ThreeWayPredict.java", run: true, output: "[2, 1, 3, 3, 5] low=2 mid=4 high=3\n" }
  ],
  mistakes: [
    { mistake: `<p>Moving <code>mid</code> after swapping with <code>high</code>: <code>swap(nums, mid++, high--)</code>.</p>`, fix: `<p>The value from <code>high</code> is unexamined. Leave <code>mid</code> where it is so the next iteration looks at it. The separating test is <code>[2, 1, 2]</code>.</p>` },
    { mistake: `<p>Looping while <code>mid &lt; high</code>.</p>`, fix: `<p>When <code>mid == high</code> one cell is still unexamined. On <code>[1, 0]</code> the strict bound stops before the 0 is placed. Use <code>mid &lt;= high</code>.</p>` },
    { mistake: `<p>Forgetting <code>mid++</code> after swapping a 0 to <code>low</code>.</p>`, fix: `<p>The cell then holds the same 0 or a 1 that is examined again with <code>low</code> already past it; on <code>[0]</code> the next swap uses index 1 and throws <code>ArrayIndexOutOfBoundsException</code>.</p>` },
    { mistake: `<p>Cleaning the string first with <code>replaceAll</code>, <code>substring</code> or <code>+=</code> in a loop, then checking the copy.</p>`, fix: `<p>It works but costs O(n) extra space, and <code>+=</code> in a loop is O(n²). Skip the characters that do not count with the pointers, and pass indices to helpers.</p>` },
    { mistake: `<p>In the one-deletion palindrome check, deleting on one side only at the first mismatch, or trying every possible deletion.</p>`, fix: `<p>One side alone misses answers; trying all n deletions is O(n²). At the first mismatch, check exactly the two ranges <code>s[i + 1..j]</code> and <code>s[i..j − 1]</code>.</p>` }
  ],
  production: `<p>Partitioning is the inner step of quicksort, and Java's <code>Arrays.sort</code> for primitive arrays is a dual-pivot quicksort that splits each range into three parts around two pivots, the same region bookkeeping as the Dutch flag. Three-way partitioning is what stops quicksort from degrading when a column has many equal keys, such as a status flag or a fare class. The fast/slow scan is how in-place filters are written: JDK 21's <code>ArrayList.removeIf</code> first marks the elements to delete in a bit set, then compacts the survivors with a read index and a write index (<code>es[w++] = es[i]</code>), keeping their order. Log-structured stores do the same when compaction drops deleted entries, and merging two sorted sequences with same-direction pointers is the merge step of merge sort, of TimSort (Java's sort for objects) and of LSM-tree compaction in RocksDB and Cassandra. In Rail Saathi, grouping tickets by class in place before printing a coach chart is a three-way partition over ticket records.</p>`,
  deeper: `<p><b>Why the one-deletion check is complete.</b> Let (i, j) be the first mismatch. A deletion strictly between i and j leaves <code>s[i]</code> and <code>s[j]</code> facing each other, and they differ. A deletion at p &lt; i only produces a palindrome when <code>s[p..i]</code> are all the same character (shift the matched pairs by one to see it), and then deleting <code>s[i]</code> gives the same string. The case p &gt; j is symmetric. So checking the two ranges finds every answer.</p>
<p><b>More than three groups.</b> The three-region trick does not grow to k groups in one pass. For a small known range of keys, count them and rewrite the array (counting sort, two passes, O(n + k)); otherwise sort. For objects, a stable counting sort places each record by its key's starting offset.</p>
<p><b>Lomuto and Hoare.</b> Two-way partitions come in two classic shapes: Lomuto (one scan with a slow boundary, like the fast/slow template) and Hoare (two pointers that start at the ends and swap pairs that are on the wrong side, like 6.1). Hoare does fewer swaps on average; Lomuto is easier to get right. M7 proves both.</p>
<p><b>A linked list.</b> Without random access there is no swapping with <code>high</code>. Build one list per group with a dummy head each and link them at the end: O(n) time and O(1) extra space, and it is stable. Rail Saathi's "AC coaches first" problem in M10 is this with two groups.</p>`,
  interview: {
    answer: `<p>"Since there are only three values, I'll partition in one pass instead of sorting. I keep three indices: everything before low is 0, everything from low up to mid is 1, everything after high is 2, and mid to high is what I haven't looked at yet. While mid is at most high, I look at nums[mid]. A 0 gets swapped with nums[low], which is a 1 or the same cell, so I move both low and mid. A 1 is already in place, so I just move mid. A 2 gets swapped with nums[high] and I move high down, but I keep mid where it is, because the value that came back hasn't been examined. Each step shrinks the unexamined part by one, so it's exactly n steps: O(n) time, O(1) space, and one pass. I'd test an array that is already sorted, one in reverse, all equal values, a single element, and [2, 1, 2], which catches moving mid too early."</p>`,
    followups: [
      { q: "Is your partition stable?", a: "No. Swapping with high can move a value past others of the same kind. If records must keep their relative order, I'd do a counting pass and place records by offsets (stable, O(n) extra space) or use three lists." },
      { q: "How would you do it in two passes, and why prefer one?", a: "Count the 0s, 1s and 2s, then overwrite the array: simple and O(n). One pass matters when the elements are records rather than plain numbers, because overwriting by counts would lose their data, and it reads the input only once." }
    ]
  },
  recall: {
    line: "Name the regions first: [0, low) 0s, [low, mid) 1s, [mid, high] unexamined, (high, n − 1] 2s; a swap with high does not move mid.",
    cards: [
      { front: "Which statement cue points to a partition with three pointers?", back: "Group values of two or three kinds (or below, equal, above a pivot) in place, in one pass, with O(1) extra space." },
      { front: "The four regions of the Dutch flag loop?", back: "[0, low) are 0s, [low, mid) are 1s, [mid, high] are not examined yet, (high, n − 1] are 2s. Loop while mid <= high." },
      { front: "Fast/slow scan invariant for an in-place filter?", back: "a[0..write) holds, in their original order, the kept values among a[0..read); write never passes read, so no unread value is overwritten." },
      { front: "Cost of the Dutch flag partition, and why?", back: "O(n) time, O(1) space: every iteration shrinks the unexamined region by exactly one, so there are n iterations." },
      { front: "Java trap when checking a palindrome after one deletion?", back: "Calling s.substring for each candidate copies the string. Pass indices to a helper that compares s.charAt(i) and s.charAt(j)." }
    ]
  },
  references: [
    { title: "Laaksonen, Competitive Programmer's Handbook, chapter 8 (two pointers method)", url: "https://cses.fi/book/book.pdf" },
    { title: "Java SE 21 API: Collection.removeIf", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Collection.html#removeIf(java.util.function.Predicate)" },
    { title: "Java SE 21 API: Character.isLetterOrDigit", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Character.html#isLetterOrDigit(char)" }
  ],
  quick: [
    { type: "single", q: "Dutch flag: nums[mid] is 2. What happens next?",
      options: [
        { t: "Swap nums[mid] with nums[high], then high--; mid stays", ok: true, why: "The 2 joins the right region; the value that arrived at mid has not been examined, so mid must not move." },
        { t: "Swap nums[mid] with nums[high], then high-- and mid++", ok: false, why: "That skips the value that came from high: [2, 1, 2] stays unsorted." },
        { t: "mid++ only, because 2s are placed in a second pass", ok: false, why: "The algorithm is one pass; the 2 would be left among the 1s." }
      ] },
    { type: "short", q: "What is the loop condition of the Dutch flag partition? (Write it as Java.)",
      answers: ["mid <= high", "mid<=high", "while (mid <= high)", "while(mid<=high)"], why: "When mid equals high there is still one unexamined cell; mid < high leaves it unplaced, for example on [1, 0]." },
    { type: "single", q: "Trapping Rain Water: which formula gives the water above bar i?",
      options: [
        { t: "min(tallest at or left of i, tallest at or right of i) − height[i]", ok: true, why: "Water rises to the lower of the two walls around the bar." },
        { t: "max(tallest at or left of i, tallest at or right of i) − height[i]", ok: false, why: "The taller wall does not hold the water; it spills over the lower one." },
        { t: "tallest at or left of i − height[i]", ok: false, why: "Only one wall: on [1, 0] it adds 1 unit that spills to the right (P0042#w3)." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Rearrange in place, in one pass, so that values of two or three kinds are grouped (colours, signs, below/equal/above a pivot)",
      "Remove or keep elements in place, preserve their order, and return the new length",
      "Compare a sequence with its mirror image, skipping characters that do not count or allowing one deletion",
      "Each position's answer depends on the maximum to its left and the maximum to its right"
    ],
    not: [
      "Not when each group must keep its original order: the swap-based partition is not stable, so use a fast/slow scan per group",
      "Not when there are many distinct keys to order: that is sorting (M7), or counting sort for a small value range",
      "Not for the longest or shortest contiguous stretch with a property: that is a sliding window (6.4)"
    ]
  },
  idea: "Name the regions your pointers separate, and make every step move one unexamined element into the region where it belongs.",
  invariant: "// nums[0..low) == 0, nums[low..mid) == 1, nums[mid..high] not examined yet, nums(high..n - 1] == 2",
  correctness: `<p><b>Dutch flag, as a loop invariant.</b> Claim: <code>nums[0..low)</code> are 0s, <code>nums[low..mid)</code> are 1s, <code>nums(high..n − 1]</code> are 2s, <code>nums[mid..high]</code> are the values not yet examined, and the array is a permutation of the input. <i>Initialisation:</i> low = mid = 0 and high = n − 1, so the three finished regions are empty and everything is unexamined. <i>Maintenance:</i> if <code>nums[mid]</code> is 0, then <code>nums[low]</code> is a 1 when low &lt; mid, or the same cell when low = mid; the swap puts the 0 at low and a 1 (or the same 0) at mid, and moving both indices extends both regions by one. If it is 1, moving mid extends the 1s. If it is 2, the swap puts it at high and high-- extends the 2s, while the value from high now sits at mid, still inside <code>[mid, high]</code>. Swaps only exchange elements, so the permutation part holds. <i>Termination:</i> every iteration shrinks high − mid + 1 by exactly one, so the loop ends with mid = high + 1; the unexamined region is empty, and the array is 0s, then 1s, then 2s.</p>
<p><b>Fast and slow.</b> Claim: <code>a[0..write)</code> holds, in order, the kept values among <code>a[0..read)</code>. Both start at 0, so both ranges are empty. A step copies <code>a[read]</code> to <code>a[write]</code> and advances write if the value is kept, then advances read; since write ≤ read, the copy never overwrites an unread value. At the end read = n.</p>
<p><b>Palindromes.</b> Claim: the counted characters outside [i, j] match in mirror pairs. Skipping a character that does not count changes nothing; a matching pair extends the matched part. A mismatch proves the string is not a palindrome. When i ≥ j, at most one character is left unmatched in the middle, so the string is a palindrome.</p>`,
  cost: `<p><b>Dutch flag.</b> Each iteration does one or two comparisons and at most one swap (three assignments), and shrinks the unexamined region by one: exactly n iterations, O(n) time, O(1) extra space. A library sort would be O(n log n); counting and rewriting is O(n) but makes two passes and cannot carry records.</p>
<p><b>Fast/slow.</b> One pass with at most n writes: O(n) time and O(1) space. Removing elements one by one with <code>ArrayList.remove(int)</code> instead shifts the tail every time, O(n) per removal and O(n²) in the worst case.</p>
<p><b>Palindromes.</b> The pointers only move inwards, so at most n characters are compared in the main loop, plus at most n in the two helper checks: O(n) time, O(1) space. <code>charAt</code>, <code>Character.isLetterOrDigit</code> and <code>Character.toLowerCase</code> are O(1); a <code>substring</code> per candidate would add an O(n) copy.</p>
<p><b>Trapping Rain Water.</b> Prefix maxima: three passes and two <code>int</code> arrays, O(n) time and O(n) space. Two pointers: one pass, O(n) time and O(1) space. For LeetCode 42's limits the total stays below 2 · 10⁹, inside <code>int</code>, but only just; a <code>long</code> costs nothing.</p>`,
  template: {
    file: "practice/templates/m06-l2.java",
    varies: `<p>What varies between problems: the <b>regions</b> and the test that sends a value to each (0/1/2, below/equal/above a pivot, even/odd); <b>which pointers move</b> after each kind of swap (only the one whose new value is known); for fast/slow scans the <b>keep test</b> (not the removed value, not a third copy); and for palindromes <b>what counts as a character</b> and how many deletions are allowed.</p>`
  },
  trace: {
    widget: "array", engine: "dutch-flag",
    input: { nums: [1, 2, 0, 2, 1, 0, 0] },
    intro: `<p>Predict which branch runs at every step, and where low, mid and high end up. Before each step, name the four regions. Pay attention to the steps where a 2 is swapped with a 0 from the far end: what does mid do next?</p>`,
    second: { input: { nums: [1, 0, 2, 0, 2] }, columns: ["low", "mid", "high", "nums"],
      intro: `<p>Now fill the table for a second input without the visualiser, one row after every step. Watch the step where a 2 is swapped with another 2.</p>` }
  },
  completion: {
    type: "parsons",
    title: "Put the Dutch flag loop in order and indent it",
    lines: [
      { code: "int low = 0, mid = 0, high = nums.length - 1;", indent: 0 },
      { code: "while (mid <= high) {", indent: 0 },
      { code: "if (nums[mid] == 0) {", indent: 1 },
      { code: "swap(nums, low++, mid++);", indent: 2 },
      { code: "} else if (nums[mid] == 1) {", indent: 1 },
      { code: "mid++;", indent: 2 },
      { code: "} else {", indent: 1 },
      { code: "swap(nums, mid, high--);", indent: 2 },
      { code: "}", indent: 1 },
      { code: "}", indent: 0 }
    ],
    distractors: [
      { code: "swap(nums, mid++, high--);", indent: 2, defect: "invariant", why: "The value that arrives from high has not been examined; moving mid skips it (P0075#w1)." },
      { code: "while (mid < high) {", indent: 0, defect: "off-by-one", why: "When mid == high one cell is still unexamined; the strict bound leaves it unplaced (P0075#w2)." },
      { code: "swap(nums, low++, mid);", indent: 2, defect: "invariant", why: "Without mid++ the cell is examined again with low already past it; on [0] the next swap reads index 1 and throws (P0075#w3)." }
    ]
  },
  ladder: {
    warmup: ["P0125", "P0905"],
    core: ["P0075", "P0680", "P0080"],
    stretch: ["P0581", "P0845"],
    disguised: ["P0844"],
    deeper: [
      { title: "CSES 1084 Apartments", url: "https://cses.fi/problemset/task/1084" }
    ]
  },
  bugs: [{ ref: "P0075#w1" }, { ref: "P0075#w2" }, { ref: "P0075#w3" }],
  whatIf: [
    { q: "What if there were k kinds of value instead of three?", a: "The three-region trick does not extend to k regions in one pass. For a small known key range, count and rewrite (counting sort, O(n + k)); otherwise sort in O(n log n)." },
    { q: "What if each group must keep its original order?", a: "Swaps break stability. Use a fast/slow scan per group into the output (O(n) extra space), or a stable counting sort that places each record at its key's running offset." },
    { q: "What if the values are in a singly linked list?", a: "There is no swapping with the far end. Build one list per group with dummy heads and link them at the end: O(n) time, O(1) extra space, and stable." },
    { q: "What if up to k deletions were allowed in the palindrome check?", a: "Branching at every mismatch costs up to O(2^k · n). For general k, the fewest deletions that make a palindrome is n minus the longest palindromic subsequence, an O(n²) DP (M23)." }
  ],
  contrast: {
    pattern: "linear-sort",
    text: `<p><b>Partition or counting?</b> For Sort Colors, counting the 0s, 1s and 2s and then overwriting the array is also O(n) and simpler. It needs two passes and works only on plain values. The Dutch flag partition is one pass and moves the elements themselves, which matters when they are records with a key (tickets grouped by class keep their data). Cue: "one pass", or elements that carry data, point to the partition; a small range of plain values allows counting.</p>`
  }
};
