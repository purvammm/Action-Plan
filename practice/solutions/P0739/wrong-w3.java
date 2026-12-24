// Wrong version w3 of P0739: Recording the warmer day's index instead of the wait (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] dailyTemperatures(int[] temperatures) {
        int n = temperatures.length;
        int[] answer = new int[n];                           // days never answered keep 0
        ArrayDeque<Integer> waiting = new ArrayDeque<>();    // days that have not seen a warmer day
        // Invariant: waiting holds every day before i with no warmer day yet, latest on top, and
        // their temperatures never increase from the bottom to the top.
        for (int i = 0; i < n; i++) {
            while (!waiting.isEmpty() && temperatures[waiting.peek()] < temperatures[i]) {
                int j = waiting.pop();
                answer[j] = i;                               // the index of the warmer day
            }
            waiting.push(i);
        }
        return answer;
    }

}
