// Wrong version w1 of CSES1619: Counting who arrives during one customer's stay (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        int[][] stay = new int[n][];
        for (int i = 0; i < n; i++) {
            StringTokenizer st = new StringTokenizer(in.readLine());
            stay[i] = new int[]{Integer.parseInt(st.nextToken()), Integer.parseInt(st.nextToken())};
        }
        Arrays.sort(stay, Comparator.comparingInt(s -> s[0]));
        int[] starts = new int[n];
        for (int i = 0; i < n; i++) starts[i] = stay[i][0];
        int best = 0;
        for (int i = 0; i < n; i++) {
            int lo = i + 1, hi = n;                             // first arrival after customer i leaves
            while (lo < hi) {
                int mid = lo + (hi - lo) / 2;
                if (starts[mid] < stay[i][1]) lo = mid + 1; else hi = mid;
            }
            best = Math.max(best, 1 + (lo - i - 1));            // everyone who arrives during i's stay
        }
        System.out.println(best);
    }
}
