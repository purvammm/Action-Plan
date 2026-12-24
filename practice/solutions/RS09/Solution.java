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
            List<Integer> overtaken = new ArrayList<>(); // @trace
            while (!waiting.isEmpty() && arrival[waiting.peek()] > arrival[i]) {
                overtaken.add(waiting.peek()); // @trace
                answer[waiting.pop()] = i;                     // train i is the first to arrive before it
            }
            waiting.push(i);
            Trace.row("train", i, "arrival", arrival[i], "overtakes now", overtaken, "waiting, top first (train:arrival)", show(waiting, arrival)); // @trace
        }
        return answer;
    }

    private static List<String> show(ArrayDeque<Integer> stack, int[] a) { List<String> out = new ArrayList<>(); for (int j : stack) out.add(j + ":" + a[j]); return out; } // @trace
}
