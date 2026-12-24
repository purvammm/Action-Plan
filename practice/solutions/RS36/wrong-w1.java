// Wrong version w1 of RS36: Always taking the larger end (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        StringTokenizer st = new StringTokenizer(in.readLine());
        long[] v = new long[n];
        for (int k = 0; k < n; k++) v[k] = Long.parseLong(st.nextToken());
        int i = 0, j = n - 1;
        long diff = 0;
        boolean railSaathi = true;
        while (i <= j) {
            long take = v[i] >= v[j] ? v[i++] : v[j--];              // the bigger end, every time
            diff += railSaathi ? take : -take;
            railSaathi = !railSaathi;
        }
        System.out.println(diff);
    }
}
