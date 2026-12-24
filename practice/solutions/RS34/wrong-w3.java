// Wrong version w3 of RS34: Trying every capacity in turn (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(st.nextToken()), w = Integer.parseInt(st.nextToken());
        int[] p = new int[n];
        st = new StringTokenizer(in.readLine());
        long heaviest = 0;
        for (int i = 0; i < n; i++) { p[i] = Integer.parseInt(st.nextToken()); heaviest = Math.max(heaviest, p[i]); }
        long cap = heaviest;
        while (wagonsNeeded(p, cap) > w) cap++;                        // one capacity at a time
        System.out.println(cap);
    }

    private static int wagonsNeeded(int[] p, long cap) {
        int wagons = 1;
        long load = 0;
        for (int x : p) {
            if (load + x > cap) { wagons++; load = 0; }
            load += x;
        }
        return wagons;
    }
}
