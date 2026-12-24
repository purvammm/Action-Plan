import java.util.*;

class Solution {
    public int fewestTrains(int[][] lines, int source, int target) {
        if (source == target) return 0;                                  // no train needed
        Map<Integer, List<Integer>> linesAt = new HashMap<>();           // station -> lines that stop there
        for (int i = 0; i < lines.length; i++)
            for (int s : lines[i]) linesAt.computeIfAbsent(s, k -> new ArrayList<>()).add(i);
        boolean[] boarded = new boolean[lines.length];
        Set<Integer> scanned = new HashSet<>();                          // stations whose lines are queued
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        for (int i : linesAt.getOrDefault(source, List.of())) { boarded[i] = true; queue.add(i); }
        scanned.add(source);
        // Invariant: at the start of round `trains`, the queue holds exactly the lines that can be reached
        // with `trains` boardings and no fewer; every line is queued once, every station scanned once.
        for (int trains = 1; !queue.isEmpty(); trains++) {
            for (int size = queue.size(); size > 0; size--) {
                int line = queue.poll();
                Trace.row("trains", trains, "line", line, "its stations", lines[line].clone(), "still queued", new ArrayList<>(queue)); // @trace
                for (int s : lines[line]) {
                    if (s == target) return trains;
                    if (!scanned.add(s)) continue;                       // its lines were queued already
                    for (int next : linesAt.get(s))
                        if (!boarded[next]) { boarded[next] = true; queue.add(next); }
                }
            }
        }
        return -1;                                                       // no sequence of trains reaches it
    }
}
