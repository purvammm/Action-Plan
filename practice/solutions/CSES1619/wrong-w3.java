// Wrong version w3 of CSES1619: Counting everyone at every arrival (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        int[] a = new int[n], b = new int[n];
        for (int i = 0; i < n; i++) {
            StringTokenizer st = new StringTokenizer(in.readLine());
            a[i] = Integer.parseInt(st.nextToken());
            b[i] = Integer.parseInt(st.nextToken());
        }
        int best = 0;
        for (int i = 0; i < n; i++) {                           // the peak is at some arrival
            int present = 0;
            for (int j = 0; j < n; j++) if (a[j] <= a[i] && a[i] < b[j]) present++;
            best = Math.max(best, present);
        }
        System.out.println(best);
    }
}
