import java.util.*;

class Brute {
    // States are stops (line i at its j-th station). Moves: one hop along the line in either direction
    // for its fare, or a change to any stop of another line at the same station for the fee. Relax every
    // move until nothing changes (Bellman-Ford). O(states * moves), fine for tiny inputs.
    public int cheapestRoute(int n, int[][] lines, int[][] fares, int transferFee, int source, int target) {
        if (source == target) return 0;
        List<int[]> stops = new ArrayList<>();                     // {line, position}
        for (int i = 0; i < lines.length; i++) for (int j = 0; j < lines[i].length; j++) stops.add(new int[]{i, j});
        int s = stops.size();
        long inf = Long.MAX_VALUE / 4;
        long[] best = new long[s];
        Arrays.fill(best, inf);
        for (int a = 0; a < s; a++) if (station(lines, stops.get(a)) == source) best[a] = 0;
        boolean changed = true;
        while (changed) {
            changed = false;
            for (int a = 0; a < s; a++) {
                if (best[a] >= inf) continue;
                int[] p = stops.get(a);
                for (int b = 0; b < s; b++) {
                    int[] q = stops.get(b);
                    long cost = -1;
                    if (p[0] == q[0] && Math.abs(p[1] - q[1]) == 1) cost = fares[p[0]][Math.min(p[1], q[1])];
                    else if (p[0] != q[0] && station(lines, p) == station(lines, q)) cost = transferFee;
                    if (cost >= 0 && best[a] + cost < best[b]) { best[b] = best[a] + cost; changed = true; }
                }
            }
        }
        long answer = inf;
        for (int a = 0; a < s; a++) if (station(lines, stops.get(a)) == target) answer = Math.min(answer, best[a]);
        return answer >= inf ? -1 : (int) answer;
    }

    private int station(int[][] lines, int[] stop) { return lines[stop[0]][stop[1]]; }
}
