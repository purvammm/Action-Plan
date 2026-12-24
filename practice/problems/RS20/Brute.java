import java.io.*;
import java.util.*;

// Compares every pair of trains for a common station, then counts the groups with a BFS over
// trains. O(n^2 * k) time, fine for the small hidden tests.
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        List<Set<Integer>> stops = new ArrayList<>();
        for (int t = 0; t < n; t++) {
            st.nextToken(); int k = (int) st.nval;
            Set<Integer> s = new HashSet<>();
            for (int j = 0; j < k; j++) { st.nextToken(); s.add((int) st.nval); }
            stops.add(s);
        }
        boolean[] seen = new boolean[n];
        int groups = 0, largest = 0;
        for (int start = 0; start < n; start++) {
            if (seen[start]) continue;
            groups++;
            int count = 0;
            ArrayDeque<Integer> queue = new ArrayDeque<>();
            queue.add(start);
            seen[start] = true;
            while (!queue.isEmpty()) {
                int t = queue.poll();
                count++;
                for (int u = 0; u < n; u++)
                    if (!seen[u] && !Collections.disjoint(stops.get(t), stops.get(u))) { seen[u] = true; queue.add(u); }
            }
            largest = Math.max(largest, count);
        }
        System.out.println(groups + " " + largest);
    }
}
