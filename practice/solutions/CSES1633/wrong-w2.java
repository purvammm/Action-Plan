// Wrong version w2 of CSES1633: Taking the remainder only at the end (generated from the reference by tools/run-java.mjs)
import java.io.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        long[] ways = new long[n + 1];
        ways[0] = 1;
        for (int s = 1; s <= n; s++)
            for (int face = 1; face <= 6 && face <= s; face++) ways[s] += ways[s - face];   // exact counts
        System.out.println(ways[n] % 1_000_000_007);             // too late: the counts overflowed
    }
}
