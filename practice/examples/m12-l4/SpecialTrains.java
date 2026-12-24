import java.util.*;

// Lesson 12.4 · Greedy with a regret heap. Each request for a special train earns a profit (₹ lakh)
// and must run by its deadline day; one special can run per day. Choose requests for the most profit.
public class SpecialTrains {
    public static void main(String[] args) {
        int[][] requests = {{2, 40}, {1, 25}, {2, 30}, {3, 10}, {3, 35}, {1, 50}};   // {deadline, profit}
        System.out.println("chosen profits: " + choose(requests) + ", total " + total(choose(requests)));

        Random rnd = new Random(630);
        boolean agree = true;
        for (int trial = 0; trial < 300; trial++) {
            int[][] r = new int[1 + rnd.nextInt(10)][];
            for (int i = 0; i < r.length; i++) r[i] = new int[]{1 + rnd.nextInt(5), 1 + rnd.nextInt(60)};
            agree &= total(choose(r)) == brute(r);
        }
        System.out.println("greedy equals brute force on 300 random inputs: " + agree);
    }

    static List<Integer> choose(int[][] requests) {
        int[][] byDeadline = requests.clone();
        Arrays.sort(byDeadline, Comparator.comparingInt(r -> r[0]));
        PriorityQueue<Integer> kept = new PriorityQueue<>();     // min-heap of the profits we said yes to
        for (int[] r : byDeadline) {
            // Invariant: kept is a most profitable set of requests, among those seen so far, that fits
            // in the days up to the current deadline (one special per day).
            kept.offer(r[1]);
            if (kept.size() > r[0]) kept.poll();                 // too many for the days left: drop the least profitable
        }
        List<Integer> out = new ArrayList<>(kept);
        out.sort(Comparator.reverseOrder());
        return out;
    }

    static long total(List<Integer> profits) {
        long sum = 0;
        for (int p : profits) sum += p;
        return sum;
    }

    // Every subset; a subset fits when, sorted by deadline, its i-th request (1-based) has deadline >= i.
    static long brute(int[][] r) {
        long best = 0;
        for (int mask = 0; mask < 1 << r.length; mask++) {
            List<int[]> pick = new ArrayList<>();
            for (int i = 0; i < r.length; i++) if ((mask >> i & 1) == 1) pick.add(r[i]);
            pick.sort(Comparator.comparingInt(x -> x[0]));
            boolean fits = true;
            long sum = 0;
            for (int i = 0; i < pick.size(); i++) {
                fits &= pick.get(i)[0] >= i + 1;
                sum += pick.get(i)[1];
            }
            if (fits) best = Math.max(best, sum);
        }
        return best;
    }
}
