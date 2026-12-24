// Wrong version w2 of CSES1640: Checking every pair (generated from the reference by tools/run-java.mjs)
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
        for (int i = 0; i < n; i++)
            for (int j = i + 1; j < n; j++)                 // n(n - 1)/2 pairs
                if (a[i] + a[j] == x) { System.out.println((i + 1) + " " + (j + 1)); return; }
        System.out.println("IMPOSSIBLE");
    }
}
