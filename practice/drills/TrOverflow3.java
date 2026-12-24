import java.util.Arrays;

public class TrOverflow3 {
    public static void main(String[] args) {
        final int INF = Integer.MAX_VALUE;
        int[] dist = {0, INF, INF};
        // Relax the edge 1 -> 2 (fare 5) before station 1 has been reached.
        int via = dist[1] + 5;
        if (via < dist[2]) dist[2] = via;
        // Relax the edge 0 -> 1 (fare 7).
        if (dist[0] + 7 < dist[1]) dist[1] = dist[0] + 7;
        System.out.println(Arrays.toString(dist));
    }
}
