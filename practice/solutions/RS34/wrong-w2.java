// Wrong version w2 of RS34: Keeping a wagon's load in an int (generated from the reference by tools/run-java.mjs)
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
        int n = nextInt(), w = nextInt();
        int[] p = new int[n];
        long heaviest = 0, total = 0;                 // the total can reach 2*10^14
        for (int i = 0; i < n; i++) {
            p[i] = nextInt();
            heaviest = Math.max(heaviest, p[i]);
            total += p[i];
        }
        long lo = heaviest, hi = total;              // the answer lies in [heaviest, total]
        // Invariant: capacity hi is enough, and no capacity below lo is.
        while (lo < hi) {
            long mid = lo + (hi - lo) / 2;
            if (wagonsNeeded(p, mid) <= w) hi = mid;  // mid works: the answer is mid or smaller
            else lo = mid + 1;                        // mid fails, and so does everything below it
        }
        System.out.println(lo);
    }

    // Fills the wagons in order, closing a wagon only when the next parcel does not fit.
    // Needs cap >= the heaviest parcel, which the search guarantees.
    private static int wagonsNeeded(int[] p, long cap) {
        int wagons = 1;
        int load = 0;                                 // a wagon's load can pass 2^31 - 1
        for (int x : p) {
            if (load + x > cap) {
                wagons++;
                load = 0;
            }
            load += x;
        }
        return wagons;
    }
}
