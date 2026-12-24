// CollectionTimings.java · doubling experiments behind the "hidden O(n) calls" part of the Java
// toolbox (src/content/reference.js). Each experiment runs a quadratic habit and its linear fix
// at n and at 2n. Doubling n doubles the time of a linear loop and roughly quadruples the time
// of a quadratic one. Lines starting with [timing] change from run to run and machine to machine;
// the other lines must not change.
// Run: java --source 21 CollectionTimings.java
import java.util.*;

public class CollectionTimings {
    interface Job { long run(int n); }

    static long ms(Job job, int n, long[] check) {
        long best = Long.MAX_VALUE;
        for (int rep = 0; rep < 3; rep++) {                  // best of three, after a warm-up run
            long t0 = System.nanoTime();
            check[0] = job.run(n);
            best = Math.min(best, System.nanoTime() - t0);
        }
        return best / 1_000_000;
    }

    static void experiment(String name, Job slow, Job fast, int n) {
        long[] a = new long[1], b = new long[1], c = new long[1], d = new long[1];
        slow.run(n / 4); fast.run(n / 4);                    // warm-up
        long s1 = ms(slow, n, a), s2 = ms(slow, 2 * n, b), f1 = ms(fast, n, c), f2 = ms(fast, 2 * n, d);
        System.out.println(name + ": both versions agree: " + (a[0] == c[0] && b[0] == d[0]));
        System.out.printf("[timing] %s  slow: %d ms at n = %d, %d ms at 2n (x%.1f)   fast: %d ms, %d ms%n",
            name, s1, n, s2, s1 == 0 ? 0.0 : (double) s2 / s1, f1, f2);
    }

    public static void main(String[] args) {
        // 1. ArrayList.remove(0) shifts every element: O(n) per call. ArrayDeque.pollFirst is O(1).
        experiment("queue from an ArrayList",
            n -> { List<Integer> q = new ArrayList<>(); for (int i = 0; i < n; i++) q.add(i);
                   long sum = 0; while (!q.isEmpty()) sum += q.remove(0); return sum; },
            n -> { Deque<Integer> q = new ArrayDeque<>(); for (int i = 0; i < n; i++) q.offer(i);
                   long sum = 0; while (!q.isEmpty()) sum += q.pollFirst(); return sum; },
            100_000);
        // 2. List.contains scans the list: O(n) per call. HashSet.contains is O(1) expected.
        experiment("membership in a List",
            n -> { List<Integer> seen = new ArrayList<>(); long hits = 0;
                   for (int i = 0; i < n; i++) { if (seen.contains(i / 2)) hits++; seen.add(i); } return hits; },
            n -> { Set<Integer> seen = new HashSet<>(); long hits = 0;
                   for (int i = 0; i < n; i++) { if (seen.contains(i / 2)) hits++; seen.add(i); } return hits; },
            20_000);
        // 3. LinkedList.get(i) walks from the nearer end: O(n) per call inside an index loop.
        experiment("indexing a LinkedList",
            n -> { List<Integer> list = new LinkedList<>(); for (int i = 0; i < n; i++) list.add(i);
                   long sum = 0; for (int i = 0; i < list.size(); i++) sum += list.get(i); return sum; },
            n -> { List<Integer> list = new LinkedList<>(); for (int i = 0; i < n; i++) list.add(i);
                   long sum = 0; for (int x : list) sum += x; return sum; },
            20_000);
        // 4. s += c copies the whole string every time: O(n) per step. StringBuilder.append is amortised O(1).
        experiment("building a String with +=",
            n -> { String s = ""; for (int i = 0; i < n; i++) s += (char) ('a' + i % 26); return s.hashCode(); },
            n -> { StringBuilder sb = new StringBuilder(); for (int i = 0; i < n; i++) sb.append((char) ('a' + i % 26)); return sb.toString().hashCode(); },
            50_000);
    }
}
