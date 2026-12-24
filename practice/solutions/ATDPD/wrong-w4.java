// Wrong version w4 of ATDPD: Take or skip by plain recursion (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;
    static int[] w, v;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    static long bestFrom(int i, int room) {                   // the most value from items i.. with this much room
        if (i == w.length) return 0;
        long skip = bestFrom(i + 1, room);
        long take = w[i] <= room ? v[i] + bestFrom(i + 1, room - w[i]) : 0;
        return Math.max(skip, take);
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt(), capacity = nextInt();
        w = new int[n];
        v = new int[n];
        for (int i = 0; i < n; i++) { w[i] = nextInt(); v[i] = nextInt(); }
        System.out.println(bestFrom(0, capacity));
    }
}
