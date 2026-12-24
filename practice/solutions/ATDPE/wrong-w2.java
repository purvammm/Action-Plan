// Wrong version w2 of ATDPE: An int table of weights (generated from the reference by tools/run-java.mjs)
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
        int n = nextInt(), capacity = nextInt();
        int[] weight = new int[n], value = new int[n];
        int totalValue = 0;
        for (int i = 0; i < n; i++) {
            weight[i] = nextInt();
            value[i] = nextInt();
            totalValue += value[i];
        }
        int[] minWeight = new int[totalValue + 1];            // every weight fits in an int...
        Arrays.fill(minWeight, Integer.MAX_VALUE);
        minWeight[0] = 0;
        for (int i = 0; i < n; i++)
            for (int s = totalValue; s >= value[i]; s--)
                if (minWeight[s - value[i]] != Integer.MAX_VALUE)  // the sentinel is never added to
                    minWeight[s] = Math.min(minWeight[s], minWeight[s - value[i]] + weight[i]);   // ...but sums are not
        int best = 0;
        for (int s = 0; s <= totalValue; s++)
            if (minWeight[s] <= capacity) best = s;
        System.out.println(best);
    }
}
