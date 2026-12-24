import java.util.*;
import java.util.function.ToIntBiFunction;

// Module 13 lab · Which greedy rule for "keep the most non-overlapping requests" is safe?
// Every rule takes the requests in its own order and keeps each one that fits with everything kept
// so far. On random small inputs each rule is compared with a brute force over all subsets.
// Requests are half-open [start, end): touching requests are compatible.
//   java --source 21 GreedyKeys.java            (seed 13, 2000 inputs)
//   java --source 21 GreedyKeys.java 21 5000    (another seed, more inputs)
public class GreedyKeys {
    record Rule(String name, ToIntBiFunction<int[], int[][]> key) {}

    static boolean overlap(int[] a, int[] b) {
        return a[0] < b[1] && b[0] < a[1];
    }

    // How many other requests a request overlaps: the key of the "fewest conflicts" rule.
    static int conflicts(int[] r, int[][] all) {
        int c = -1;                                    // r overlaps itself once
        for (int[] o : all) if (overlap(r, o)) c++;
        return c;
    }

    static int greedy(int[][] requests, ToIntBiFunction<int[], int[][]> key) {
        Integer[] order = new Integer[requests.length];
        for (int i = 0; i < order.length; i++) order[i] = i;
        Arrays.sort(order, Comparator.comparingInt(i -> key.applyAsInt(requests[i], requests)));   // stable: ties keep input order
        List<int[]> kept = new ArrayList<>();
        for (int i : order) {
            boolean fits = true;
            for (int[] k : kept) if (overlap(requests[i], k)) { fits = false; break; }
            if (fits) kept.add(requests[i]);
        }
        return kept.size();
    }

    static int bruteForce(int[][] requests) {
        int n = requests.length, best = 0;
        for (int mask = 0; mask < (1 << n); mask++) {
            boolean ok = true;
            for (int i = 0; i < n && ok; i++)
                for (int j = i + 1; j < n && ok; j++)
                    if ((mask >> i & 1) == 1 && (mask >> j & 1) == 1 && overlap(requests[i], requests[j])) ok = false;
            if (ok) best = Math.max(best, Integer.bitCount(mask));
        }
        return best;
    }

    public static void main(String[] args) {
        long seed = args.length > 0 ? Long.parseLong(args[0]) : 13;
        int trials = args.length > 1 ? Integer.parseInt(args[1]) : 2000;
        List<Rule> rules = List.of(
                new Rule("earliest end", (r, all) -> r[1]),
                new Rule("earliest start", (r, all) -> r[0]),
                new Rule("shortest first", (r, all) -> r[1] - r[0]),
                new Rule("fewest conflicts", GreedyKeys::conflicts),
                new Rule("latest start", (r, all) -> -r[0]));
        Random rnd = new Random(seed);
        int[] wrong = new int[rules.size()];
        String[] first = new String[rules.size()];
        for (int t = 1; t <= trials; t++) {
            int n = 1 + rnd.nextInt(8);
            int[][] requests = new int[n][];
            for (int i = 0; i < n; i++) {
                int start = rnd.nextInt(20), length = 1 + rnd.nextInt(8);
                requests[i] = new int[]{start, start + length};
            }
            int best = bruteForce(requests);
            for (int k = 0; k < rules.size(); k++) {
                int got = greedy(requests, rules.get(k).key());
                if (got != best) {
                    wrong[k]++;
                    if (first[k] == null) first[k] = "trial " + t + ": " + Arrays.deepToString(requests) + " keeps " + got + ", best " + best;
                }
            }
        }
        System.out.println("Greedy rules against a brute force on " + trials + " random inputs (seed " + seed + ")");
        for (int k = 0; k < rules.size(); k++) {
            System.out.printf("%-17s wrong on %d%n", rules.get(k).name(), wrong[k]);
            if (first[k] != null) System.out.println("    first: " + first[k]);
        }
    }
}
