import java.util.*;

class Brute {
    // Exhaustive search over schedules, one interval at a time: run any letter that is off
    // cooldown, or stay idle while some letter is still cooling down. (Idling when every remaining
    // letter is ready can always be cut out of a schedule, so it never helps.) Letters with the same
    // copies left and the same wait are interchangeable, so a state is the sorted list of those
    // pairs; the search is memoised on it.
    private int n;
    private final Map<String, Integer> memo = new HashMap<>();

    public int leastInterval(char[] tasks, int n) {
        this.n = n;
        int[] count = new int[26];
        for (char t : tasks) count[t - 'A']++;
        List<int[]> state = new ArrayList<>();
        for (int c : count) if (c > 0) state.add(new int[]{c, 0});   // {copies left, intervals to wait}
        return best(state);
    }

    private int best(List<int[]> state) {
        if (state.isEmpty()) return 0;
        state.sort((x, y) -> x[0] != y[0] ? Integer.compare(x[0], y[0]) : Integer.compare(x[1], y[1]));
        StringBuilder key = new StringBuilder();
        for (int[] s : state) key.append(s[0]).append(',').append(s[1]).append(';');
        Integer known = memo.get(key.toString());
        if (known != null) return known;
        int result = Integer.MAX_VALUE;
        boolean cooling = false;
        for (int i = 0; i < state.size(); i++) {
            if (state.get(i)[1] > 0) { cooling = true; continue; }
            List<int[]> next = new ArrayList<>();                   // run letter i in this interval
            for (int j = 0; j < state.size(); j++) {
                int[] s = state.get(j);
                if (j == i) { if (s[0] > 1) next.add(new int[]{s[0] - 1, n}); }
                else next.add(new int[]{s[0], Math.max(0, s[1] - 1)});
            }
            result = Math.min(result, 1 + best(next));
        }
        if (cooling) {                                              // stay idle for one interval
            List<int[]> next = new ArrayList<>();
            for (int[] s : state) next.add(new int[]{s[0], Math.max(0, s[1] - 1)});
            result = Math.min(result, 1 + best(next));
        }
        memo.put(key.toString(), result);
        return result;
    }
}
