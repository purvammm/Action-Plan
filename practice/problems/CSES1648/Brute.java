import java.io.*;
import java.util.*;

// A plain array of longs: O(1) per update, O(b - a + 1) per sum. Obviously correct.
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        st.nextToken(); int q = (int) st.nval;
        long[] x = new long[n + 1];
        for (int i = 1; i <= n; i++) { st.nextToken(); x[i] = (long) st.nval; }
        StringBuilder sb = new StringBuilder();
        for (int j = 0; j < q; j++) {
            st.nextToken(); int type = (int) st.nval;
            st.nextToken(); int p = (int) st.nval;
            st.nextToken(); int r = (int) st.nval;
            if (type == 1) x[p] = r;
            else {
                long sum = 0;
                for (int i = p; i <= r; i++) sum += x[i];
                sb.append(sum).append('\n');
            }
        }
        System.out.print(sb);
    }
}
