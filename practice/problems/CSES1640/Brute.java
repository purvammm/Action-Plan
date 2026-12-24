import java.io.*;
import java.util.*;

// Tries every pair of positions i < j: O(n^2), fine for the small hidden tests.
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        st.nextToken(); long x = (long) st.nval;
        long[] a = new long[n + 1];
        for (int i = 1; i <= n; i++) { st.nextToken(); a[i] = (long) st.nval; }
        for (int i = 1; i <= n; i++)
            for (int j = i + 1; j <= n; j++)
                if (a[i] + a[j] == x) { System.out.println(i + " " + j); return; }
        System.out.println("IMPOSSIBLE");
    }
}
