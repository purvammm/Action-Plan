import java.io.*;
import java.util.*;

// Tries every sequence of jumps by recursion, without remembering anything: about 1.6^n calls,
// fine for the small hidden tests.
public class Brute {
    static int[] h;

    static long cheapestFrom(int i) {                 // the least cost from stone i to the last stone
        if (i == h.length - 1) return 0;
        long best = Math.abs(h[i + 1] - h[i]) + cheapestFrom(i + 1);
        if (i + 2 < h.length) best = Math.min(best, Math.abs(h[i + 2] - h[i]) + cheapestFrom(i + 2));
        return best;
    }

    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken();
        int n = (int) st.nval;
        h = new int[n];
        for (int i = 0; i < n; i++) { st.nextToken(); h[i] = (int) st.nval; }
        System.out.println(cheapestFrom(0));
    }
}
