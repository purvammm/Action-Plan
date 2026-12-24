import java.io.*;
import java.util.*;

// Applies every update to every position in its range: O(n) per update, O(1) per query.
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        st.nextToken(); int q = (int) st.nval;
        long[] x = new long[n + 1];
        for (int i = 1; i <= n; i++) { st.nextToken(); x[i] = (long) st.nval; }
        StringBuilder sb = new StringBuilder();
        for (int j = 0; j < q; j++) {
            st.nextToken();
            if ((int) st.nval == 1) {
                st.nextToken(); int a = (int) st.nval;
                st.nextToken(); int b = (int) st.nval;
                st.nextToken(); long u = (long) st.nval;
                for (int i = a; i <= b; i++) x[i] += u;
            } else {
                st.nextToken(); int k = (int) st.nval;
                sb.append(x[k]).append('\n');
            }
        }
        System.out.print(sb);
    }
}
