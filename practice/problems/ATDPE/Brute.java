import java.io.*;
import java.util.*;

// Tries every subset of the items (2^n of them), adding weights in long, and keeps the most
// valuable one that fits: fine for the small hidden tests (n <= 22).
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        st.nextToken(); long capacity = (long) st.nval;
        long[] w = new long[n], v = new long[n];
        for (int i = 0; i < n; i++) {
            st.nextToken(); w[i] = (long) st.nval;
            st.nextToken(); v[i] = (long) st.nval;
        }
        long best = 0;
        for (int mask = 0; mask < (1 << n); mask++) {
            long weight = 0, value = 0;
            for (int i = 0; i < n; i++) if ((mask >> i & 1) == 1) { weight += w[i]; value += v[i]; }
            if (weight <= capacity) best = Math.max(best, value);
        }
        System.out.println(best);
    }
}
