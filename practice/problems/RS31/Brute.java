import java.io.*;
import java.util.*;

// No simulation at all: a counting argument. Before passenger i receives their last ticket (their
// t_i-th), every passenger j in front of them (j <= i, counting i) has received min(t_j, t_i) tickets
// and every passenger behind them min(t_j, t_i - 1). The finishing minute is the total. O(n^2).
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        long[] t = new long[n];
        for (int i = 0; i < n; i++) { st.nextToken(); t[i] = (long) st.nval; }
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) {
            long minute = 0;
            for (int j = 0; j < n; j++) minute += j <= i ? Math.min(t[j], t[i]) : Math.min(t[j], t[i] - 1);
            sb.append(minute).append(i + 1 < n ? ' ' : '\n');
        }
        System.out.print(sb);
    }
}
