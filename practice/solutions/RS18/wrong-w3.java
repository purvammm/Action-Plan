// Wrong version w3 of RS18: Changing lines by visiting every other stop at the station (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int cheapestRoute(int n, int[][] lines, int[][] fares, int transferFee, int source, int target) {
        if (source == target) return 0;
        List<int[]> stops = new ArrayList<>();                     // {line, position}
        List<List<Integer>> stopsAt = new ArrayList<>();
        for (int s = 0; s < n; s++) stopsAt.add(new ArrayList<>());
        int[][] idOf = new int[lines.length][];
        for (int i = 0; i < lines.length; i++) {
            idOf[i] = new int[lines[i].length];
            for (int j = 0; j < lines[i].length; j++) {
                idOf[i][j] = stops.size();
                stopsAt.get(lines[i][j]).add(stops.size());
                stops.add(new int[]{i, j});
            }
        }
        int[] dist = new int[stops.size()];
        Arrays.fill(dist, Integer.MAX_VALUE);
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));
        for (int id : stopsAt.get(source)) { dist[id] = 0; pq.add(new int[]{0, id}); }
        while (!pq.isEmpty()) {
            int[] top = pq.poll();
            int d = top[0], u = top[1];
            if (d > dist[u]) continue;
            int line = stops.get(u)[0], pos = stops.get(u)[1], station = lines[line][pos];
            if (station == target) return d;
            List<int[]> moves = new ArrayList<>();
            if (pos > 0) moves.add(new int[]{idOf[line][pos - 1], fares[line][pos - 1]});
            if (pos + 1 < lines[line].length) moves.add(new int[]{idOf[line][pos + 1], fares[line][pos]});
            for (int other : stopsAt.get(station))                  // a change to every other line here
                if (other != u) moves.add(new int[]{other, transferFee});
            for (int[] mv : moves) {
                int nd = d + mv[1];
                if (nd < dist[mv[0]]) { dist[mv[0]] = nd; pq.add(new int[]{nd, mv[0]}); }
            }
        }
        return -1;
    }
}
