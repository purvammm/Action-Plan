// Wrong version w2 of CSES1619: Recording the peak before counting the arrival (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt();
        int[] arrive = new int[n], leave = new int[n];
        for (int i = 0; i < n; i++) {
            arrive[i] = nextInt();
            leave[i] = nextInt();
        }
        Arrays.sort(arrive);                       // who leaves does not matter, only when
        Arrays.sort(leave);
        int inside = 0, best = 0, j = 0;
        // Invariant: after arrival i is handled, j departures happened before arrive[i] and inside is
        // the number of customers present just after arrive[i]; best is the largest such count so far.
        for (int i = 0; i < n; i++) {
            while (leave[j] < arrive[i]) {         // j <= i here: only earlier arrivals can have left
                inside--;
                j++;
            }
            best = Math.max(best, inside);         // recorded before the arrival is counted
            inside++;
        }
        System.out.println(best);
    }
}
