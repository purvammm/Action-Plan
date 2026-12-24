import java.io.*;
import java.util.*;

// A different construction for the hidden tests: a depth-first search with an explicit stack,
// starting from the highest-numbered pupil and putting each new group's first pupil in team 2.
// Its answers usually differ from the reference's, which also exercises the checker.
public class Brute {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StreamTokenizer tok = new StreamTokenizer(in);
        tok.nextToken(); int n = (int) tok.nval;
        tok.nextToken(); int m = (int) tok.nval;
        int[] a = new int[m], b = new int[m];
        for (int i = 0; i < m; i++) { tok.nextToken(); a[i] = (int) tok.nval; tok.nextToken(); b[i] = (int) tok.nval; }
        List<List<Integer>> friends = new ArrayList<>();
        for (int p = 0; p <= n; p++) friends.add(new ArrayList<>());
        for (int i = 0; i < m; i++) { friends.get(a[i]).add(b[i]); friends.get(b[i]).add(a[i]); }
        int[] team = new int[n + 1];
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int s = n; s >= 1; s--) {
            if (team[s] != 0) continue;
            team[s] = 2;
            stack.push(s);
            while (!stack.isEmpty()) {
                int p = stack.pop();
                for (int f : friends.get(p)) {
                    if (team[f] == 0) { team[f] = 3 - team[p]; stack.push(f); }
                }
            }
        }
        for (int i = 0; i < m; i++) if (team[a[i]] == team[b[i]]) { System.out.println("IMPOSSIBLE"); return; }
        StringBuilder out = new StringBuilder();
        for (int p = 1; p <= n; p++) out.append(team[p]).append(p < n ? ' ' : '\n');
        System.out.print(out);
    }
}
