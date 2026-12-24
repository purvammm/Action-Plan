// Wrong version w1 of CSES1668: Colouring only pupil 1's group (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken());
        List<List<Integer>> friends = new ArrayList<>(n + 1);
        for (int p = 0; p <= n; p++) friends.add(new ArrayList<>());
        for (int i = 0; i < m; i++) {
            st = new StringTokenizer(in.readLine());
            int a = Integer.parseInt(st.nextToken()), b = Integer.parseInt(st.nextToken());
            friends.get(a).add(b);                        // a friendship goes both ways
            friends.get(b).add(a);
        }
        int[] team = new int[n + 1];                      // 0 = no team yet, otherwise 1 or 2
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        for (int s = 1; s <= 1; s++) {
            if (team[s] != 0) continue;                   // already placed with an earlier group
            team[s] = 1;                                  // a new group: its lowest pupil goes to team 1
            queue.add(s);
            // Invariant: every pupil with a team is in the other team from the pupil who placed
            // them, and every friendship of an already polled pupil joins the two teams.
            while (!queue.isEmpty()) {
                int p = queue.poll();
                for (int f : friends.get(p)) {
                    if (team[f] == 0) {
                        team[f] = 3 - team[p];            // forced: the other team, set when queued
                        queue.add(f);
                    } else if (team[f] == team[p]) {
                        System.out.println("IMPOSSIBLE"); // two friends forced together: an odd cycle
                        return;
                    }
                }
            }
        }
        StringBuilder out = new StringBuilder();
        for (int p = 1; p <= n; p++) out.append(team[p]).append(p < n ? ' ' : '\n');
        System.out.print(out);
    }
}
