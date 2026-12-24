import java.util.*;
import java.util.function.*;

// Lesson 21.1 · When greedy is correct. A greedy algorithm makes one choice per step by a fixed
// rule and never undoes it. The invariant to prove ("promising"): after every step, SOME optimal
// solution agrees with all the choices made so far. Prove it with an exchange argument or with
// "greedy stays ahead"; before proving, try to break the rule on small inputs.
class GreedyProofTemplates {

    // Sort, then one pass. The exchange argument decides the key: here, one counter and the total
    // waiting time, where a longer job just before a shorter one can always be swapped for a gain.
    static long totalWaitShortestFirst(int[] durations) {
        int[] d = durations.clone();
        Arrays.sort(d);                                   // what varies: the key the proof justifies
        long served = 0, total = 0;                       // long: n * sum of durations can pass 2^31 - 1
        // Invariant: d[0..i) are served in the order of an optimal schedule; total is their waiting.
        for (int x : d) {
            total += served;                              // this job waits for everything before it
            served += x;
        }
        return total;
    }

    // The habit: compare the rule with an obviously correct brute force on many small inputs and
    // return the first input on which they differ. Generate the inputs smallest first, so that the
    // counterexample you get is one you can trace by hand.
    static <T> Optional<T> firstCounterexample(Iterable<T> inputs, ToLongFunction<T> rule, ToLongFunction<T> brute) {
        for (T in : inputs)
            if (rule.applyAsLong(in) != brute.applyAsLong(in)) return Optional.of(in);
        return Optional.empty();                         // no counterexample found: still not a proof
    }

    // Every int array of length 1..maxLen with values 0..maxValue, shortest first.
    static List<int[]> allArrays(int maxLen, int maxValue) {
        List<int[]> out = new ArrayList<>();
        for (int len = 1; len <= maxLen; len++) {
            int[] a = new int[len];
            while (true) {
                out.add(a.clone());
                int i = len - 1;
                while (i >= 0 && a[i] == maxValue) a[i--] = 0;   // odometer increment
                if (i < 0) break;
                a[i]++;
            }
        }
        return out;
    }

    // A rule to test: change-making, largest coin first (coins in descending order, ending in 1).
    static int greedyCoins(int[] descending, int amount) {
        int pieces = 0;
        for (int c : descending) {
            pieces += amount / c;
            amount %= c;
        }
        return pieces;
    }

    // Its oracle: best[a] = the fewest coins that make a (a DP, lesson 22.1), or -1 if impossible.
    static int fewestCoins(int[] coins, int amount) {
        int[] best = new int[amount + 1];
        Arrays.fill(best, Integer.MAX_VALUE);
        best[0] = 0;
        for (int a = 1; a <= amount; a++)
            for (int c : coins)
                if (c <= a && best[a - c] != Integer.MAX_VALUE) best[a] = Math.min(best[a], best[a - c] + 1);
        return best[amount] == Integer.MAX_VALUE ? -1 : best[amount];
    }
}
