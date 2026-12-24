import java.util.*;

// The DP method on a 1-D problem: the least total cost to reach position n from position 0, where a
// move of k positions (1 <= k <= K) from position i costs cost[i][k - 1].
// The five questions, answered before any code:
//   1. State in words:  best[i] = the least total cost to reach position i from position 0.
//   2. Transition:      the last move into i has some length k, so
//                       best[i] = min over k of best[i - k] + cost[i - k][k - 1].
//   3. Base cases:      best[0] = 0; a state no plan reaches holds INF.
//   4. Order:           best[i] reads only smaller indices, so i increases.
//   5. Answer:          best[n].
// Then: space reduction (keep only the last K values) and reconstruction (store the choices).
class DpMethodTemplate {
    static final long INF = Long.MAX_VALUE / 4;     // "unreachable"; INF + a cost cannot overflow

    // Top-down: the recursion with a memo. memo[i] == -1 means "not computed yet", a value no answer takes.
    static long topDown(int i, long[][] cost, long[] memo) {
        if (i == 0) return 0;                                     // base case
        if (memo[i] != -1) return memo[i];                        // every state is computed once
        long best = INF;
        for (int k = 1; k <= cost[0].length && k <= i; k++)
            best = Math.min(best, topDown(i - k, cost, memo) + cost[i - k][k - 1]);
        return memo[i] = best;
    }

    // Bottom-up: the same values in dependency order. choice[i] records the k that won.
    // Invariant: when best[i] is computed, best[0..i - 1] are final.
    static long bottomUp(long[][] cost, int[] choice) {
        int n = cost.length, K = cost[0].length;
        long[] best = new long[n + 1];
        Arrays.fill(best, INF);
        best[0] = 0;
        for (int i = 1; i <= n; i++) {
            for (int k = 1; k <= K && k <= i; k++) {
                long candidate = best[i - k] + cost[i - k][k - 1];  // what varies: + for counts, max for "most"
                if (candidate < best[i]) {
                    best[i] = candidate;
                    choice[i] = k;
                }
            }
        }
        return best[n];
    }

    // Reconstruction: walk back from the answer through the stored choices (positions, start to end).
    static List<Integer> reconstruct(int[] choice) {
        Deque<Integer> path = new ArrayDeque<>();
        int i = choice.length - 1;
        path.addFirst(i);
        while (i > 0) {
            i -= choice[i];
            path.addFirst(i);
        }
        return new ArrayList<>(path);
    }

    // Space reduction: best[i] reads only the last K cells, so a ring of K + 1 values is enough.
    // It returns the same answer but can no longer rebuild the path (that needs choice[]).
    static long rolling(long[][] cost) {
        int n = cost.length, K = cost[0].length;
        long[] ring = new long[K + 1];
        Arrays.fill(ring, INF);
        ring[0] = 0;                                              // ring[i % (K + 1)] holds best[i]
        for (int i = 1; i <= n; i++) {
            long cur = INF;
            for (int k = 1; k <= K && k <= i; k++) cur = Math.min(cur, ring[(i - k) % (K + 1)] + cost[i - k][k - 1]);
            ring[i % (K + 1)] = cur;
        }
        return ring[n % (K + 1)];
    }
}
