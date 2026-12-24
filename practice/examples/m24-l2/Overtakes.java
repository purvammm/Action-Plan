import java.util.*;

public class Overtakes {
    static void add(int[] tree, int i) {                         // one more train with rank i (1-based)
        for (; i < tree.length; i += i & -i) tree[i]++;
    }

    static int prefix(int[] tree, int i) {                       // trains so far with rank 1..i
        int sum = 0;
        for (; i > 0; i -= i & -i) sum += tree[i];
        return sum;
    }

    public static void main(String[] args) {
        // Trains leave Ahmedabad in this order; arrival at Mumbai Central in minutes after midnight.
        // An overtake is a pair i < j where train j, which left later, arrives strictly earlier.
        int[] arrival = {905, 640, 1210, 640, 875, 1005, 590};
        int n = arrival.length;

        // Coordinate compression: sorted distinct values, rank = position + 1 (a Fenwick tree starts at 1).
        int[] sorted = arrival.clone();
        Arrays.sort(sorted);
        int m = 0;
        for (int i = 0; i < n; i++) if (i == 0 || sorted[i] != sorted[i - 1]) sorted[m++] = sorted[i];
        int[] rank = new int[n];
        for (int i = 0; i < n; i++) rank[i] = Arrays.binarySearch(sorted, 0, m, arrival[i]) + 1;
        System.out.println("arrivals        = " + Arrays.toString(arrival));
        System.out.println("sorted distinct = " + Arrays.toString(Arrays.copyOf(sorted, m)));
        System.out.println("ranks           = " + Arrays.toString(rank));

        // Walk in departure order. Invariant: before train j, the tree counts the ranks of trains 0..j-1.
        // Earlier trains arriving strictly later = trains so far - those with rank <= rank[j].
        int[] tree = new int[m + 1];
        int[] overtaken = new int[n];
        long total = 0;                                          // up to n(n-1)/2: a long for large n
        for (int j = 0; j < n; j++) {
            overtaken[j] = j - prefix(tree, rank[j]);
            total += overtaken[j];
            add(tree, rank[j]);
            System.out.println("train " + j + " (arrives " + arrival[j] + ", rank " + rank[j] + "): overtakes " + overtaken[j]
                    + ", tree = " + Arrays.toString(Arrays.copyOfRange(tree, 1, tree.length)));
        }
        long brute = 0;
        for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++) if (arrival[j] < arrival[i]) brute++;
        System.out.println("overtakes per train = " + Arrays.toString(overtaken));
        System.out.println("total overtakes = " + total + ", brute force = " + brute);
    }
}
