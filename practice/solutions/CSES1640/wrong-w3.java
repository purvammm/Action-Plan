// Wrong version w3 of CSES1640: Printing positions in the sorted copy (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(st.nextToken()), x = Integer.parseInt(st.nextToken());
        int[] a = new int[n];
        st = new StringTokenizer(in.readLine());
        for (int i = 0; i < n; i++) a[i] = Integer.parseInt(st.nextToken());
        Arrays.sort(a);                                     // the original positions are lost here
        int lo = 0, hi = n - 1;
        while (lo < hi) {
            long sum = (long) a[lo] + a[hi];
            if (sum == x) { System.out.println((lo + 1) + " " + (hi + 1)); return; }
            if (sum < x) lo++; else hi--;
        }
        System.out.println("IMPOSSIBLE");
    }
}
