import java.io.*;
import java.util.*;

// Scans every query range: O(n) per query. Obviously correct, and fast enough for the small tests.
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        st.nextToken(); int q = (int) st.nval;
        int[] x = new int[n + 1];
        for (int i = 1; i <= n; i++) { st.nextToken(); x[i] = (int) st.nval; }
        StringBuilder sb = new StringBuilder();
        for (int j = 0; j < q; j++) {
            st.nextToken(); int a = (int) st.nval;
            st.nextToken(); int b = (int) st.nval;
            int best = Integer.MAX_VALUE;
            for (int i = a; i <= b; i++) best = Math.min(best, x[i]);
            sb.append(best).append('\n');
        }
        System.out.print(sb);
    }
}
