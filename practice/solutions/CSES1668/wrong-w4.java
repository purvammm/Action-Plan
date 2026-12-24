// Wrong version w4 of CSES1668: Scanning every friendship for every pupil (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken());
        int[] a = new int[m], b = new int[m];
        for (int i = 0; i < m; i++) {
            st = new StringTokenizer(in.readLine());
            a[i] = Integer.parseInt(st.nextToken());
            b[i] = Integer.parseInt(st.nextToken());
        }
        int[] team = new int[n + 1];
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        for (int s = 1; s <= n; s++) {
            if (team[s] != 0) continue;
            team[s] = 1;
            queue.add(s);
            while (!queue.isEmpty()) {
                int p = queue.poll();
                for (int i = 0; i < m; i++) {                     // every friendship, for every pupil
                    int f = a[i] == p ? b[i] : b[i] == p ? a[i] : 0;
                    if (f == 0) continue;
                    if (team[f] == 0) { team[f] = 3 - team[p]; queue.add(f); }
                    else if (team[f] == team[p]) { System.out.println("IMPOSSIBLE"); return; }
                }
            }
        }
        StringBuilder out = new StringBuilder();
        for (int p = 1; p <= n; p++) out.append(team[p]).append(p < n ? ' ' : '\n');
        System.out.print(out);
    }
}
