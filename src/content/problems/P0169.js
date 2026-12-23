export default {
  id: "P0169",
  source: "LeetCode 169",
  site: "leetcode",
  num: 169,
  title: "Majority Element",
  url: "https://leetcode.com/problems/majority-element/",
  difficulty: "Easy",
  tier: 1,
  minutes: 20,
  patterns: ["hashing"],
  module: "m05",

  contract: `<p>You get an integer array <code>nums</code> of length n. One value, the <b>majority element</b>, occurs more than ⌊n/2⌋ times, and the input is promised to contain one. Return that value.</p>`,
  clarify: [
    { q: "Is a majority element always present?", a: "Yes. That promise is what lets a single voting pass return its candidate without checking it. Without the promise you would count the candidate in a second pass." },
    { q: "Does \"more than half\" mean strictly more than ⌊n/2⌋?", a: "Yes. For n = 4 the majority needs at least 3 copies; a value that fills exactly half the array does not qualify." },
    { q: "How large can the values be?", a: "Anywhere in −10⁹ to 10⁹, so an array indexed by value is out of the question. A HashMap works, and so does the voting pass, which never looks at the size of a value." },
    { q: "Is extra memory allowed?", a: "For a first answer, yes. The follow-up asks for O(n) time with O(1) extra space, which rules out the map and an in-place sort of the input." }
  ],
  constraints: `<p>1 ≤ n ≤ 5·10⁴ · −10⁹ ≤ <code>nums[i]</code> ≤ 10⁹ · a majority element always exists</p>`,
  target: `<p>With n = 5·10⁴, counting every value from scratch is O(n²): about 1.25·10⁹ comparisons when the majority sits at the end, which is too slow. Sorting is O(n log n) and a HashMap of counts is O(n) time with O(n) space; both pass. The follow-up target is O(n) time and O(1) extra space.</p>`,
  handExample: {
    input: "nums = [6, 1, 6, 2, 6]",
    answer: "6",
    accept: ["6"],
    explain: `<p>6 occurs three times. That is more than ⌊5/2⌋ = 2, so 6 is the majority. 1 and 2 occur once each.</p>`
  },
  six: {
    contract: "Return the value that occurs more than ⌊n/2⌋ times; the input always has one.",
    constraints: "n ≤ 5·10⁴ and values in ±10⁹, so no counting array by value; aim for O(n) time, and O(1) extra space for the follow-up.",
    example: "[6, 1, 6, 2, 6] → 6 (three copies out of five).",
    brute: "For each element, count its copies with a second loop and return the first value seen more than n/2 times: O(n²) time, O(1) space.",
    bottleneck: "The inner loop recounts values it has counted before. A HashMap of counts removes the rescans but costs O(n) space; cancelling pairs of different values removes the map as well.",
    invariant: "After each prefix, the prefix splits into `votes` unpaired copies of the candidate plus pairs of two different values. It breaks if you replace the candidate on every mismatch instead of cancelling one vote."
  },
  hints: {
    h1: `<p>Imagine crossing out two <i>different</i> values at a time, for as long as you can. One value fills more than half of the array. What can be left over at the end?</p>`,
    h2: `<p>Scan once with two variables: a <code>candidate</code> and a count of its unpaired copies, <code>votes</code>. A copy of the candidate adds a vote; any other value cancels one. Decide what must happen when <code>votes</code> is 0.</p>`,
    idea: `<p>Boyer–Moore voting. When <code>votes == 0</code>, make the current element the candidate. Then add 1 if the element equals the candidate and subtract 1 otherwise. Every cancellation removes two different values, so it removes at most one copy of the majority, and the majority has too many copies to lose them all. Return the candidate.</p>`
  },
  steps: [
    { label: "Set up the vote", html: `<p>Keep <code>candidate</code> and <code>votes</code>, where <code>votes</code> is the number of copies of the candidate that nothing has cancelled yet. Start with <code>votes = 0</code>.</p>` },
    { label: "Start a new block when the votes run out", html: `<p>If <code>votes</code> is 0, every element read so far has been cancelled in pairs, so the current element becomes the new candidate.</p>` },
    { label: "Vote or cancel", html: `<p>If the element equals the candidate, <code>votes++</code>; otherwise <code>votes--</code>, which pairs this element with one earlier copy of the candidate. Never switch the candidate while <code>votes</code> is positive.</p>` },
    { label: "Return the survivor", html: `<p>After the loop the candidate is the majority. The promise means no second pass is needed; if the input might have no majority, count the candidate once more and check that it passes n/2.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After reading <code>nums[0..i)</code>, those i elements can be split into <code>votes</code> unpaired copies of <code>candidate</code> and (i − <code>votes</code>)/2 disjoint pairs, where the two values in each pair differ.</p>
<p><b>Initialisation.</b> Before the loop nothing has been read: <code>votes = 0</code> and there are no pairs.</p>
<p><b>Maintenance.</b> Let x = <code>nums[i]</code>. If <code>votes</code> is 0, nothing is unpaired; x becomes the candidate and the only unpaired element (<code>votes</code> becomes 1). If <code>votes</code> &gt; 0 and x equals the candidate, x joins the unpaired copies. If <code>votes</code> &gt; 0 and x differs, pair x with one unpaired copy of the candidate: the pair holds two different values, and <code>votes</code> drops by 1. In every case the split exists for <code>nums[0..i + 1)</code>.</p>
<p><b>Termination.</b> Let m be the majority, with c &gt; n/2 copies. A pair holds at most one copy of m, and there are (n − <code>votes</code>)/2 ≤ n/2 pairs, so at most n/2 copies of m are paired. Since c &gt; n/2, at least one copy of m is unpaired. Every unpaired element equals <code>candidate</code>, so <code>candidate</code> = m.</p>`,
  complexity: `<p><b>Time:</b> one pass of n iterations, each one comparison and one addition, so O(n). There are no collection calls at all.</p>
<p><b>Space:</b> two <code>int</code> variables, O(1). For comparison, the HashMap version is O(n) expected time but stores up to n/2 + 1 distinct boxed keys (roughly 50 bytes per entry), and <code>Arrays.sort</code> followed by <code>nums[n / 2]</code> takes O(n log n) time and changes the input.</p>`,
  traceNote: `<p>The candidate is 4 for the first four elements even though 4 is not the majority. Watch <b>cancelled pairs</b>: each pair removes at most one 5, and there are too many 5s for every copy to be paired.</p>`,
  wrong: [
    {
      id: "w1", label: "Never replacing the candidate", defect: "invariant",
      find: "            if (votes == 0) candidate = nums[i];            // nothing unpaired: start a new block\n",
      replace: "",
      why: `<p>Without the reset, <code>votes</code> goes negative and the candidate stays <code>nums[0]</code> for ever. A negative vote count has no meaning in the invariant: once every copy of the candidate is cancelled, the next element must start a new block.</p>`,
      test: { a: [[1, 2, 2]], e: 2 }
    },
    {
      id: "w2", label: "Following the latest run", defect: "invariant",
      find: "            votes += nums[i] == candidate ? 1 : -1;         // a different value cancels one copy",
      replace: "            if (nums[i] == candidate) votes++; else { candidate = nums[i]; votes = 1; }   // switches on every mismatch",
      why: `<p>Switching to the new value on every mismatch throws away all the unpaired copies of the old candidate at once, instead of cancelling one. The code then returns the value of the last run of equal elements, which need not be the majority.</p>`,
      test: { a: [[1, 1, 2]], e: 1 }, stress: true
    },
    {
      id: "w3", label: "Stopping at half", defect: "off-by-one",
      code: "import java.util.*;\n\nclass Solution {\n    public int majorityElement(int[] nums) {\n        Map<Integer, Integer> count = new HashMap<>();\n        for (int x : nums) {\n            int c = count.merge(x, 1, Integer::sum);\n            if (c >= nums.length / 2) return x;          // \"at least half\"\n        }\n        return -1;\n    }\n}\n",
      why: `<p>The majority needs <i>more than</i> ⌊n/2⌋ copies. With <code>&gt;=</code> the map returns the first value that reaches ⌊n/2⌋, and for odd n that can be a value with a single copy.</p>`,
      test: { a: [[2, 1, 1]], e: 1 }
    },
    {
      id: "w4", label: "Counting each value from scratch", defect: "too-slow",
      code: "class Solution {\n    public int majorityElement(int[] nums) {\n        int n = nums.length;\n        for (int i = 0; i < n; i++) {\n            int copies = 0;\n            for (int j = 0; j < n; j++) if (nums[j] == nums[i]) copies++;\n            if (copies > n / 2) return nums[i];\n        }\n        return -1;\n    }\n}\n",
      why: `<p>Correct but O(n²). When the first half of the array holds different values, each of them is counted over all n elements before the majority is reached: about 1.25·10⁹ comparisons for n = 5·10⁴.</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Majority Element II (LeetCode 229):</b> find every value that occurs more than ⌊n/3⌋ times. At most two can exist, so keep two candidates with two vote counts; a value that matches neither cancels one vote from each. No promise is given, so a second pass must count both candidates.</p>`,
    `<p><b>No promise of a majority:</b> run the vote, then count the candidate in a second pass and report "none" if it does not pass n/2. Still O(n) time and O(1) space.</p>`,
    `<p><b>Sorting instead:</b> after <code>Arrays.sort(nums)</code>, the middle element <code>nums[n / 2]</code> is always the majority, because a block of more than n/2 equal values must cover the middle index. O(n log n) time.</p>`,
    `<p><b>A stream of votes:</b> Rail Saathi counts which train a passenger survey names most often. The voting pass reads each answer once and keeps two numbers, so it runs on a stream; checking the result needs a second read or a separate count.</p>`
  ],
  explain: `<p>"First I checked the promise: one value occurs more than half the time, and it always exists. A HashMap of counts would solve it in linear time, but the follow-up asks for constant space, so I use Boyer–Moore voting. I keep a candidate and a vote count. When the count is zero, the current element becomes the candidate; a matching element adds a vote and a different one cancels a vote. Why it works: each cancellation pairs two different values, so a pair contains at most one copy of the majority. There are at most n over two pairs, and the majority has more copies than that, so at least one copy is never cancelled, and every uncancelled element is the candidate. That's one pass, O(n) time and two integers of space. I'd test a single element, an alternating array like 5, 6, 5, and an array where the candidate is wrong in the middle and right at the end."</p>`,
  followups: [
    { q: "What changes if a majority is not guaranteed?", a: "The vote still returns the only possible majority, but it may be a value that is not one. Count the candidate in a second pass and accept it only if its count is more than n/2." },
    { q: "Can you find all values that occur more than n/3 times?", a: "At most two exist. Keep two candidates with their own vote counts; when a value matches neither and both counts are positive, decrement both. Then verify both candidates with a counting pass (LeetCode 229)." }
  ],
  insight: {
    trigger: "One value fills more than half the array, and the follow-up asks for O(1) extra space.",
    technique: "Boyer–Moore voting: a candidate and a vote count, with different values cancelling in pairs.",
    invariant: "The prefix read so far is `votes` copies of the candidate plus pairs of two different values.",
    trap: "Switching the candidate on every mismatch tracks the latest run, not the majority; without the promise you need a second counting pass."
  },
  related: ["P0229", "P0347", "P0560"]
};
