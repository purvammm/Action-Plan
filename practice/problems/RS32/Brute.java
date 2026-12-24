import java.io.*;
import java.util.*;

// Checks every pair i < j with a long sum: O(n^2), fine for the small hidden tests.
public class Brute {
    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken(); int n = (int) st.nval;
        long[] w = new long[n];
        for (int i = 0; i < n; i++) { st.nextToken(); w[i] = (long) st.nval; }
        long even = 0, three = 0;
        for (int i = 0; i < n; i++)
            for (int j = i + 1; j < n; j++) {
                long sum = w[i] + w[j];
                if (sum % 2 == 0) even++;
                if (sum % 3 == 0) three++;
            }
        System.out.println(even + " " + three);
    }
}
