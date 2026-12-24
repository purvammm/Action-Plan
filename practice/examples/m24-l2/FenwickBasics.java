import java.util.*;

public class FenwickBasics {
    // tree is 1-based: tree[i] holds the sum of the lowbit(i) values that end at position i,
    // that is nums[i - lowbit(i) .. i - 1] in 0-based terms. The methods take 0-based indices.
    static long[] tree;

    static void add(int i, long delta, List<String> path) {
        for (i++; i < tree.length; i += i & -i) {
            tree[i] += delta;
            if (path != null) path.add(bits(i));
        }
    }

    static long prefixSum(int i, List<String> path) {            // nums[0] + ... + nums[i]
        long sum = 0;
        for (i++; i > 0; i -= i & -i) {
            sum += tree[i];
            if (path != null) path.add(bits(i));
        }
        return sum;
    }

    static String bits(int i) {
        return i + " (" + String.format("%4s", Integer.toBinaryString(i)).replace(' ', '0') + ")";
    }

    public static void main(String[] args) {
        // Tickets sold so far today at the 8 stations of one Rail Saathi line.
        int[] tickets = {5, 2, 9, 1, 6, 3, 8, 4};
        tree = new long[tickets.length + 1];
        for (int i = 0; i < tickets.length; i++) add(i, tickets[i], null);
        System.out.println("tickets    = " + Arrays.toString(tickets) + "  (stations 0..7)");
        System.out.println("tree[1..8] = " + Arrays.toString(Arrays.copyOfRange(tree, 1, tree.length)));
        for (int i = 1; i < tree.length; i++) {
            int low = i & -i;
            System.out.println("  tree[" + bits(i) + "] lowbit " + low + ": stations " + (i - low) + ".." + (i - 1) + " = " + tree[i]);
        }

        List<String> path = new ArrayList<>();
        long upTo5 = prefixSum(5, path);
        System.out.println("prefixSum(5) reads " + path + " -> " + upTo5);

        path.clear();
        add(2, 4, path);                                           // 4 more tickets at station 2
        System.out.println("add(2, +4) updates " + path);

        long upTo6 = prefixSum(6, null), upTo1 = prefixSum(1, null);
        System.out.println("rangeSum(2, 6) = prefixSum(6) - prefixSum(1) = " + upTo6 + " - " + upTo1 + " = " + (upTo6 - upTo1));
    }
}
