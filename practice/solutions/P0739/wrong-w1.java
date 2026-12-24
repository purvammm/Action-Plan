// Wrong version w1 of P0739: Treating an equal day as warmer (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] dailyTemperatures(int[] temperatures) {
        int n = temperatures.length;
        int[] answer = new int[n];                           // days never answered keep 0
        ArrayDeque<Integer> waiting = new ArrayDeque<>();    // days that have not seen a warmer day
        // Invariant: waiting holds every day before i with no warmer day yet, latest on top, and
        // their temperatures never increase from the bottom to the top.
        for (int i = 0; i < n; i++) {
            while (!waiting.isEmpty() && temperatures[waiting.peek()] <= temperatures[i]) {
                int j = waiting.pop();
                answer[j] = i - j;                           // day i is the first warmer day after j
            }
            waiting.push(i);
        }
        return answer;
    }

}
