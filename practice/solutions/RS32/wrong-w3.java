// Wrong version w3 of RS32: Checking every pair (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        StringTokenizer st = new StringTokenizer(in.readLine());
        long[] w = new long[n];
        for (int i = 0; i < n; i++) w[i] = Long.parseLong(st.nextToken());
        long even = 0, three = 0;
        for (int i = 0; i < n; i++)
            for (int j = i + 1; j < n; j++) {                   // n(n - 1)/2 pairs
                long sum = w[i] + w[j];
                if (sum % 2 == 0) even++;
                if (sum % 3 == 0) three++;
            }
        System.out.println(even + " " + three);
    }
}
