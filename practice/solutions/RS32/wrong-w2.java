// Wrong version w2 of RS32: Pairing equal remainders for 3 as well (generated from the reference by tools/run-java.mjs)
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
        long[] byTwo = new long[2], byThree = new long[3];   // how many weights leave each remainder
        // Invariant: after i weights are read, byTwo[r] and byThree[r] count the weights read so far
        // whose remainder is r when divided by 2 and by 3.
        for (int i = 0; i < n; i++) {
            int w = nextInt();
            byTwo[w % 2]++;
            byThree[w % 3]++;
        }
        // An even sum needs equal remainders mod 2; a multiple of 3 needs remainders (0, 0) or (1, 2).
        long even = pairs(byTwo[0]) + pairs(byTwo[1]);
        long three = pairs(byThree[0]) + pairs(byThree[1]) + pairs(byThree[2]);   // same remainder, as for 2
        System.out.println(even + " " + three);
    }

    private static long pairs(long c) {                      // unordered pairs among c coaches
        return c * (c - 1) / 2;
    }
}
