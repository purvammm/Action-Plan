import java.util.*;

// Lesson 17.4 · From search to memoisation. A call may be memoised when its result depends only
// on its parameters (the state), never on the path that led to it. Then each distinct state is
// computed once: time = number of states × work per state.
class MemoTemplates {

    // ONE NUMBER OF STATE: the number of trips from station s to the last station, where
    // legsFrom.get(s) lists the stations one ticket away from s (each larger than s).
    static long trips(List<List<Integer>> legsFrom) {
        long[] memo = new long[legsFrom.size()];
        Arrays.fill(memo, -1);                           // -1 = not computed; 0 is a real answer
        return trips(legsFrom, 0, memo);
    }

    // Invariant: memo[s] is -1 or the number of ways to finish from s.
    private static long trips(List<List<Integer>> legsFrom, int s, long[] memo) {
        if (s == legsFrom.size() - 1) return 1;          // base case before the memo lookup
        if (memo[s] != -1) return memo[s];               // a repeated state: read it
        long ways = 0;
        for (int t : legsFrom.get(s)) ways += trips(legsFrom, t, memo);   // the choices of the search
        return memo[s] = ways;                           // store, then return
    }

    // TWO NUMBERS OF STATE in an array: at most k tickets. The key must hold everything the
    // future depends on: the station and the tickets left.
    static long tripsWithin(List<List<Integer>> legsFrom, int k) {
        long[][] memo = new long[legsFrom.size()][k + 1];
        for (long[] row : memo) Arrays.fill(row, -1);
        return tripsWithin(legsFrom, 0, k, memo);
    }

    private static long tripsWithin(List<List<Integer>> legsFrom, int s, int left, long[][] memo) {
        if (s == legsFrom.size() - 1) return 1;
        if (left == 0) return 0;
        if (memo[s][left] != -1) return memo[s][left];
        long ways = 0;
        for (int t : legsFrom.get(s)) ways += tripsWithin(legsFrom, t, left - 1, memo);
        return memo[s][left] = ways;
    }

    // A SPARSE OR NEGATIVE STATE in a HashMap: pack two ints into one long key. Example: a
    // shunting engine starts at position 0 of a long siding and makes exactly k moves, each one
    // place back or two places forward. In how many ways can it end at position p?
    static long shunts(int k, int p) {
        return shunts(k, 0, p, new HashMap<>());
    }

    // State: (moves left, position). The position can be negative, so it cannot index an array
    // without an offset; a packed long key handles any int.
    private static long shunts(int left, int pos, int p, Map<Long, Long> memo) {
        if (left == 0) return pos == p ? 1 : 0;
        long key = ((long) left << 32) | (pos & 0xffffffffL);   // unique for every (left, pos) pair
        Long known = memo.get(key);                      // get, then put: computeIfAbsent must not recurse
        if (known != null) return known;
        long ways = shunts(left - 1, pos - 1, p, memo) + shunts(left - 1, pos + 2, p, memo);
        memo.put(key, ways);
        return ways;
    }
}
