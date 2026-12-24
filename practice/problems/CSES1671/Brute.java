import java.io.*;
import java.util.*;

// Bellman-Ford: relax every flight n - 1 times (stopping early when nothing changes).
// O(n * m), fine for the small hidden tests.
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        st.nextToken(); int m = (int) st.nval;
        int[] a = new int[m], b = new int[m];
        long[] c = new long[m];
        for (int i = 0; i < m; i++) {
            st.nextToken(); a[i] = (int) st.nval;
            st.nextToken(); b[i] = (int) st.nval;
            st.nextToken(); c[i] = (long) st.nval;
        }
        long inf = Long.MAX_VALUE / 4;
        long[] dist = new long[n + 1];
        Arrays.fill(dist, inf);
        dist[1] = 0;
        for (int round = 1; round < n; round++) {
            boolean changed = false;
            for (int i = 0; i < m; i++)
                if (dist[a[i]] < inf && dist[a[i]] + c[i] < dist[b[i]]) { dist[b[i]] = dist[a[i]] + c[i]; changed = true; }
            if (!changed) break;
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 1; i <= n; i++) sb.append(dist[i]).append(i < n ? ' ' : '\n');
        System.out.print(sb);
    }
}
