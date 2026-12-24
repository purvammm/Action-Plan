// TestingDemos.java · the testing bank, checked by running: a stress test against a planted bug
// with small and with large values, shrinking the failing input, which edge-case tests catch which
// planted bugs (a small mutation test), the backtracking aliasing bug, hidden O(n) calls behind a
// time-out, overflow that only large tests reach, formatting that depends on the locale, a dropped
// recursive result, and a random-operation test of an LRU cache against a model.
// Fixed seeds: every line except the [timing] lines is the same on every run.
// Questions: te-stress-test, te-edge-cases-first, te-mutation, te-shrinking, te-generator,
// te-backtracking-copy, te-tle, te-small-pass-large-fail, te-output-format, te-recursion-bugs,
// te-design-tests, te-separating-test.
// Run: java --source 21 TestingDemos.java
import java.util.*;
import java.util.function.*;

public class TestingDemos {
    public static void main(String[] args) {
        stressTest();
        shrinking();
        mutants();
        backtrackingCopy();
        hiddenLinearCalls();
        overflowOnlyLarge();
        formatting();
        droppedResult();
        lruModel();
    }

    // ------------------------------------------------------------ a stress test: pairs of fares within a budget
    static long brutePairs(int[] a, long budget) { long c = 0; for (int i = 0; i < a.length; i++) for (int j = i + 1; j < a.length; j++) if ((long) a[i] + a[j] <= budget) c++; return c; }
    static long buggyPairs(int[] a, long budget) {             // sorted two pointers with "<" where "<=" belongs
        int[] s = a.clone(); Arrays.sort(s); long c = 0; int l = 0, r = s.length - 1;
        while (l < r) { if ((long) s[l] + s[r] < budget) { c += r - l; l++; } else r--; }
        return c;
    }
    static int[] randomArray(Random rnd, int maxLen, int maxValue) { int n = rnd.nextInt(maxLen + 1); int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = rnd.nextInt(maxValue + 1); return a; }
    static void stressTest() {
        System.out.println("-- stress test: pairs of fares with sum <= budget, sorted two pointers using < instead of <=, against brute force");
        for (int maxValue : new int[]{4, 1_000_000_000}) {
            Random rnd = new Random(7); int trial = 0; int[] fail = null; long budget = 0;
            while (trial < 100_000) {
                trial++; int[] a = randomArray(rnd, 8, maxValue); long b = rnd.nextInt(2 * maxValue + 1);
                if (buggyPairs(a, b) != brutePairs(a, b)) { fail = a; budget = b; break; }
            }
            if (fail != null) System.out.printf("values 0..%,d, lengths 0..8, seed 7: first failure on trial %d: fares %s, budget %d: expected %d, got %d%n", maxValue, trial, Arrays.toString(fail), budget, brutePairs(fail, budget), buggyPairs(fail, budget));
            else System.out.printf("values 0..%,d, lengths 0..8, seed 7: no failure in %,d trials%n", maxValue, trial);
        }
    }
    // ------------------------------------------------------------ shrinking a failing input
    static void shrinking() {
        System.out.println("-- shrinking: the first failure with lengths up to 30 and values 0..50, then remove elements and lower values while it still fails");
        Random rnd = new Random(8); int[] a = null; long budget = 0;
        while (true) { int[] x = randomArray(rnd, 30, 50); long b = rnd.nextInt(101); if (x.length >= 15 && buggyPairs(x, b) != brutePairs(x, b)) { a = x; budget = b; break; } }
        System.out.println("failing input: " + a.length + " fares " + Arrays.toString(a) + ", budget " + budget);
        final long bud = budget; Predicate<int[]> fails = x -> buggyPairs(x, bud) != brutePairs(x, bud);
        boolean progress = true;
        while (progress) {
            progress = false;
            for (int i = 0; i < a.length && !progress; i++) { int[] smaller = new int[a.length - 1]; for (int j = 0, k = 0; j < a.length; j++) if (j != i) smaller[k++] = a[j]; if (fails.test(smaller)) { a = smaller; progress = true; } }
            for (int i = 0; i < a.length && !progress; i++) if (a[i] > 0) { int[] lower = a.clone(); lower[i] = a[i] / 2; if (!fails.test(lower)) { lower[i] = a[i] - 1; } if (fails.test(lower)) { a = lower; progress = true; } }
        }
        System.out.println("after shrinking: fares " + Arrays.toString(a) + ", budget " + budget + ": expected " + brutePairs(a, budget) + ", got " + buggyPairs(a, budget));
    }

    // ------------------------------------------------------------ which tests catch which planted bugs
    // The function: the largest total of k consecutive hourly net boardings (boarding minus alighting,
    // so values can be negative), 1 <= k <= n, values up to 10^9 in size, answer as a long.
    static long best(int[] a, int k) { long sum = 0; for (int i = 0; i < k; i++) sum += a[i]; long best = sum; for (int i = k; i < a.length; i++) { sum += a[i] - a[i - k]; best = Math.max(best, sum); } return best; }
    record Mutant(String name, BiFunction<int[], Integer, Long> f) {}
    static List<Mutant> plantedBugs() {
        List<Mutant> m = new ArrayList<>();
        m.add(new Mutant("best starts at 0", (a, k) -> { long sum = 0; for (int i = 0; i < k; i++) sum += a[i]; long best = 0; best = Math.max(best, sum); for (int i = k; i < a.length; i++) { sum += a[i] - a[i - k]; best = Math.max(best, sum); } return best; }));
        m.add(new Mutant("int running sum", (a, k) -> { int sum = 0; for (int i = 0; i < k; i++) sum += a[i]; long best = sum; for (int i = k; i < a.length; i++) { sum += a[i] - a[i - k]; best = Math.max(best, sum); } return best; }));
        m.add(new Mutant("loop stops at n - 1", (a, k) -> { long sum = 0; for (int i = 0; i < k; i++) sum += a[i]; long best = sum; for (int i = k; i < a.length - 1; i++) { sum += a[i] - a[i - k]; best = Math.max(best, sum); } return best; }));
        m.add(new Mutant("removes a[i - k + 1]", (a, k) -> { long sum = 0; for (int i = 0; i < k; i++) sum += a[i]; long best = sum; for (int i = k; i < a.length; i++) { sum += a[i] - a[i - k + 1]; best = Math.max(best, sum); } return best; }));
        m.add(new Mutant("first window has k - 1 values", (a, k) -> { long sum = 0; for (int i = 0; i < k - 1; i++) sum += a[i]; long best = sum; for (int i = k; i < a.length; i++) { sum += a[i] - a[i - k]; best = Math.max(best, sum); } return best; }));
        m.add(new Mutant("slide loop starts at k + 1", (a, k) -> { long sum = 0; for (int i = 0; i < k; i++) sum += a[i]; long best = sum; for (int i = k + 1; i < a.length; i++) { sum += a[i] - a[i - k]; best = Math.max(best, sum); } return best; }));
        m.add(new Mutant("records before sliding", (a, k) -> { long sum = 0; for (int i = 0; i < k; i++) sum += a[i]; long best = sum; for (int i = k; i < a.length; i++) { best = Math.max(best, sum); sum += a[i] - a[i - k]; } return best; }));
        m.add(new Mutant("Math.abs on the window", (a, k) -> { long sum = 0; for (int i = 0; i < k; i++) sum += a[i]; long best = Math.abs(sum); for (int i = k; i < a.length; i++) { sum += a[i] - a[i - k]; best = Math.max(best, Math.abs(sum)); } return best; }));
        return m;
    }
    static void mutants() {
        System.out.println("-- planted bugs in 'largest total of k consecutive hours' (values may be negative): which tests catch which");
        int G = 1_000_000_000;
        LinkedHashMap<String, Object[]> tests = new LinkedHashMap<>();
        tests.put("the statement's example", new Object[]{new int[]{4, -2, 7, 1, -5, 3}, 2});
        tests.put("one element", new Object[]{new int[]{-6}, 1});
        tests.put("two elements, k = 1", new Object[]{new int[]{2, 9}, 1});
        tests.put("all equal", new Object[]{new int[]{5, 5, 5, 5}, 2});
        tests.put("all negative", new Object[]{new int[]{-8, -3, -6, -2}, 2});
        tests.put("k = n", new Object[]{new int[]{3, -1, 4}, 3});
        tests.put("maximum values", new Object[]{new int[]{G, G, G}, 3});
        tests.put("increasing", new Object[]{new int[]{1, 2, 3, 4, 5}, 2});
        tests.put("decreasing", new Object[]{new int[]{5, 4, 3, 2, 1}, 2});
        List<Mutant> ms = plantedBugs();
        int caughtByChecklist = 0;
        for (Mutant m : ms) {
            List<String> caught = new ArrayList<>();
            for (var t : tests.entrySet()) { int[] a = (int[]) t.getValue()[0]; int k = (Integer) t.getValue()[1]; if (!Objects.equals(m.f().apply(a, k), best(a, k))) caught.add(t.getKey()); }
            Random rnd = new Random(9); int trial = 0, stressAt = -1;
            while (trial < 10_000 && stressAt < 0) { trial++; int n = 1 + rnd.nextInt(8); int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = rnd.nextInt(11) - 5; int k = 1 + rnd.nextInt(n); if (!Objects.equals(m.f().apply(a, k), best(a, k))) stressAt = trial; }
            if (caught.size() > 1 || (caught.size() == 1 && !caught.get(0).equals("the statement's example"))) caughtByChecklist++;
            System.out.printf("%-30s caught by %s; stress test (values -5..5) at trial %s%n", m.name(), caught.isEmpty() ? "no test" : String.join(", ", caught), stressAt < 0 ? "none" : String.valueOf(stressAt));
        }
        for (var t : tests.entrySet()) { int[] a = (int[]) t.getValue()[0]; int k = (Integer) t.getValue()[1]; int c = 0; for (Mutant m : ms) if (!Objects.equals(m.f().apply(a, k), best(a, k))) c++; System.out.printf("  test %-26s catches %d of %d%n", t.getKey(), c, ms.size()); }
        int byExample = 0; for (Mutant m : ms) { int[] a = (int[]) tests.get("the statement's example")[0]; if (!Objects.equals(m.f().apply(a, 2), best(a, 2))) byExample++; }
        System.out.printf("the statement's example alone catches %d of %d; the nine tests together catch %d of %d%n", byExample, ms.size(), (int) ms.stream().filter(m -> tests.values().stream().anyMatch(t -> !Objects.equals(m.f().apply((int[]) t[0], (Integer) t[1]), best((int[]) t[0], (Integer) t[1])))).count(), ms.size());
    }

    // ------------------------------------------------------------ backtracking: adding the live list
    static void subsets(int[] a, int i, List<Integer> path, List<List<Integer>> out, boolean copy) {
        if (i == a.length) { out.add(copy ? new ArrayList<>(path) : path); return; }
        subsets(a, i + 1, path, out, copy);
        path.add(a[i]); subsets(a, i + 1, path, out, copy); path.remove(path.size() - 1);
    }
    static void backtrackingCopy() {
        List<List<Integer>> live = new ArrayList<>(), copied = new ArrayList<>();
        subsets(new int[]{1, 2, 3}, 0, new ArrayList<>(), live, false);
        subsets(new int[]{1, 2, 3}, 0, new ArrayList<>(), copied, true);
        System.out.println("-- subsets of [1, 2, 3]: out.add(path) gives " + live + "; out.add(new ArrayList<>(path)) gives " + copied);
    }

    // ------------------------------------------------------------ hidden O(n) calls
    static void hiddenLinearCalls() {
        System.out.println("-- hidden linear-time calls inside a loop, n = 200 000");
        int n = 200_000;
        for (int pass = 0; pass < 2; pass++) {
            ArrayList<Integer> list = new ArrayList<>(); for (int i = 0; i < n; i++) list.add(i);
            long t0 = System.nanoTime(); long s = 0; while (!list.isEmpty()) s += list.remove(0); long t1 = System.nanoTime();
            ArrayDeque<Integer> dq = new ArrayDeque<>(); for (int i = 0; i < n; i++) dq.add(i);
            long t2 = System.nanoTime(); long s2 = 0; while (!dq.isEmpty()) s2 += dq.pollFirst(); long t3 = System.nanoTime();
            ArrayList<Integer> seenList = new ArrayList<>(); HashSet<Integer> seenSet = new HashSet<>(); int m = 50_000;
            long t4 = System.nanoTime(); int d1 = 0; for (int i = 0; i < m; i++) { int x = (int) ((i * 7919L) % m); if (!seenList.contains(x)) { seenList.add(x); d1++; } } long t5 = System.nanoTime();
            int d2 = 0; for (int i = 0; i < m; i++) { int x = (int) ((i * 7919L) % m); if (seenSet.add(x)) d2++; } long t6 = System.nanoTime();
            if (pass == 1) {
                System.out.printf("same results: queue sums %b, distinct counts %b%n", s == s2, d1 == d2);
                System.out.printf("[timing] ArrayList.remove(0) x %,d: %.0f ms; ArrayDeque.pollFirst: %.1f ms; ArrayList.contains x %,d: %.0f ms; HashSet.add: %.1f ms%n", n, (t1 - t0) / 1e6, (t3 - t2) / 1e6, m, (t5 - t4) / 1e6, (t6 - t5) / 1e6);
            }
        }
    }

    // ------------------------------------------------------------ bugs that only large tests reach
    static void overflowOnlyLarge() {
        int n = 200_000; int[] a = new int[n]; Arrays.fill(a, 1_000_000_000);
        int intSum = 0; long longSum = 0; for (int x : a) { intSum += x; longSum += x; }
        int two = a[0] + a[1], three = a[0] + a[1] + a[2];
        int x = 999_999_999, y = 999_999_998; final int MOD = 1_000_000_007;
        System.out.printf("-- 200 000 values of 10^9: int sum %d, long sum %d; the int sum of 2 such values is %d (right), of 3 it is %d%n", intSum, longSum, two, three);
        System.out.printf("(x * y) %% MOD with int x = %d, y = %d: %d; with long: %d%n", x, y, (x * y) % MOD, ((long) x * y) % MOD);
    }

    // ------------------------------------------------------------ output that depends on the machine
    static void formatting() {
        Locale saved = Locale.getDefault();
        double fare = 1234.5;
        String us = String.format(Locale.ROOT, "%.2f", fare);
        Locale.setDefault(Locale.GERMANY); String de = String.format("%.2f", fare); Locale.setDefault(Locale.forLanguageTag("en-IN")); String in = String.format("%.2f", fare);
        Locale.setDefault(saved);
        System.out.println("-- String.format(\"%.2f\", 1234.5) with the default locale German: " + de + "; Indian English: " + in + "; with Locale.ROOT: " + us);
        System.out.println("System.out.println(0.1 + 0.2) prints " + (0.1 + 0.2) + "; printf(\"%.6f\") prints " + String.format(Locale.ROOT, "%.6f", 0.1 + 0.2));
    }

    // ------------------------------------------------------------ a recursive result that is dropped
    static int searchDropped(int[] a, int lo, int hi, int x) {
        if (lo > hi) return -1;
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == x) return mid;
        if (a[mid] < x) searchDropped(a, mid + 1, hi, x);      // the result is thrown away
        else searchDropped(a, lo, mid - 1, x);
        return -1;
    }
    static void droppedResult() {
        int[] a = {10, 20, 30, 40, 50};
        System.out.println("-- recursive binary search that drops the recursive result, on [10, 20, 30, 40, 50]: find 30 -> " + searchDropped(a, 0, 4, 30) + ", find 40 -> " + searchDropped(a, 0, 4, 40) + ", find 10 -> " + searchDropped(a, 0, 4, 10));
    }

    // ------------------------------------------------------------ a random-operation test of an LRU cache against a model
    static final class Lru {                                    // HashMap + doubly linked list; planted bug: get() does not move the key
        final class N { int k, v; N prev, next; N(int k, int v) { this.k = k; this.v = v; } }
        final int cap; final HashMap<Integer, N> map = new HashMap<>(); final N head = new N(0, 0), tail = new N(0, 0); final boolean buggy;
        Lru(int cap, boolean buggy) { this.cap = cap; this.buggy = buggy; head.next = tail; tail.prev = head; }
        void unlink(N x) { x.prev.next = x.next; x.next.prev = x.prev; }
        void addFront(N x) { x.next = head.next; x.prev = head; head.next.prev = x; head.next = x; }
        int get(int k) { N x = map.get(k); if (x == null) return -1; if (!buggy) { unlink(x); addFront(x); } return x.v; }
        void put(int k, int v) { N x = map.get(k); if (x != null) { x.v = v; unlink(x); addFront(x); return; } if (map.size() == cap) { N old = tail.prev; unlink(old); map.remove(old.k); } x = new N(k, v); map.put(k, x); addFront(x); }
    }
    static final class Model extends LinkedHashMap<Integer, Integer> { final int cap; Model(int cap) { super(16, 0.75f, true); this.cap = cap; } protected boolean removeEldestEntry(Map.Entry<Integer, Integer> e) { return size() > cap; } }
    static String runOps(List<int[]> ops, boolean buggy) {        // op {0, k} = get, {1, k, v} = put; returns the get results
        Lru c = new Lru(2, buggy); StringBuilder sb = new StringBuilder();
        for (int[] o : ops) if (o[0] == 0) sb.append(c.get(o[1])).append(' '); else c.put(o[1], o[2]);
        return sb.toString().trim();
    }
    static String runModel(List<int[]> ops) { Model m = new Model(2); StringBuilder sb = new StringBuilder(); for (int[] o : ops) if (o[0] == 0) sb.append(m.getOrDefault(o[1], -1)).append(' '); else m.put(o[1], o[2]); return sb.toString().trim(); }
    static String show(List<int[]> ops) { StringBuilder sb = new StringBuilder(); for (int[] o : ops) sb.append(o[0] == 0 ? "get(" + o[1] + ") " : "put(" + o[1] + "," + o[2] + ") "); return sb.toString().trim(); }
    static void lruModel() {
        System.out.println("-- LRU cache of capacity 2 (planted bug: get does not refresh the key) against LinkedHashMap in access order");
        Random rnd = new Random(10); List<int[]> fail = null; int trial = 0;
        while (fail == null) { trial++; List<int[]> ops = new ArrayList<>(); for (int i = 0; i < 10; i++) ops.add(rnd.nextBoolean() ? new int[]{0, rnd.nextInt(4)} : new int[]{1, rnd.nextInt(4), rnd.nextInt(100)}); if (!runOps(ops, true).equals(runModel(ops))) fail = ops; }
        System.out.println("first failing sequence on trial " + trial + ": " + show(fail));
        boolean progress = true;
        while (progress) { progress = false; for (int i = 0; i < fail.size() && !progress; i++) { List<int[]> s = new ArrayList<>(fail); s.remove(i); if (!runOps(s, true).equals(runModel(s))) { fail = s; progress = true; } } }
        System.out.println("shrunk to: " + show(fail) + "; model gets " + runModel(fail) + ", cache gets " + runOps(fail, true) + "; the fixed cache gets " + runOps(fail, false));
    }
}
