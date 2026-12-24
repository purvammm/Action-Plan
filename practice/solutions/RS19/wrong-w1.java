// Wrong version w1 of RS19: A BFS over stations that counts stops (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int fewestTrains(int[][] lines, int source, int target) {
        Map<Integer, List<Integer>> next = new HashMap<>();          // station -> neighbouring stations
        for (int[] line : lines)
            for (int j = 0; j + 1 < line.length; j++) {
                next.computeIfAbsent(line[j], k -> new ArrayList<>()).add(line[j + 1]);
                next.computeIfAbsent(line[j + 1], k -> new ArrayList<>()).add(line[j]);
            }
        Map<Integer, Integer> steps = new HashMap<>();
        steps.put(source, 0);
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        queue.add(source);
        while (!queue.isEmpty()) {
            int s = queue.poll();
            if (s == target) return steps.get(s);                    // hops travelled
            for (int t : next.getOrDefault(s, List.of()))
                if (!steps.containsKey(t)) { steps.put(t, steps.get(s) + 1); queue.add(t); }
        }
        return -1;
    }
}
