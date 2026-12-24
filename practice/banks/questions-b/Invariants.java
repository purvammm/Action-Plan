// Invariants.java · the proofs bank, checked by running: binary search and sliding-window
// invariants tested at every step, Floyd's meeting point for every tail and cycle length up to 60,
// monotonic-stack pop counts, the LIS tails array, a binary counter's amortised cost with its
// potential, two pointers, Kadane, Boyer-Moore, the Dutch national flag, prefix sums with a hash
// map (and the update-order bug), BST validation, two-colouring, reservoir sampling and the
// comparison-sorting lower bound.
// Fixed seeds: every line except the [timing] lines is the same on every run.
// Questions: pr-loop-invariant, pr-floyd-cycle, pr-monotonic-stack, pr-lis, pr-amortised,
// pr-two-pointers, pr-kadane, pr-boyer-moore, pr-dutch-flag, pr-prefix-hashmap, pr-bst-validate,
// pr-bipartite, pr-reservoir, pr-sorting-lower-bound, pr-merge-sort.
// Run: java --source 21 Invariants.java
import java.util.*;

public class Invariants {
    public static void main(String[] args) {
        binarySearch();
        slidingWindow();
        floyd();
        monotonicStack();
        lis();
        amortised();
        twoPointers();
        kadane();
        boyerMoore();
        dutchFlag();
        prefixHashMap();
        bstValidate();
        bipartite();
        reservoir();
        sortingBounds();
    }

    // ------------------------------------------------------------ binary search: first index with a[i] >= x
    static void binarySearch() {
        Random rnd = new Random(151); long checks = 0, broken = 0, wrong = 0; int worstSteps = 0, worstN = 0;
        for (int t = 0; t < 20_000; t++) {
            int n = rnd.nextInt(40); int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = rnd.nextInt(20); Arrays.sort(a);
            int x = rnd.nextInt(22) - 1, lo = 0, hi = n, steps = 0;
            while (lo < hi) {
                for (int i = 0; i < lo; i++) { checks++; if (a[i] >= x) broken++; }        // every index below lo is false
                for (int i = hi; i < n; i++) { checks++; if (a[i] < x) broken++; }        // every index from hi on is true
                int mid = lo + (hi - lo) / 2; steps++;
                if (a[mid] >= x) hi = mid; else lo = mid + 1;
            }
            int lin = 0; while (lin < n && a[lin] < x) lin++;
            if (lin != lo) wrong++;
            if (steps > worstSteps) { worstSteps = steps; worstN = n; }
        }
        System.out.printf("-- binary search, 20 000 sorted arrays of 0..39 values with duplicates: invariant checked %,d times, broken %d; answers differing from a linear scan %d; most steps %d (n = %d, ceil(log2(n + 1)) = %d)%n",
            checks, broken, wrong, worstSteps, worstN, 32 - Integer.numberOfLeadingZeros(worstN));
    }
    // ------------------------------------------------------------ variable window: longest stretch with at most k late trains
    static void slidingWindow() {
        Random rnd = new Random(152); long checks = 0, broken = 0, wrong = 0;
        for (int t = 0; t < 5000; t++) {
            int n = rnd.nextInt(25), k = rnd.nextInt(4); int[] late = new int[n]; for (int i = 0; i < n; i++) late[i] = rnd.nextInt(3) == 0 ? 1 : 0;
            int left = 0, inside = 0, best = 0;
            for (int right = 0; right < n; right++) {
                inside += late[right];
                while (inside > k) inside -= late[left++];
                // invariant: [left, right] is valid, and no window [i, right] with i < left is valid
                checks++; if (count(late, left, right) > k) broken++;
                for (int i = 0; i < left; i++) { checks++; if (count(late, i, right) <= k) broken++; }
                best = Math.max(best, right - left + 1);
            }
            int brute = 0; for (int i = 0; i < n; i++) for (int j = i; j < n; j++) if (count(late, i, j) <= k) brute = Math.max(brute, j - i + 1);
            if (brute != best) wrong++;
        }
        System.out.printf("-- variable window, 5000 random days: invariant checked %,d times, broken %d; answers differing from brute force %d%n", checks, broken, wrong);
    }
    static int count(int[] a, int i, int j) { int c = 0; for (int x = i; x <= j; x++) c += a[x]; return c; }

    // ------------------------------------------------------------ Floyd: tail length mu, cycle length lambda
    static void floyd() {
        int cases = 0, meetOk = 0, startOk = 0;
        for (int mu = 0; mu <= 60; mu++) for (int lambda = 1; lambda <= 60; lambda++) {
            int n = mu + lambda; int[] next = new int[n]; for (int i = 0; i < n - 1; i++) next[i] = i + 1; next[n - 1] = mu;
            int slow = 0, fast = 0, k = 0;
            do { slow = next[slow]; fast = next[next[fast]]; k++; } while (slow != fast);
            int expect = lambda * Math.max(1, (mu + lambda - 1) / lambda);          // smallest positive multiple of lambda that is >= mu
            cases++; if (k == expect) meetOk++;
            int p = 0, steps = 0; while (p != slow) { p = next[p]; slow = next[slow]; steps++; }
            if (p == mu && steps == mu) startOk++;
        }
        System.out.printf("-- Floyd, every tail length 0..60 and cycle length 1..60 (%d lists): first meeting after the smallest positive multiple of lambda that is >= mu in %d; phase 2 reaches the first cycle node after exactly mu steps in %d%n", cases, meetOk, startOk);
        int mu = 3, lambda = 5, n = 8; int[] next = new int[n]; for (int i = 0; i < n - 1; i++) next[i] = i + 1; next[n - 1] = mu;
        int slow = 0, fast = 0, k = 0; do { slow = next[slow]; fast = next[next[fast]]; k++; } while (slow != fast);
        System.out.printf("mu = 3, lambda = 5 (nodes 0..7, 7 -> 3): they meet after %d moves on node %d, which is %d nodes past the cycle start; phase 2 then takes 3 moves to node 3%n", k, slow, slow - mu);
    }

    // ------------------------------------------------------------ monotonic stack: next greater element
    static void monotonicStack() {
        Random rnd = new Random(153); int n = 1_000_000; int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = rnd.nextInt(1_000_000);
        long[] r = nextGreater(a); int[] up = new int[n], down = new int[n]; for (int i = 0; i < n; i++) { up[i] = i; down[i] = n - i; }
        long[] ru = nextGreater(up), rd = nextGreater(down);
        System.out.printf("-- monotonic stack, n = 1 000 000: random pushes %,d pops %,d (largest stack %,d); increasing pops %,d; decreasing pops %,d (largest stack %,d)%n", r[0], r[1], r[2], ru[1], rd[1], rd[2]);
        int agree = 0;
        for (int t = 0; t < 500; t++) {
            int m = rnd.nextInt(30); int[] b = new int[m]; for (int i = 0; i < m; i++) b[i] = rnd.nextInt(10);
            int[] fast = nextGreaterIndex(b), slow = new int[m];
            for (int i = 0; i < m; i++) { slow[i] = -1; for (int j = i + 1; j < m; j++) if (b[j] > b[i]) { slow[i] = j; break; } }
            if (Arrays.equals(fast, slow)) agree++;
        }
        System.out.println("500 random arrays with repeats: stack answers equal the quadratic scan on " + agree);
    }
    static long[] nextGreater(int[] a) {
        int[] st = new int[a.length]; int top = 0; long pushes = 0, pops = 0, largest = 0;
        for (int i = 0; i < a.length; i++) { while (top > 0 && a[st[top - 1]] < a[i]) { top--; pops++; } st[top++] = i; pushes++; largest = Math.max(largest, top); }
        return new long[]{pushes, pops, largest};
    }
    static int[] nextGreaterIndex(int[] a) {
        int[] ans = new int[a.length]; Arrays.fill(ans, -1); ArrayDeque<Integer> st = new ArrayDeque<>();
        for (int i = 0; i < a.length; i++) { while (!st.isEmpty() && a[st.peek()] < a[i]) ans[st.pop()] = i; st.push(i); }
        return ans;
    }

    // ------------------------------------------------------------ LIS with the tails array
    static int lisTails(int[] a, List<String> trace, int[] parentOut, int[] endOut) {
        int[] tails = new int[a.length], tailIdx = new int[a.length]; int len = 0;
        for (int i = 0; i < a.length; i++) {
            int lo = 0, hi = len; while (lo < hi) { int mid = lo + (hi - lo) / 2; if (a[tailIdx[mid]] >= a[i]) hi = mid; else lo = mid + 1; }
            tails[lo] = a[i]; tailIdx[lo] = i; if (parentOut != null) parentOut[i] = lo > 0 ? tailIdx[lo - 1] : -1;
            if (lo == len) len++;
            if (trace != null) trace.add(Arrays.toString(Arrays.copyOf(tails, len)));
        }
        if (endOut != null) endOut[0] = tailIdx[len - 1];
        return len;
    }
    static int lisQuadratic(int[] a) { int n = a.length, best = 0; int[] dp = new int[n]; for (int i = 0; i < n; i++) { dp[i] = 1; for (int j = 0; j < i; j++) if (a[j] < a[i]) dp[i] = Math.max(dp[i], dp[j] + 1); best = Math.max(best, dp[i]); } return best; }
    static void lis() {
        int[] a = {60, 20, 40, 10, 50, 30, 70}; List<String> trace = new ArrayList<>(); int[] parent = new int[a.length], end = new int[1];
        int len = lisTails(a, trace, parent, end);
        List<Integer> seq = new ArrayList<>(); for (int i = end[0]; i >= 0; i = parent[i]) seq.add(a[i]); Collections.reverse(seq);
        System.out.println("-- LIS of " + Arrays.toString(a) + ": length " + len + "; tails after each value " + trace + "; rebuilt from parent links " + seq);
        int[] b = {30, 40, 10}; System.out.println("LIS of [30, 40, 10]: length " + lisTails(b, trace = new ArrayList<>(), null, null) + ", final tails " + trace.get(trace.size() - 1) + " (not a subsequence)");
        Random rnd = new Random(154); int agree = 0;
        for (int t = 0; t < 2000; t++) { int n = rnd.nextInt(40); int[] c = new int[n]; for (int i = 0; i < n; i++) c[i] = rnd.nextInt(15); if (n == 0 || lisTails(c, null, null, null) == lisQuadratic(c)) agree++; }
        System.out.println("2000 random arrays with repeats (strictly increasing LIS): tails = quadratic DP on " + agree);
        int n = 100_000; int[] big = new int[n]; for (int i = 0; i < n; i++) big[i] = rnd.nextInt(1_000_000_000);
        long t0 = System.nanoTime(); int l1 = lisTails(big, null, null, null); long t1 = System.nanoTime(); int l2 = lisQuadratic(big); long t2 = System.nanoTime();
        System.out.printf("n = 100 000 random values: both give %d = %d%n", l1, l2);
        System.out.printf("[timing] n = 100 000: tails %.0f ms, quadratic DP %.0f ms%n", (t1 - t0) / 1e6, (t2 - t1) / 1e6);
    }

    // ------------------------------------------------------------ amortised: a binary counter, with the potential = number of 1 bits
    static void amortised() {
        int n = 1_000_000; boolean[] bits = new boolean[32]; long flips = 0, worst = 0; int ones = 0; boolean potentialOk = true;
        for (int i = 0; i < n; i++) {
            int before = ones, cost = 0, j = 0;
            while (bits[j]) { bits[j] = false; ones--; cost++; j++; }
            bits[j] = true; ones++; cost++;
            flips += cost; worst = Math.max(worst, cost);
            if (cost + (ones - before) != 2) potentialOk = false;              // actual cost + change in potential
        }
        System.out.printf("-- binary counter, %,d increments: %,d bit flips in all (2n - popcount(n) = %,d), at most %d in one increment; actual + change in potential = 2 every time: %b%n",
            n, flips, 2L * n - Integer.bitCount(n), worst, potentialOk);
    }

    // ------------------------------------------------------------ two pointers on a sorted array
    static void twoPointers() {
        Random rnd = new Random(155); int agree = 0; long maxSteps = 0; int maxN = 0;
        for (int t = 0; t < 10_000; t++) {
            int n = rnd.nextInt(30); int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = rnd.nextInt(30); Arrays.sort(a); int target = rnd.nextInt(60);
            int l = 0, r = n - 1, steps = 0; boolean found = false;
            while (l < r) { steps++; int s = a[l] + a[r]; if (s == target) { found = true; break; } if (s < target) l++; else r--; }
            boolean brute = false; for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++) if (a[i] + a[j] == target) brute = true;
            if (found == brute) agree++;
            if (steps > maxSteps) { maxSteps = steps; maxN = n; }
        }
        System.out.printf("-- opposite-end pointers, 10 000 sorted arrays: same yes/no as checking every pair on %d; most steps %d with n = %d%n", agree, maxSteps, maxN);
    }

    // ------------------------------------------------------------ Kadane
    static long kadane(int[] a, boolean startAtZero) {
        long bestEnd = startAtZero ? 0 : a[0], best = bestEnd;
        for (int i = startAtZero ? 0 : 1; i < a.length; i++) { bestEnd = Math.max(a[i], bestEnd + a[i]); best = Math.max(best, bestEnd); }
        return best;
    }
    static void kadane() {
        Random rnd = new Random(156); int agree = 0;
        for (int t = 0; t < 10_000; t++) {
            int n = 1 + rnd.nextInt(20); int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = rnd.nextInt(21) - 10;
            long brute = Long.MIN_VALUE; for (int i = 0; i < n; i++) { long s = 0; for (int j = i; j < n; j++) { s += a[j]; brute = Math.max(brute, s); } }
            if (kadane(a, false) == brute) agree++;
        }
        System.out.printf("-- Kadane, 10 000 random arrays with negatives: equal to every-subarray brute force on %d; [-3, -1, -2]: correct %d, started at 0 instead of a[0] %d%n", agree, kadane(new int[]{-3, -1, -2}, false), kadane(new int[]{-3, -1, -2}, true));
    }

    // ------------------------------------------------------------ Boyer-Moore majority vote
    static int vote(int[] a) { int cand = 0, count = 0; for (int x : a) { if (count == 0) cand = x; count += x == cand ? 1 : -1; } return cand; }
    static void boyerMoore() {
        Random rnd = new Random(157); int ok = 0;
        for (int t = 0; t < 10_000; t++) {
            int n = 1 + rnd.nextInt(25), maj = rnd.nextInt(5), m = n / 2 + 1; int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = i < m ? maj : rnd.nextInt(5);
            for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int x = a[i]; a[i] = a[j]; a[j] = x; }
            if (vote(a) == maj) ok++;
        }
        System.out.printf("-- Boyer-Moore, 10 000 shuffled arrays with a majority value: candidate is the majority on %d; [1, 2, 3] (no majority) gives candidate %d, so a second pass must count it%n", ok, vote(new int[]{1, 2, 3}));
    }

    // ------------------------------------------------------------ Dutch national flag
    static void dutchFlag() {
        Random rnd = new Random(158); int agree = 0; long broken = 0, swaps = 0, maxSwapsOverN = 0;
        for (int t = 0; t < 10_000; t++) {
            int n = rnd.nextInt(30); int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = rnd.nextInt(3); int[] sorted = a.clone(); Arrays.sort(sorted);
            int lo = 0, i = 0, hi = n - 1; long sw = 0;
            while (i <= hi) {
                for (int x = 0; x < lo; x++) if (a[x] != 0) broken++;
                for (int x = lo; x < i; x++) if (a[x] != 1) broken++;
                for (int x = hi + 1; x < n; x++) if (a[x] != 2) broken++;
                if (a[i] == 0) { int y = a[lo]; a[lo++] = a[i]; a[i++] = y; sw++; } else if (a[i] == 2) { int y = a[hi]; a[hi--] = a[i]; a[i] = y; sw++; } else i++;
            }
            if (Arrays.equals(a, sorted)) agree++; swaps += sw; if (sw > n) maxSwapsOverN++;
        }
        System.out.printf("-- Dutch national flag, 10 000 arrays of 0, 1, 2: sorted correctly %d; region invariant broken %d times; arrays needing more than n swaps %d%n", agree, broken, maxSwapsOverN);
        int[] b = {1, 2, 0}; int lo = 0, i = 0, hi = b.length - 1;                   // bug: i also advances after the swap with hi
        while (i <= hi) { if (b[i] == 0) { int y = b[lo]; b[lo++] = b[i]; b[i++] = y; } else if (b[i] == 2) { int y = b[hi]; b[hi--] = b[i]; b[i++] = y; } else i++; }
        System.out.println("advancing i after the swap with hi, on [1, 2, 0]: " + Arrays.toString(b));
    }

    // ------------------------------------------------------------ prefix sums with a hash map: count subarrays with sum k
    static int countK(int[] a, int k, boolean insertFirst) {
        HashMap<Integer, Integer> seen = new HashMap<>(); seen.put(0, 1); int sum = 0, count = 0;
        for (int x : a) {
            sum += x;
            if (insertFirst) { seen.merge(sum, 1, Integer::sum); count += seen.getOrDefault(sum - k, 0); }
            else { count += seen.getOrDefault(sum - k, 0); seen.merge(sum, 1, Integer::sum); }
        }
        return count;
    }
    static void prefixHashMap() {
        Random rnd = new Random(159); int agree = 0, buggyAgree = 0;
        for (int t = 0; t < 10_000; t++) {
            int n = rnd.nextInt(15), k = rnd.nextInt(7) - 3; int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = rnd.nextInt(7) - 3;
            int brute = 0; for (int i = 0; i < n; i++) { int s = 0; for (int j = i; j < n; j++) { s += a[j]; if (s == k) brute++; } }
            if (countK(a, k, false) == brute) agree++; if (countK(a, k, true) == brute) buggyAgree++;
        }
        System.out.printf("-- prefix sums and a hash map, 10 000 random arrays with negatives: query-then-insert equals brute force on %d, insert-then-query on %d; [1] with k = 0: %d against %d%n",
            agree, buggyAgree, countK(new int[]{1}, 0, false), countK(new int[]{1}, 0, true));
        int[] neg = {3, 4, -4, 3}; int left = 0, sum = 0, windows = 0;              // a window for "sum exactly 6"
        for (int right = 0; right < neg.length; right++) { sum += neg[right]; while (sum > 6 && left <= right) sum -= neg[left++]; if (sum == 6) windows++; }
        System.out.printf("[3, 4, -4, 3], sum exactly 6: a sliding window finds %d, prefix sums with a hash map %d%n", windows, countK(neg, 6, false));
    }

    // ------------------------------------------------------------ BST validation
    static final class Node { int v; Node l, r; Node(int v, Node l, Node r) { this.v = v; this.l = l; this.r = r; } }
    static boolean localCheck(Node x) { if (x == null) return true; if (x.l != null && x.l.v >= x.v) return false; if (x.r != null && x.r.v <= x.v) return false; return localCheck(x.l) && localCheck(x.r); }
    static boolean boundsCheck(Node x, long lo, long hi) { if (x == null) return true; if (x.v <= lo || x.v >= hi) return false; return boundsCheck(x.l, lo, x.v) && boundsCheck(x.r, x.v, hi); }
    static void inorder(Node x, List<Integer> out) { if (x == null) return; inorder(x.l, out); out.add(x.v); inorder(x.r, out); }
    static void bstValidate() {
        Node root = new Node(50, new Node(30, null, null), new Node(80, new Node(40, null, null), new Node(90, null, null)));
        List<Integer> in = new ArrayList<>(); inorder(root, in);
        System.out.println("-- tree 50 (left 30, right 80 with children 40 and 90): each parent-child pair in order " + localCheck(root) + "; bounds check " + boundsCheck(root, Long.MIN_VALUE, Long.MAX_VALUE) + "; in-order " + in);
    }

    // ------------------------------------------------------------ two-colouring
    static int[] bfsColour(int n, List<int[]> edges) {           // returns {bipartite 0/1, u, v} of a conflicting edge
        List<List<Integer>> g = new ArrayList<>(); for (int i = 0; i < n; i++) g.add(new ArrayList<>());
        for (int[] e : edges) { g.get(e[0]).add(e[1]); g.get(e[1]).add(e[0]); }
        int[] colour = new int[n]; Arrays.fill(colour, -1);
        for (int s = 0; s < n; s++) if (colour[s] < 0) { colour[s] = 0; ArrayDeque<Integer> q = new ArrayDeque<>(); q.add(s);
            while (!q.isEmpty()) { int u = q.poll(); for (int v : g.get(u)) { if (colour[v] < 0) { colour[v] = 1 - colour[u]; q.add(v); } else if (colour[v] == colour[u]) return new int[]{0, u, v}; } } }
        return new int[]{1, -1, -1};
    }
    static void bipartite() {
        List<int[]> c5 = new ArrayList<>(), c6 = new ArrayList<>();
        for (int i = 0; i < 5; i++) c5.add(new int[]{i, (i + 1) % 5});
        for (int i = 0; i < 6; i++) c6.add(new int[]{i, (i + 1) % 6});
        int[] r5 = bfsColour(5, c5), r6 = bfsColour(6, c6);
        Random rnd = new Random(160); int agree = 0;
        for (int t = 0; t < 2000; t++) {
            int n = 1 + rnd.nextInt(9); List<int[]> e = new ArrayList<>(); for (int i = rnd.nextInt(12); i > 0; i--) { int a = rnd.nextInt(n), b = rnd.nextInt(n); if (a != b) e.add(new int[]{a, b}); }
            boolean any = false; for (int mask = 0; mask < (1 << n) && !any; mask++) { boolean ok = true; for (int[] x : e) if ((mask >> x[0] & 1) == (mask >> x[1] & 1)) ok = false; if (ok) any = true; }
            if ((bfsColour(n, e)[0] == 1) == any) agree++;
        }
        System.out.printf("-- two-colouring: 5-cycle bipartite %b (clash on edge %d-%d); 6-cycle bipartite %b; 2000 random graphs: BFS colouring = trying every colouring on %d%n", r5[0] == 1, r5[1], r5[2], r6[0] == 1, agree);
    }

    // ------------------------------------------------------------ reservoir sampling
    static void reservoir() {
        Random rnd = new Random(161); int n = 10, trials = 1_000_000; long[] one = new long[n], three = new long[n];
        for (int t = 0; t < trials; t++) {
            int pick = -1; for (int i = 0; i < n; i++) if (rnd.nextInt(i + 1) == 0) pick = i; one[pick]++;
            int[] res = new int[3]; for (int i = 0; i < n; i++) { if (i < 3) res[i] = i; else { int j = rnd.nextInt(i + 1); if (j < 3) res[j] = i; } } for (int x : res) three[x]++;
        }
        double chi = 0; for (long c : one) chi += Math.pow(c - trials / (double) n, 2) / (trials / (double) n);
        System.out.printf("-- reservoir sampling over a stream of 10 tickets, 1 000 000 runs: k = 1 counts %s (chi-square %.1f, 9 degrees of freedom); k = 3 counts %s (expected 300 000 each)%n", Arrays.toString(one), chi, Arrays.toString(three));
    }

    // ------------------------------------------------------------ comparison sorting: the lower bound and merge sort's count
    static long mergeCmp;
    static void mergeSort(int[] a, int[] tmp, int lo, int hi) {
        if (hi - lo < 2) return; int mid = (lo + hi) >>> 1; mergeSort(a, tmp, lo, mid); mergeSort(a, tmp, mid, hi);
        int i = lo, j = mid, k = lo; while (i < mid && j < hi) { mergeCmp++; tmp[k++] = a[j] < a[i] ? a[j++] : a[i++]; }
        while (i < mid) tmp[k++] = a[i++]; while (j < hi) tmp[k++] = a[j++]; System.arraycopy(tmp, lo, a, lo, hi - lo);
    }
    static void sortingBounds() {
        StringBuilder sb = new StringBuilder("-- comparisons any comparison sort needs in the worst case, ceil(log2 n!), against n log2 n:");
        for (int n : new int[]{3, 4, 10, 1000, 1_000_000}) { double lg = 0; for (int i = 2; i <= n; i++) lg += Math.log(i) / Math.log(2); sb.append(String.format(" n = %,d: %,d vs %,.0f;", n, (long) Math.ceil(lg - 1e-9), n * Math.log(n) / Math.log(2))); }
        System.out.println(sb);
        Random rnd = new Random(162); int n = 1 << 20; int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = rnd.nextInt();
        mergeCmp = 0; mergeSort(a, new int[n], 0, n);
        double lg = 0; for (int i = 2; i <= n; i++) lg += Math.log(i) / Math.log(2);
        System.out.printf("merge sort on 2^20 random ints: %,d comparisons; n log2 n = %,d; ceil(log2 n!) = %,d%n", mergeCmp, (long) n * 20, (long) Math.ceil(lg));
    }
}
