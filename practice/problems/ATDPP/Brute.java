import java.io.*;
import java.math.BigInteger;
import java.util.*;

// Counts the colourings without modular arithmetic. Up to 20 vertices it tries all 2^n colourings
// and checks every edge. Larger trees are counted exactly with BigInteger products on a recursive
// DFS, reduced only once at the end, so this oracle shares neither the modular arithmetic nor the
// iterative traversal of the reference. (The harness runs it with a 64 MB stack.)
public class Brute {
    static List<List<Integer>> adj = new ArrayList<>();

    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken();
        int n = (int) st.nval;
        int[][] edges = new int[n - 1][2];
        for (int v = 0; v <= n; v++) adj.add(new ArrayList<>());
        for (int e = 0; e < n - 1; e++) {
            st.nextToken(); edges[e][0] = (int) st.nval;
            st.nextToken(); edges[e][1] = (int) st.nval;
            adj.get(edges[e][0]).add(edges[e][1]);
            adj.get(edges[e][1]).add(edges[e][0]);
        }
        BigInteger count;
        if (n <= 20) {
            long valid = 0;
            for (int mask = 0; mask < (1 << n); mask++) {        // bit v - 1 set: vertex v is black
                boolean ok = true;
                for (int[] e : edges) if ((mask >> (e[0] - 1) & 1) == 1 && (mask >> (e[1] - 1) & 1) == 1) { ok = false; break; }
                if (ok) valid++;
            }
            count = BigInteger.valueOf(valid);
        } else {
            BigInteger[] r = count(1, 0);
            count = r[0].add(r[1]);
        }
        System.out.println(count.mod(BigInteger.valueOf(1_000_000_007L)));
    }

    // {colourings with v white, colourings with v black} for the subtree of v, exactly.
    static BigInteger[] count(int v, int parent) {
        BigInteger white = BigInteger.ONE, black = BigInteger.ONE;
        for (int u : adj.get(v)) {
            if (u == parent) continue;
            BigInteger[] c = count(u, v);
            white = white.multiply(c[0].add(c[1]));
            black = black.multiply(c[0]);
        }
        return new BigInteger[]{white, black};
    }
}
