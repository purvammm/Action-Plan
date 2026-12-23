// widgets.js · the catalogue of prediction-first visualisers (section A8) and their engines.
// A lesson's "trace" block names a widget and an engine and gives an input in the format below.
// Every engine is a JavaScript step generator that mirrors a tested Java method line for line;
// tools/verify-widgets.mjs compares engine states with traces recorded from the Java versions.
export const widgets = [
  { id: "array", name: "Array and pointer stepper", engines: [
    { id: "pair-sum-sorted", input: "{ nums: int[] sorted, target: int }", desc: "Opposite-end pointers for a pair sum (LeetCode 167)." },
    { id: "container", input: "{ height: int[] }", desc: "Container with most water: move the shorter side (11)." },
    { id: "read-write", input: "{ nums: int[] }", desc: "Move zeroes with a read index and a write index (283)." },
    { id: "dedupe-sorted", input: "{ nums: int[] sorted }", desc: "Remove duplicates in place with read and write indices (26)." },
    { id: "dutch-flag", input: "{ nums: int[] of 0, 1, 2 }", desc: "Three-region partition with low, mid and high (75)." },
    { id: "trap-two-pointers", input: "{ height: int[] }", desc: "Trapping rain water with two pointers and running maxima (42)." },
    { id: "fixed-window", input: "{ nums: int[], k: int }", desc: "Maximum sum of a window of size k with a running sum (643)." },
    { id: "longest-distinct", input: "{ s: string }", desc: "Longest substring without repeating characters: expand, then shrink (3)." },
    { id: "shortest-sum", input: "{ nums: int[] positive, target: int }", desc: "Minimum size subarray sum: shortest valid window (209)." },
    { id: "prefix-count", input: "{ nums: int[], k: int }", desc: "Prefix sums with a map from sum to count; query before insert (560)." },
    { id: "difference-array", input: "{ n: int, updates: [[l, r, delta], ...] }", desc: "Range updates with a difference array, then a prefix sum." }
  ] },
  { id: "binary-search", name: "Binary search lab", engines: [
    { id: "lower-bound", input: "{ nums: int[] sorted, target: int }", desc: "First index with nums[i] >= target on the half-open interval [lo, hi)." },
    { id: "closed-search", input: "{ nums: int[] sorted, target: int }", desc: "Classic search on the closed interval [lo, hi] (704)." },
    { id: "first-last", input: "{ nums: int[] sorted, target: int, first: boolean }", desc: "First or last occurrence, recording matches and continuing (34)." },
    { id: "midpoint-bug", input: "{ nums: int[] sorted, target: int }", desc: "Replays the learner's line int mid = left = (right - left) / 2; until a state repeats (LeetCode 34)." },
    { id: "rotated", input: "{ nums: int[] rotated sorted, target: int }", desc: "Search in a rotated sorted array: which half is sorted? (33)." },
    { id: "on-answer", input: "{ piles: int[], h: int }", desc: "Binary search on the answer with a monotonic predicate (875 Koko Eating Bananas)." }
  ] },
  { id: "recursion", name: "Recursion viewer", engines: [
    { id: "fib", input: "{ n: int (≤ 7), memo: boolean }", desc: "Call stack, recursion tree and memo toggle for Fibonacci." },
    { id: "climb", input: "{ n: int (≤ 7), memo: boolean }", desc: "Climbing stairs recursion (70)." },
    { id: "grid-paths", input: "{ m: int, n: int (m + n ≤ 8), memo: boolean }", desc: "Unique paths recursion and memoisation (62)." },
    { id: "pow", input: "{ x: number, n: int }", desc: "Fast exponentiation by halving (50)." },
    { id: "merge-sort", input: "{ nums: int[] (≤ 8) }", desc: "Merge sort calls and merges with the merge invariant." },
    { id: "subsets", input: "{ nums: int[] (≤ 4) }", desc: "Backtracking decision tree: choose, explore, un-choose (78)." },
    { id: "permutations", input: "{ nums: int[] (≤ 3) }", desc: "Permutations with a used[] array (46)." }
  ] },
  { id: "linked-list", name: "Linked-list pointer board", engines: [
    { id: "reverse", input: "{ list: int[] }", desc: "Iterative reversal with prev, curr and next (206)." },
    { id: "merge", input: "{ a: int[] sorted, b: int[] sorted }", desc: "Merging two sorted lists with a dummy head (21)." },
    { id: "floyd", input: "{ list: int[], pos: int (cycle entry index or -1) }", desc: "Floyd's cycle detection and the second phase that finds the entry (141, 142)." },
    { id: "middle", input: "{ list: int[] }", desc: "Middle node with fast and slow pointers (876)." },
    { id: "remove-nth", input: "{ list: int[], n: int }", desc: "Remove the nth node from the end with a gap of n (19)." }
  ] },
  { id: "stack", name: "Stack, queue and monotonic stack visualiser", engines: [
    { id: "valid-brackets", input: "{ s: string of brackets }", desc: "Bracket matching with a stack (20)." },
    { id: "next-greater", input: "{ nums: int[] }", desc: "Next greater element to the right with a decreasing stack of indices (739-style)." },
    { id: "histogram", input: "{ heights: int[] }", desc: "Largest rectangle in a histogram with an increasing stack (84)." },
    { id: "window-max", input: "{ nums: int[], k: int }", desc: "Sliding window maximum with a decreasing deque of indices (239)." },
    { id: "two-stack-queue", input: "{ ops: string[] e.g. ['push 1', 'pop', 'peek'] }", desc: "A queue from two stacks with amortised transfers (232)." }
  ] },
  { id: "heap", name: "Heap visualiser", engines: [
    { id: "insert", input: "{ values: int[] }", desc: "Min-heap inserts with sift-up, array and tree side by side." },
    { id: "poll", input: "{ heap: int[] (a valid min-heap), times: int }", desc: "Removing the minimum with sift-down." },
    { id: "heapify", input: "{ values: int[] }", desc: "Bottom-up heap construction in O(n)." },
    { id: "lazy-deletion", input: "{ ops: string[] e.g. ['add 5 a', 'add 3 b', 'remove b', 'poll'] }", desc: "PriorityQueue without decrease-key: stale entries are skipped when they reach the top." },
    { id: "top-k", input: "{ nums: int[], k: int }", desc: "Keeping the k largest with a min-heap of size k." }
  ] },
  { id: "hashmap", name: "Java HashMap explorer", engines: [
    { id: "put-get", input: "{ keys: (int | string)[], capacity: int (power of two, default 16) }", desc: "hashCode, the (h ^ h >>> 16) spreading step, bucket index, collisions, resizing at load factor 0.75, and the treeify threshold explained." },
    { id: "integer-cache", input: "{ values: int[] }", desc: "Integer.valueOf caching between -128 and 127, and what == compares." }
  ] },
  { id: "tree", name: "Tree lab", engines: [
    { id: "traversal", input: "{ tree: level-order array with nulls, order: 'pre' | 'in' | 'post' | 'level' }", desc: "Traversals with the explicit stack or queue shown." },
    { id: "returns", input: "{ tree: level-order array, fn: 'height' | 'diameter' | 'balanced' }", desc: "What does this call return? Bottom-up values flow to the parent." },
    { id: "bst-insert", input: "{ values: int[] }", desc: "BST inserts by comparison down the tree." },
    { id: "bst-delete", input: "{ tree: level-order array of a BST, key: int }", desc: "Deletion with the in-order successor." },
    { id: "avl", input: "{ values: int[] }", desc: "AVL inserts with balance factors and rotations." }
  ] },
  { id: "trie-uf", name: "Trie and union-find boards", engines: [
    { id: "trie", input: "{ words: string[], query: string }", desc: "A trie built word by word, then a prefix query." },
    { id: "union-find", input: "{ n: int, unions: [[a, b], ...] }", desc: "Union by size and path compression, shown as a forest." }
  ] },
  { id: "graph", name: "Graph lab", engines: [
    { id: "bfs", input: "{ n: int, edges: [[u, v], ...], directed: boolean, source: int }", desc: "BFS layers and distances." },
    { id: "dfs", input: "{ n: int, edges: [[u, v], ...], directed: boolean, source: int }", desc: "DFS with white, grey and black colours; back edges reveal cycles in directed graphs." },
    { id: "grid-bfs", input: "{ grid: string[] ('.' open, '#' wall, 'S' sources) }", desc: "Multi-source BFS on a grid (994-style)." },
    { id: "kahn", input: "{ n: int, edges: [[u, v], ...] }", desc: "Kahn's algorithm with in-degrees and a queue." },
    { id: "dijkstra", input: "{ n: int, edges: [[u, v, w], ...], directed: boolean, source: int }", desc: "Dijkstra with a PriorityQueue and stale entries." },
    { id: "zero-one-bfs", input: "{ n: int, edges: [[u, v, w in {0,1}], ...], directed: boolean, source: int }", desc: "0-1 BFS with a deque." },
    { id: "bellman-ford", input: "{ n: int, edges: [[u, v, w], ...], source: int, rounds: int }", desc: "Bellman–Ford rounds; round k gives shortest paths with at most k edges." },
    { id: "kruskal", input: "{ n: int, edges: [[u, v, w], ...] }", desc: "Kruskal with union-find." },
    { id: "prim", input: "{ n: int, edges: [[u, v, w], ...], source: int }", desc: "Prim with a heap and lazy deletion." }
  ] },
  { id: "dp", name: "DP table builder", engines: [
    { id: "climb", input: "{ n: int }", desc: "ways[i] = ways[i − 1] + ways[i − 2]." },
    { id: "min-cost-climb", input: "{ cost: int[] }", desc: "Min cost climbing stairs (746)." },
    { id: "house-robber", input: "{ nums: int[] }", desc: "best[i] = max(best[i − 1], best[i − 2] + nums[i]) (198)." },
    { id: "coin-change", input: "{ coins: int[], amount: int }", desc: "Fewest coins, unbounded (322)." },
    { id: "knapsack", input: "{ weights: int[], values: int[], capacity: int }", desc: "0/1 knapsack table, items by capacity." },
    { id: "lcs", input: "{ a: string, b: string }", desc: "Longest common subsequence with arrows and reconstruction (1143)." },
    { id: "edit-distance", input: "{ a: string, b: string }", desc: "Edit distance with insert, delete and replace arrows (72)." },
    { id: "unique-paths", input: "{ grid: int[][] (0 open, 1 blocked) }", desc: "Paths in a grid with obstacles (62, 63)." },
    { id: "min-path-sum", input: "{ grid: int[][] }", desc: "Minimum path sum (64)." },
    { id: "lis", input: "{ nums: int[] }", desc: "O(n²) LIS table, then the tails array of the O(n log n) method (300)." },
    { id: "word-break", input: "{ s: string, dict: string[] }", desc: "can[i]: can the prefix of length i be segmented? (139)." },
    { id: "interval", input: "{ values: int[] }", desc: "Interval DP over lengths for the optimal game score (486, 877)." }
  ] },
  { id: "sorting", name: "Sorting lab", engines: [
    { id: "insertion", input: "{ nums: int[] }", desc: "Insertion sort with its sorted-prefix invariant." },
    { id: "merge", input: "{ nums: int[] }", desc: "Bottom-up view of merge sort with comparison counts." },
    { id: "quick", input: "{ nums: int[] }", desc: "Quicksort with Lomuto partition and the last element as pivot (counts swaps)." },
    { id: "heap", input: "{ nums: int[] }", desc: "Heapsort: heapify, then repeated extraction." },
    { id: "counting", input: "{ nums: int[] with small values }", desc: "Counting sort with prefix counts (stable)." },
    { id: "stability", input: "{ records: [[key, label], ...] }", desc: "Stable versus unstable ordering of records that share a key." }
  ] },
  { id: "range", name: "Range-query visualiser", engines: [
    { id: "segment-tree", input: "{ nums: int[], queries: [['sum', l, r] | ['set', i, v], ...] }", desc: "Node ranges, update paths and query decomposition." },
    { id: "fenwick", input: "{ nums: int[], queries: [['sum', i] | ['add', i, delta], ...] }", desc: "Lowest-set-bit jumps for prefix queries and point updates." },
    { id: "sparse-table", input: "{ nums: int[], queries: [[l, r], ...] }", desc: "Static range minimum with overlapping power-of-two blocks." }
  ] },
  { id: "complexity", name: "Complexity explorer", engines: [
    { id: "calculator", input: "{ n: number }", desc: "Constraints to target complexity, with operation counts." },
    { id: "growth", input: "{ }", desc: "Operation counts for O(log n) to O(2ⁿ), plus recorded Java timings for O(n), O(n log n) and O(n²) at growing n." }
  ] }
];
// Parsons problems, the statement-to-pattern drill and the "lesson from my bug" builder are
// widgets too, but their data lives with the lessons (completion), in drills.js and in the
// learner's own entries.
