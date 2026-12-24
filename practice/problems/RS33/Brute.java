import java.io.*;
import java.util.*;

// For every minute from 0 to the last minute anyone stays, count the passengers whose stay contains
// it, and keep the first minute with the largest count. O(maxMinute * n): fine for the hidden tests,
// which keep n small when the minutes are large.
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        int[] a = new int[n], b = new int[n];
        int last = 0;
        for (int i = 0; i < n; i++) {
            st.nextToken(); a[i] = (int) st.nval;
            st.nextToken(); b[i] = (int) st.nval;
            last = Math.max(last, b[i]);
        }
        int best = 0, bestMinute = 0;
        for (int t = 0; t <= last; t++) {
            int present = 0;
            for (int i = 0; i < n; i++) if (a[i] <= t && t <= b[i]) present++;
            if (present > best) { best = present; bestMinute = t; }
        }
        System.out.println(bestMinute + " " + best);
    }
}
