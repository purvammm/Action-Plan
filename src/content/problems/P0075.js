export default {
  id: "P0075",
  source: "LeetCode 75",
  site: "leetcode",
  num: 75,
  title: "Sort Colors",
  url: "https://leetcode.com/problems/sort-colors/",
  difficulty: "Medium",
  tier: 1,
  minutes: 25,
  patterns: ["two-pointers", "array-inplace"],
  module: "m06",
  seenInGuide: true,

  contract: `<p>You get an array <code>nums</code> whose values are all 0, 1 or 2 (the three colours red, white and blue). Rearrange it <b>in place</b> so that every 0 comes first, then every 1, then every 2. Do not use a library sort. The method returns nothing; the tests check the array after the call.</p>`,
  clarify: [
    { q: "May I call Arrays.sort?", a: "No, the problem asks you to sort without the library. Writing your own counting pass is allowed." },
    { q: "Is a two-pass solution acceptable?", a: "For correctness, yes: count the 0s, 1s and 2s, then overwrite the array. The follow-up asks for a single pass with O(1) extra space, which is the Dutch national flag partition." },
    { q: "Can other values appear?", a: "No. Every value is 0, 1 or 2." },
    { q: "Does the order of equal values matter?", a: "No. Equal values cannot be told apart, so there is nothing to keep stable." }
  ],
  constraints: `<p>1 ≤ n ≤ 300 · every <code>nums[i]</code> is 0, 1 or 2</p>`,
  target: `<p>With n ≤ 300 any sort is fast enough, even an O(n²) one, so the constraint is not the challenge. The real target is the follow-up: one pass over the array and O(1) extra space, which needs an invariant that places every value as soon as it is read.</p>`,
  handExample: {
    input: "nums = [1, 2, 0, 1]",
    answer: "[0, 1, 1, 2]",
    accept: ["[0, 1, 1, 2]", "[0,1,1,2]", "0 1 1 2", "0,1,1,2"],
    explain: `<p>One 0, two 1s and one 2, in that order. The method changes <code>nums</code> itself; this is the array after the call.</p>`
  },
  six: {
    contract: "Rearrange 0s, 1s and 2s in place into all 0s, then all 1s, then all 2s; no library sort; the method returns nothing.",
    constraints: "n ≤ 300, so speed is not the issue; the follow-up wants one pass and O(1) extra space.",
    example: "[1, 2, 0, 1] → [0, 1, 1, 2].",
    brute: "Count the three values in one pass, then overwrite the array in a second: O(n) time and O(1) space, but two passes.",
    bottleneck: "The second pass. Putting each value into its final region as soon as it is read, with three indices marking the region borders, removes it.",
    invariant: "nums[0..low) are 0, nums[low..mid) are 1, nums[mid..high] are unexamined and nums(high..] are 2. It breaks if mid moves past a value swapped in from high, because that value has not been examined."
  },
  hints: {
    h1: `<p>Picture the array as four regions: finished 0s, finished 1s, values not yet examined, and finished 2s. Which three indices mark the borders between them?</p>`,
    h2: `<p>Keep <code>low</code>, <code>mid</code> and <code>high</code> so that <code>nums[0..low)</code> are 0, <code>nums[low..mid)</code> are 1, <code>nums[mid..high]</code> are unexamined and <code>nums(high..]</code> are 2. Look at <code>nums[mid]</code>: for each of the three values, which swap and which index moves keep all four regions correct?</p>`,
    idea: `<p>While <code>mid ≤ high</code>: a 0 swaps with <code>nums[low]</code> and both <code>low</code> and <code>mid</code> move up; a 1 just moves <code>mid</code> up; a 2 swaps with <code>nums[high]</code> and only <code>high</code> moves down, because the value that came back from the unexamined region still has to be looked at.</p>`
  },
  steps: [
    { label: "Name the four regions", html: `<p>Write the invariant above the loop before any code: zeros in <code>[0, low)</code>, ones in <code>[low, mid)</code>, unexamined values in <code>[mid, high]</code>, twos in <code>(high, n)</code>. Start with <code>low = mid = 0</code> and <code>high = n − 1</code>: everything is unexamined.</p>` },
    { label: "Examine the first unknown value", html: `<p>Look at <code>nums[mid]</code>. A 1 is already where it belongs, at the end of the 1-region, so <code>mid++</code>.</p>` },
    { label: "Swap a 0 left and a 2 right", html: `<p>For a 0, swap it with <code>nums[low]</code>, the first 1, then <code>low++</code> and <code>mid++</code>. For a 2, swap it with <code>nums[high]</code>, then <code>high--</code>, and leave <code>mid</code> where it is.</p>` },
    { label: "Stop when nothing is unexamined", html: `<p>The loop runs while <code>mid ≤ high</code>. When <code>mid</code> passes <code>high</code>, the unexamined region is empty and the three finished regions cover the array.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> 0 ≤ low ≤ mid ≤ high + 1 ≤ n; <code>nums[0..low)</code> are all 0, <code>nums[low..mid)</code> are all 1, <code>nums(high..n − 1]</code> are all 2; and the array holds the same values as the input.</p>
<p><b>Initialisation.</b> With low = mid = 0 and high = n − 1, the three finished regions are empty, so the claim holds.</p>
<p><b>Maintenance.</b> Let v = <code>nums[mid]</code>. If v = 1, moving mid up adds it to the 1-region. If v = 0 and low &lt; mid, then <code>nums[low]</code> is the first 1 of the 1-region; after the swap the 0 sits at low and that 1 sits at mid, the new end of the 1-region, so moving both low and mid up keeps both regions correct. If v = 0 and low = mid, the swap changes nothing and both borders move past the 0. If v = 2, the swap puts it at high and moving high down adds it to the 2-region; the value now at mid came from the unexamined region, so mid stays and it is examined next. Swaps never change which values the array holds.</p>
<p><b>Termination.</b> Every iteration either moves mid up or high down, so the unexamined region <code>[mid, high]</code> shrinks by one each time and the loop ends after exactly n iterations. Then mid = high + 1, so the array is 0s, then 1s, then 2s.</p>`,
  complexity: `<p><b>Time:</b> each iteration shrinks the unexamined region by one, so there are exactly n iterations of O(1) work: a single pass, O(n).</p>
<p><b>Space:</b> three indices and a temporary for the swap, O(1). The counting version is also O(n) and O(1) but reads the array twice; <code>Arrays.sort</code> would be O(n log n) and is not allowed here.</p>`,
  traceNote: `<p>The <b>nums</b> column shows the array before the action of that row. When a 2 is swapped to the back, <code>mid</code> does not move, and the next row examines the value that came back from the end.</p>`,
  wrong: [
    {
      id: "w1", label: "Moving mid after a swap with high", defect: "invariant",
      find: "else swap(nums, mid, high--);                       // a 2 goes right; examine what came back",
      replace: "else swap(nums, mid++, high--);",
      why: `<p>The value swapped in from <code>high</code> comes from the unexamined region; it can be a 0 or a 2. Moving <code>mid</code> past it adds it to the 1-region without looking at it, so the invariant fails and that value stays in the wrong place.</p>`,
      test: { a: [[2, 1, 2]], e: [1, 2, 2] }, stress: true
    },
    {
      id: "w2", label: "Stopping one value early", defect: "off-by-one",
      find: "while (mid <= high) {", replace: "while (mid < high) {",
      why: `<p><code>[mid, high]</code> is inclusive, so when <code>mid == high</code> one value is still unexamined. Stopping there leaves it unplaced, for example a 0 at the end of the array.</p>`,
      test: { a: [[1, 0]], e: [0, 1] }
    },
    {
      id: "w3", label: "Re-examining after a swap with low", defect: "invariant",
      find: "if (nums[mid] == 0) swap(nums, low++, mid++);       // a 0 joins the left region",
      replace: "if (nums[mid] == 0) swap(nums, low++, mid);",
      why: `<p>The value that comes from <code>low</code> has already been examined: it is a 1, or the same 0 when <code>low == mid</code>. Keeping <code>mid</code> still lets <code>low</code> overtake it, so "zeros before low, ones from low to mid" no longer describes the array, and here <code>low</code> runs off the end.</p>`,
      test: { a: [[0]], e: [0] }
    }
  ],
  variations: [
    `<p><b>Three-way partition in quicksort:</b> the same four regions with "less than the pivot", "equal" and "greater". Keys equal to the pivot are never recursed into, which keeps quicksort fast on arrays with many duplicates.</p>`,
    `<p><b>Move Zeroes (LeetCode 283):</b> two regions instead of three, and the order of the non-zero values must be kept, so a read index and a write index replace the swaps from both ends.</p>`,
    `<p><b>Sort Array By Parity (LeetCode 905):</b> two regions, even and odd, with one pointer at each end.</p>`,
    `<p><b>More than three values:</b> counting in two passes is O(n + k) for k distinct values; the one-pass partition does not extend neatly beyond three regions.</p>`
  ],
  explain: `<p>"I noted the restrictions first: in place, no library sort, and the follow-up asks for one pass with constant space. Counting the three values and rewriting the array works, but it takes two passes. Instead I keep four regions with three indices: zeros before low, ones from low up to mid, unexamined values from mid to high, and twos after high. I look at nums[mid]. A one is already in place, so mid moves on. A zero is swapped with the first one at low, and both low and mid move on, because what comes back from low is a one I've already seen. A two is swapped with the value at high and high moves back, but mid stays, because the value that came back hasn't been examined yet. Each step shrinks the unexamined region by one, so it's one pass, O(n), with O(1) space. I'd test one element, two elements like 1 then 0, all one value, and an array where a 2 is swapped with another 2."</p>`,
  followups: [
    { q: "Why does mid move after a swap with low but not after a swap with high?", a: "The value that comes from low belongs to the 1-region (or is the same 0 when low equals mid), so it has already been examined. The value that comes from high comes from the unexamined region, so it must be examined before mid moves past it." },
    { q: "How does this partition help quicksort?", a: "Three-way partitioning puts every key equal to the pivot in the middle region, which is never sorted again. With many duplicate keys, a two-way partition keeps recursing into runs of equal keys and can degrade towards O(n²); three-way partitioning avoids that." }
  ],
  insight: {
    trigger: "Group an array with three distinct keys in one pass and O(1) extra space.",
    technique: "The Dutch national flag partition: three indices bounding four regions.",
    invariant: "[0, low) zeros, [low, mid) ones, [mid, high] unexamined, (high, n) twos.",
    trap: "Moving mid after swapping with high, and looping while mid < high instead of mid ≤ high."
  },
  related: ["P0283", "P0905", "P0215", "P0912"]
};
