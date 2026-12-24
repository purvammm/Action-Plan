// Wrong version w1 of RS09: Counting an equal arrival as overtaking (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] firstOvertaker(int[] arrival) {
        int n = arrival.length;
        int[] answer = new int[n];
        Arrays.fill(answer, -1);                               // trains that are never overtaken
        ArrayDeque<Integer> waiting = new ArrayDeque<>();      // trains not yet overtaken, latest on top
        // Invariant: waiting holds every train before i that no later train has overtaken yet, latest on
        // top, and their arrival times never decrease from the bottom to the top.
        for (int i = 0; i < n; i++) {
            while (!waiting.isEmpty() && arrival[waiting.peek()] >= arrival[i]) {
                answer[waiting.pop()] = i;                     // train i is the first to arrive before it
            }
            waiting.push(i);
        }
        return answer;
    }

}
