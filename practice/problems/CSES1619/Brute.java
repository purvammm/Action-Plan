import java.io.*;
import java.util.*;

// The number of customers inside only rises at an arrival, so the maximum is reached at some
// arrival time t. For every arrival, count the customers with a <= t < b: O(n^2).
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        long[] a = new long[n], b = new long[n];
        for (int i = 0; i < n; i++) { st.nextToken(); a[i] = (long) st.nval; st.nextToken(); b[i] = (long) st.nval; }
        int best = 0;
        for (int i = 0; i < n; i++) {
            int present = 0;
            for (int j = 0; j < n; j++) if (a[j] <= a[i] && a[i] < b[j]) present++;
            best = Math.max(best, present);
        }
        System.out.println(best);
    }
}
