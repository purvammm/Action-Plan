// Wrong version w3 of RS21: Keeping the first arrival found at a station (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt(), m = nextInt();
        int source = nextInt(), target = nextInt(), startMinute = nextInt();
        List<List<int[]>> leaving = new ArrayList<>(n + 1);
        for (int i = 0; i <= n; i++) leaving.add(new ArrayList<>());            // stations are numbered 1..n
        for (int i = 0; i < m; i++) {
            int from = nextInt(), to = nextInt(), dep = nextInt(), arr = nextInt();
            leaving.get(from).add(new int[]{to, dep, arr});                     // one direct service
        }
        int[] earliest = new int[n + 1];                                        // minutes fit in an int
        Arrays.fill(earliest, Integer.MAX_VALUE);
        earliest[source] = startMinute;
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(e -> e[0]));   // {minute, station}
        pq.add(new int[]{startMinute, source});
        // Invariant: a station polled with minute == earliest[station] is settled: no journey reaches it
        // sooner. Any other entry is a candidate, and it is stale once earliest[station] has dropped below it.
        while (!pq.isEmpty()) {
            int[] top = pq.poll();
            int now = top[0], u = top[1];
            if (now > earliest[u]) continue;                                    // stale: u was settled earlier
            if (u == target) break;                                             // settled, so final
            for (int[] s : leaving.get(u)) {
                if (s[1] < now) continue;                                       // it has already left
                if (earliest[s[0]] == Integer.MAX_VALUE) {      // only the first time a station is reached
                    earliest[s[0]] = s[2];
                    pq.add(new int[]{s[2], s[0]});
                }
            }
        }
        System.out.println(earliest[target] == Integer.MAX_VALUE ? -1 : earliest[target]);
    }
}
