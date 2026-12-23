import java.util.Arrays;

public class PrefixDemo {
    public static void main(String[] args) {
        // Passengers boarding at each of 8 stations on one Rail Saathi run.
        int[] boarding = {12, 0, 7, 3, 9, 0, 4, 5};

        // prefix[i] = boarding[0] + ... + boarding[i - 1], so prefix[0] = 0.
        long[] prefix = new long[boarding.length + 1];
        for (int i = 0; i < boarding.length; i++) prefix[i + 1] = prefix[i] + boarding[i];
        System.out.println("prefix = " + Arrays.toString(prefix));

        // Boarding at stations 2..5 inclusive is prefix[6] - prefix[2].
        System.out.println("stations 2..5: " + (prefix[6] - prefix[2]));

        // Difference array: each group books seats on route segments l..r inclusive.
        int segments = 8;
        int[] diff = new int[segments + 1];
        int[][] groups = {{1, 4, 20}, {3, 6, 15}, {0, 2, 5}};
        for (int[] g : groups) {
            diff[g[0]] += g[2];          // the group gets on before segment l
            diff[g[1] + 1] -= g[2];      // and gets off after segment r
        }
        int[] onBoard = new int[segments];
        int running = 0;
        for (int i = 0; i < segments; i++) {
            running += diff[i];
            onBoard[i] = running;
        }
        System.out.println("on board per segment = " + Arrays.toString(onBoard));
    }
}
