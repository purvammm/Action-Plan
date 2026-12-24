import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

class MemoTemplates {
    // The recurrence: f(i) = f(i - 1) + f(i - 2), f(0) = 1, f(1) = 2 (the seat patterns of lesson 4.3).

    // Top-down. Invariant: memo[i] is -1 (not computed yet) or exactly f(i), so each state is
    // computed at most once and every other call is an O(1) read.
    static long patterns(int n) {
        long[] memo = new long[n + 1];
        Arrays.fill(memo, -1);                       // a marker that can never be a real answer
        return f(n, memo);
    }
    private static long f(int i, long[] memo) {
        if (i <= 1) return i + 1;                    // base cases first
        if (memo[i] != -1) return memo[i];           // solved before
        long result = f(i - 1, memo) + f(i - 2, memo);
        memo[i] = result;                            // store before returning
        return result;
    }

    // Bottom-up. Invariant: after the iteration for i, dp[0..i] holds f(0..i). Same states, same
    // transitions, so the same time; no call stack at all.
    static long patternsTable(int n) {
        long[] dp = new long[Math.max(2, n + 1)];
        dp[0] = 1;
        dp[1] = 2;
        for (int i = 2; i <= n; i++) dp[i] = dp[i - 1] + dp[i - 2];   // both dependencies are filled
        return dp[n];
    }

    // Rolling: each step reads only the last two values, so two variables replace the table.
    static long patternsRolling(int n) {
        long before = 1, last = 2;                   // f(0) and f(1)
        if (n == 0) return before;
        for (int i = 2; i <= n; i++) {
            long next = last + before;
            before = last;
            last = next;
        }
        return last;
    }

    // A state of several fields (or sparse, or negative): a record as the key of a HashMap.
    // The key must hold everything the answer depends on.
    record State(int station, int ticketsLeft) {}
    // routes(s) = the number of ways to reach station `last` from s.station() using at most
    // s.ticketsLeft() tickets, where one ticket rides one or two stations forward.
    static long routes(State s, int last, Map<State, Long> memo) {
        if (s.station() == last) return 1;
        if (s.station() > last || s.ticketsLeft() == 0) return 0;
        Long known = memo.get(s);                    // get, compute, put: never computeIfAbsent here
        if (known != null) return known;
        long result = routes(new State(s.station() + 1, s.ticketsLeft() - 1), last, memo)
                    + routes(new State(s.station() + 2, s.ticketsLeft() - 1), last, memo);
        memo.put(s, result);
        return result;
    }

    static long routes(int stations, int tickets) {
        return routes(new State(0, tickets), stations - 1, new HashMap<>());
    }
}
