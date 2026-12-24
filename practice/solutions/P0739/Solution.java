import java.util.*;

class Solution {
    public int[] dailyTemperatures(int[] temperatures) {
        int n = temperatures.length;
        int[] answer = new int[n];                           // days never answered keep 0
        ArrayDeque<Integer> waiting = new ArrayDeque<>();    // days that have not seen a warmer day
        // Invariant: waiting holds every day before i with no warmer day yet, latest on top, and
        // their temperatures never increase from the bottom to the top.
        for (int i = 0; i < n; i++) {
            List<String> resolved = new ArrayList<>(); // @trace
            while (!waiting.isEmpty() && temperatures[waiting.peek()] < temperatures[i]) {
                int j = waiting.pop();
                answer[j] = i - j;                           // day i is the first warmer day after j
                resolved.add(j + " waits " + (i - j)); // @trace
            }
            waiting.push(i);
            Trace.row("day", i, "temp", temperatures[i], "answered now", resolved, "waiting, top first (day:temp)", show(waiting, temperatures)); // @trace
        }
        return answer;
    }

    private static List<String> show(ArrayDeque<Integer> stack, int[] t) { List<String> out = new ArrayList<>(); for (int j : stack) out.add(j + ":" + t[j]); return out; } // @trace
}
