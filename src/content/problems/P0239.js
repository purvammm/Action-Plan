export default {
  id: "P0239",
  source: "LeetCode 239",
  site: "leetcode",
  num: 239,
  title: "Sliding Window Maximum",
  url: "https://leetcode.com/problems/sliding-window-maximum/",
  difficulty: "Hard",
  tier: 2,
  minutes: 35,
  patterns: ["monotonic-deque", "sliding-window"],
  module: "m11",
  seenInGuide: true,

  contract: `<p>You get an integer array <code>nums</code> and a window size <code>k</code>. A window of <code>k</code> consecutive elements starts at the left end and moves one position to the right at a time until it reaches the right end. Return an array with the maximum of each window, in order: <code>n − k + 1</code> values.</p>`,
  clarify: [
    { q: "Can k be 1, or equal to n?", a: "Both. With k = 1 the answer is the array itself; with k = n it is a single value, the maximum of everything." },
    { q: "Can values repeat or be negative?", a: "Yes, values are between −10⁴ and 10⁴ and may repeat. Initialise any running maximum with Integer.MIN_VALUE or a real element, never with 0." },
    { q: "How many values do you want back?", a: "One per window: n − k + 1 values." },
    { q: "Do you want the maxima or their positions?", a: "The maxima. The fast method stores positions internally anyway, because it must know when an element leaves the window." }
  ],
  constraints: `<p>1 ≤ <code>nums.length</code> ≤ 10⁵ · −10⁴ ≤ <code>nums[i]</code> ≤ 10⁴ · 1 ≤ <code>k</code> ≤ <code>nums.length</code></p>`,
  target: `<p>Scanning each window costs k × (n − k + 1), which is about 2.5·10⁹ steps for n = 10⁵ and k = 5·10⁴. A heap of the window is O(log k) per step only if old elements are deleted lazily; <code>PriorityQueue.remove(Object)</code> is a linear search, which brings back O(n·k). The target is O(n log n) or better; the monotonic deque is O(n) with O(k) extra space.</p>`,
  handExample: {
    input: "nums = [6, 2, 4, 1, 3], k = 3",
    answer: "[6, 4, 4]",
    accept: ["[6, 4, 4]", "6, 4, 4", "6 4 4"],
    explain: `<p>The windows are [6, 2, 4], [2, 4, 1] and [4, 1, 3], with maxima 6, 4 and 4. When the 6 leaves, the 4 takes over: it is the largest value that arrived after the 6. The 2 could never be a maximum again once the larger and newer 4 arrived.</p>`
  },
  six: {
    contract: "The maximum of every window of k consecutive elements, left to right: n − k + 1 values.",
    constraints: "n ≤ 10⁵, any k from 1 to n, values may be negative and repeat: O(n) or O(n log n).",
    example: "[6, 2, 4, 1, 3], k = 3 → [6, 4, 4]; [5, 3, 4, 1, 2, 6], k = 3 → [5, 4, 4, 6].",
    brute: "Scan each window for its maximum: O(n·k) time, up to 2.5·10⁹ steps, O(1) extra space.",
    bottleneck: "Each scan rereads k − 1 elements that the previous window already saw. An element that has a larger or equal element after it inside the window can never be a maximum again, so it can be thrown away for good.",
    invariant: "The deque holds the window's indices whose values are greater than every later value, so values fall from front to back and the front is the maximum. It breaks if the expired front is removed a step late, or if only one dominated element is removed from the back."
  },
  hints: {
    h1: `<p>When a new element arrives and it is larger than some older elements still in the window, can those older elements ever be the maximum of a later window?</p>`,
    h2: `<p>Keep only the elements that could still become a maximum: those with nothing larger or equal after them in the window. In what order are their values? Store indices rather than values, so that you can tell when an element leaves the window.</p>`,
    idea: `<p>Use an <code>ArrayDeque</code> of indices with values falling from front to back. For each <code>i</code>: pop from the back while <code>nums[back] &lt;= nums[i]</code>, then add <code>i</code> at the back; if the front index is <code>&lt;= i − k</code>, it has left the window, so remove it; once <code>i &gt;= k − 1</code>, the front is the window's maximum.</p>`
  },
  steps: [
    { label: "Store candidate indices in a deque", html: `<p>An <code>ArrayDeque&lt;Integer&gt;</code> of indices, used at both ends: the front holds the oldest candidate and the current maximum, the back the newest.</p>` },
    { label: "Drop dominated elements from the back", html: `<p>Before adding <code>i</code>, remove every back index whose value is <code>&lt;= nums[i]</code>. Each such element is older and no larger, and every future window that contains it also contains <code>i</code>, so it can never be a maximum again. Then add <code>i</code> at the back.</p>` },
    { label: "Drop the expired element from the front", html: `<p>The window ending at <code>i</code> covers <code>i − k + 1</code> to <code>i</code>. If the front index is <code>i − k</code> or less, remove it. Only index <code>i − k</code> leaves at each step, so one check is enough.</p>` },
    { label: "Record the front", html: `<p>From <code>i = k − 1</code> on, every step completes a window: write <code>nums[front]</code> to <code>result[i − k + 1]</code>.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> After step <code>i</code>, the deque holds, in increasing index order, exactly the indices <code>j</code> of the window <code>(i − k, i]</code> with <code>nums[j]</code> greater than every value after <code>j</code> up to <code>i</code>. Their values therefore strictly fall from front to back.</p>
<p><b>Maintenance.</b> When <code>i</code> arrives, an index <code>j</code> keeps its place only if <code>nums[j] &gt; nums[i]</code>. Those that fail are exactly the ones at the back with <code>nums[j] ≤ nums[i]</code>: since values fall from front to back, they form a block at the back, and the <code>while</code> loop removes that whole block, stopping at the first larger value. Then <code>i</code> joins (nothing comes after it). Finally, the only index that can have left the window is <code>i − k</code>, and if it is still in the deque it must be at the front, so the single front check restores the window condition.</p>
<p><b>The front is the maximum.</b> Let M be the window's maximum and <code>j*</code> its last position in the window. Every later value in the window is smaller than M, so <code>j*</code> is in the deque. Any index before it in the deque would need a value greater than M, which is impossible, so <code>j*</code> is the front and <code>nums[front] = M</code>.</p>
<p><b>Why dropping is safe.</b> If <code>j &lt; i</code> and <code>nums[j] ≤ nums[i]</code>, every window that contains <code>j</code> and is not yet finished also contains <code>i</code>, so <code>j</code> is never needed as the maximum.</p>`,
  complexity: `<p><b>Time:</b> every index is added once and removed at most once, from the back or from the front, so all the <code>while</code> iterations together cost at most n over the whole run. <code>offerLast</code>, <code>pollLast</code>, <code>peekFirst</code> and <code>pollFirst</code> on an <code>ArrayDeque</code> are O(1) (amortised for adding). Total O(n), independent of k.</p>
<p><b>Space:</b> the deque holds at most k indices (only window positions), so O(k), plus the n − k + 1 results. The indices are boxed <code>Integer</code>s; a plain <code>int[]</code> of size n with head and tail pointers works as the deque without boxing.</p>`,
  traceNote: `<p>Each row is one step, after both ends of the deque have been updated. At step 2 the 4 removes the 3 from the back, since the 3 can never be a maximum again. At step 3 the 5 at index 0 leaves the window and is removed from the front, so the 4 takes over. At step 5 the 6 clears the whole deque from the back.</p>`,
  wrong: [
    {
      id: "w1", label: "Removing the expired maximum one step late", defect: "off-by-one",
      find: "            if (window.peekFirst() <= i - k) window.pollFirst();                                // it has left the window",
      replace: "            if (window.peekFirst() < i - k) window.pollFirst();                                 // one step too late",
      why: `<p>The window ending at <code>i</code> starts at <code>i − k + 1</code>, so index <code>i − k</code> is already outside it. With <code>&lt;</code>, the old maximum survives one extra step: in [3, 1, 1] with k = 2, the second window [1, 1] reports 3. Write down the window's first index and compare against it.</p>`,
      test: { a: [[3, 1, 1], 2], e: [3, 1] }
    },
    {
      id: "w2", label: "Removing at most one smaller element from the back", defect: "invariant",
      find: "            while (!window.isEmpty() && nums[window.peekLast()] <= nums[i]) window.pollLast();   // never a maximum again",
      replace: "            if (!window.isEmpty() && nums[window.peekLast()] <= nums[i]) window.pollLast();      // removes at most one",
      why: `<p>A large new element can make many older elements useless at once. With <code>if</code>, the 3 in [2, 1, 3] removes only the 1, so the deque reads 2, 3: values no longer fall from front to back, and the front 2 is reported as the maximum instead of 3.</p>`,
      test: { a: [[2, 1, 3], 3], e: [3] }, stress: true
    },
    {
      id: "w3", label: "A PriorityQueue with remove(Object)", defect: "too-slow",
      code: "import java.util.*;\n\nclass Solution {\n    public int[] maxSlidingWindow(int[] nums, int k) {\n        PriorityQueue<Integer> heap = new PriorityQueue<>(Comparator.reverseOrder());   // largest on top\n        int[] result = new int[nums.length - k + 1];\n        for (int i = 0; i < nums.length; i++) {\n            heap.offer(nums[i]);\n            if (i >= k) heap.remove(nums[i - k]);        // a linear search through the heap\n            if (i >= k - 1) result[i - k + 1] = heap.peek();\n        }\n        return result;\n    }\n}\n",
      why: `<p>The heap gives the maximum in O(1), but <code>PriorityQueue.remove(Object)</code> has to find the element first, and a heap is not sorted, so it searches the array linearly: O(k) per step. With slowly rising values the oldest, smallest values sit near the end of the heap's array, and n = 10⁵, k = 5·10⁴ means billions of comparisons. Lazy deletion (store indices and discard expired tops when they surface) fixes the heap at O(n log n); the deque is O(n).</p>`,
      perf: 2
    }
  ],
  variations: [
    `<p><b>Sliding window minimum:</b> flip the comparison so the deque holds rising values; the front is then the minimum.</p>`,
    `<p><b>Longest Continuous Subarray With Absolute Diff Less Than or Equal to Limit (LeetCode 1438):</b> a variable-size window with two deques, one for the maximum and one for the minimum; move the left end while max − min exceeds the limit, and drop a deque's front when its index falls out.</p>`,
    `<p><b>Jump Game VI (LeetCode 1696):</b> <code>dp[i] = nums[i] + max(dp[i − k .. i − 1])</code>. A monotonic deque over the <code>dp</code> values gives each window maximum in amortised O(1), so the DP runs in O(n) instead of O(n·k): a first example of a DP optimisation.</p>`,
    `<p><b>Without a deque:</b> cut the array into blocks of k and precompute, inside each block, maxima from the left and from the right. A window covers the end of one block and the start of the next, so its maximum is the larger of two precomputed values: O(n) time and O(n) space.</p>`
  ],
  explain: `<p>"The brute force rescans each window, which is n times k, up to two and a half billion steps. The observation is that when a new element arrives, every older element that isn't larger can never be the maximum again, because it will leave before the new one does. So I keep a deque of indices of the elements that can still win, and their values fall from front to back. For each new index I pop from the back while the back value is less than or equal to the new value, then push the new index. Then, if the front index has slid out of the window, which means it's at most i minus k, I pop it from the front. Once the first window is complete, the front is the maximum. Each index goes in once and comes out once, so it's O(n) time and O(k) extra space. I store indices, not values, so I know when the front expires. I'd test k equal to one, k equal to n, equal values, and a falling array where the maximum expires at every step."</p>`,
  followups: [
    { q: "Why not a PriorityQueue?", a: "It works with lazy deletion: store (value, index), and before reading the top, discard tops whose index has left the window. That is O(n log n). Calling remove(Object) to delete the old element instead is a linear search, which makes it O(n·k)." },
    { q: "What changes if you need both the maximum and the minimum of each window?", a: "Keep two deques, one with falling values for the maximum and one with rising values for the minimum, and update both at every step. Still O(n) in total." }
  ],
  insight: {
    trigger: "The maximum or minimum of every window as it slides, or of a range whose two ends only move forward.",
    technique: "A monotonic deque of indices: pop dominated values from the back, pop expired indices from the front, read the answer at the front.",
    invariant: "The deque holds the window's indices whose values beat everything after them, so values fall from front to back and the front is the maximum.",
    trap: "Removing the expired front a step late (< instead of <=), if instead of while at the back, and PriorityQueue.remove(Object), which is linear."
  },
  related: ["P1438", "P0862", "P0076", "P0155"]
};
