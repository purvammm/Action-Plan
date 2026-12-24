import java.io.*;
import java.util.*;

// Relaxes every service again and again until no station's earliest minute improves.
// By induction on the number of services in a journey, the fixed point is the earliest arrival
// at every station. Up to n passes over m services: fine for the small hidden tests.
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        int[] head = new int[5];
        for (int i = 0; i < 5; i++) { st.nextToken(); head[i] = (int) st.nval; }
        int n = head[0], m = head[1], s = head[2], t = head[3], start = head[4];
        int[] from = new int[m], to = new int[m], dep = new int[m], arr = new int[m];
        for (int i = 0; i < m; i++) {
            st.nextToken(); from[i] = (int) st.nval;
            st.nextToken(); to[i] = (int) st.nval;
            st.nextToken(); dep[i] = (int) st.nval;
            st.nextToken(); arr[i] = (int) st.nval;
        }
        int[] best = new int[n + 1];
        Arrays.fill(best, Integer.MAX_VALUE);
        best[s] = start;
        boolean changed = true;
        while (changed) {
            changed = false;
            for (int i = 0; i < m; i++)
                if (best[from[i]] <= dep[i] && arr[i] < best[to[i]]) { best[to[i]] = arr[i]; changed = true; }
        }
        System.out.println(best[t] == Integer.MAX_VALUE ? -1 : best[t]);
    }
}
