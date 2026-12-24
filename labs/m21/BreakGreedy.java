import java.util.*;
import java.util.function.*;

// Module 21 lab · Try to break greedy rules before trusting them. Every rule runs against a brute
// force on EVERY small input, shortest inputs first, so the first counterexample printed is one of
// the smallest there are and can be traced by hand. No counterexample is still not a proof.
// Run: java --source 21 BreakGreedy.java [maxStations]     (default 5; jump arrays get one entry more)
public class BreakGreedy {
    // ---------------------------------------------------------------- input generators
    static List<int[]> arrays(int len, int maxValue) {             // every array of this length, values 0..maxValue
        List<int[]> out = new ArrayList<>();
        int[] a = new int[len];
        while (true) {
            out.add(a.clone());
            int i = len - 1;
            while (i >= 0 && a[i] == maxValue) a[i--] = 0;
            if (i < 0) return out;
            a[i]++;
        }
    }

    record Station(int[] gas, int[] cost) {
        public String toString() { return "gas " + Arrays.toString(gas) + ", cost " + Arrays.toString(cost); }
    }

    static List<Station> stations(int maxLen) {                     // only inputs that keep the contract:
        List<Station> out = new ArrayList<>();                      // at most one valid start
        for (int n = 1; n <= maxLen; n++)
            for (int[] g : arrays(n, 3))
                for (int[] c : arrays(n, 3))
                    if (validStarts(g, c).size() <= 1) out.add(new Station(g, c));
        return out;
    }

    static List<Integer> validStarts(int[] gas, int[] cost) {
        List<Integer> ok = new ArrayList<>();
        int n = gas.length;
        for (int s = 0; s < n; s++) {
            int tank = 0, k = 0;
            while (k < n && (tank += gas[(s + k) % n] - cost[(s + k) % n]) >= 0) k++;
            if (k == n) ok.add(s);
        }
        return ok;
    }

    static List<int[]> jumps(int maxLen) {                          // only inputs whose last index is reachable
        List<int[]> out = new ArrayList<>();
        for (int n = 1; n <= maxLen + 1; n++)
            for (int[] a : arrays(n, 3)) if (bfsJumps(a) >= 0) out.add(a);
        return out;
    }

    static int bfsJumps(int[] nums) {                               // brute force: BFS over indices
        int n = nums.length;
        int[] dist = new int[n];
        Arrays.fill(dist, -1);
        dist[0] = 0;
        ArrayDeque<Integer> q = new ArrayDeque<>(List.of(0));
        while (!q.isEmpty()) {
            int i = q.poll();
            for (int j = i + 1; j <= Math.min(n - 1, i + nums[i]); j++) if (dist[j] < 0) { dist[j] = dist[i] + 1; q.add(j); }
        }
        return dist[n - 1];
    }

    static List<int[][]> cities(int maxPairs) {                     // 2, 4, ... people, fares 1..4
        List<int[][]> out = new ArrayList<>();
        for (int people = 2; people <= 2 * maxPairs; people += 2)
            for (int[] flat : arrays(2 * people, 3)) {
                int[][] f = new int[people][2];
                for (int i = 0; i < people; i++) { f[i][0] = flat[2 * i] + 1; f[i][1] = flat[2 * i + 1] + 1; }
                out.add(f);
            }
        return out;
    }

    static int splitBrute(int[][] f) {
        int n = f.length, best = Integer.MAX_VALUE;
        for (int m = 0; m < (1 << n); m++) {
            if (Integer.bitCount(m) != n / 2) continue;
            int t = 0;
            for (int i = 0; i < n; i++) t += (m >> i & 1) == 1 ? f[i][0] : f[i][1];
            best = Math.min(best, t);
        }
        return best;
    }

    static int splitBy(int[][] f, ToIntFunction<int[]> key) {
        int[][] p = f.clone();
        Arrays.sort(p, Comparator.comparingInt(key));
        int t = 0;
        for (int i = 0; i < p.length; i++) t += i < p.length / 2 ? p[i][0] : p[i][1];
        return t;
    }

    // ---------------------------------------------------------------- the rules on trial
    static int gasBiggestGain(Station s) {
        int best = 0, total = 0;
        for (int i = 0; i < s.gas.length; i++) {
            total += s.gas[i] - s.cost[i];
            if (s.gas[i] - s.cost[i] > s.gas[best] - s.cost[best]) best = i;
        }
        return total >= 0 ? best : -1;
    }

    static int gasMostFuel(Station s) {
        int best = 0, total = 0;
        for (int i = 0; i < s.gas.length; i++) {
            total += s.gas[i] - s.cost[i];
            if (s.gas[i] > s.gas[best]) best = i;
        }
        return total >= 0 ? best : -1;
    }

    static int gasAfterLowestTotal(Station s) {                     // start just after the deepest dip
        int run = 0, low = 0, start = 0;
        for (int i = 0; i < s.gas.length; i++) {
            run += s.gas[i] - s.cost[i];
            if (run < low) { low = run; start = i + 1; }
        }
        return run >= 0 ? start % s.gas.length : -1;
    }

    static int gasReset(Station s) {                                // the reset rule
        int total = 0, tank = 0, start = 0;
        for (int i = 0; i < s.gas.length; i++) {
            total += s.gas[i] - s.cost[i];
            tank += s.gas[i] - s.cost[i];
            if (tank < 0) { start = i + 1; tank = 0; }
        }
        return total >= 0 ? start : -1;
    }

    static int jumpLongest(int[] nums) {
        int i = 0, count = 0;
        while (i < nums.length - 1) {
            if (nums[i] == 0) return -1;
            i = Math.min(nums.length - 1, i + nums[i]);
            count++;
        }
        return count;
    }

    static int jumpBiggestValue(int[] nums) {                       // land where nums[j] is largest
        int i = 0, count = 0;
        while (i < nums.length - 1) {
            if (i + nums[i] >= nums.length - 1) return count + 1;
            int best = i + 1;
            for (int j = i + 1; j <= i + nums[i]; j++) if (nums[j] > nums[best]) best = j;
            if (nums[i] == 0) return -1;
            i = best;
            count++;
        }
        return count;
    }

    static int jumpLevels(int[] nums) {
        int jumps = 0, end = 0, reach = 0;
        for (int i = 0; i < nums.length - 1; i++) {
            reach = Math.max(reach, i + nums[i]);
            if (i == end) { if (reach == end) return -1; jumps++; end = reach; }
        }
        return jumps;
    }

    // ---------------------------------------------------------------- the trial
    static <T> void trial(String label, List<T> inputs, ToIntFunction<T> rule, ToIntFunction<T> brute, Function<T, String> show) {
        int wrong = 0;
        String first = null;
        for (T in : inputs) {
            int r = rule.applyAsInt(in), b = brute.applyAsInt(in);
            if (r != b) {
                wrong++;
                if (first == null) first = show.apply(in) + ": rule " + r + ", answer " + b;
            }
        }
        System.out.printf("%-44s wrong on %5d of %6d%n", label, wrong, inputs.size());
        if (first != null) System.out.println("    first: " + first);
    }

    public static void main(String[] args) {
        int maxLen = args.length > 0 ? Integer.parseInt(args[0]) : 5;
        System.out.println("Every input, shortest first: stations up to " + maxLen + " (values 0 to 3), jump arrays up to "
                + (maxLen + 1) + " entries (values 0 to 3), 2 or 4 people for two cities (fares 1 to 4)");
        List<Station> st = stations(maxLen);
        ToIntFunction<Station> answer = s -> { List<Integer> v = validStarts(s.gas, s.cost); return v.isEmpty() ? -1 : v.get(0); };
        trial("gas station: biggest gas - cost", st, BreakGreedy::gasBiggestGain, answer, Station::toString);
        trial("gas station: most gas", st, BreakGreedy::gasMostFuel, answer, Station::toString);
        trial("gas station: after the lowest running total", st, BreakGreedy::gasAfterLowestTotal, answer, Station::toString);
        trial("gas station: the reset rule", st, BreakGreedy::gasReset, answer, Station::toString);
        List<int[]> jm = jumps(maxLen);
        trial("jump game II: always the longest jump", jm, BreakGreedy::jumpLongest, BreakGreedy::bfsJumps, Arrays::toString);
        trial("jump game II: land on the biggest value", jm, BreakGreedy::jumpBiggestValue, BreakGreedy::bfsJumps, Arrays::toString);
        trial("jump game II: levels", jm, BreakGreedy::jumpLevels, BreakGreedy::bfsJumps, Arrays::toString);
        List<int[][]> ct = cities(2);
        trial("two cities: cheapest A fares to A", ct, f -> splitBy(f, p -> p[0]), BreakGreedy::splitBrute, Arrays::deepToString);
        trial("two cities: sorted by a - b", ct, f -> splitBy(f, p -> p[0] - p[1]), BreakGreedy::splitBrute, Arrays::deepToString);
    }
}
