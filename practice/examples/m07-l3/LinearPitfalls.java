import java.util.Arrays;

// Three checks for lesson 7.3 (Try it and Common mistakes): prefix counts, the direction of the
// placement loop, and radix sort without the sign-bit flip.
public class LinearPitfalls {
    static int[] prefixCounts(int[] nums, int max) {
        int[] count = new int[max + 1];
        for (int x : nums) count[x]++;
        for (int v = 1; v <= max; v++) count[v] += count[v - 1];
        return count;
    }

    // Counting sort of labelled items by key, placing from the right or from the left.
    static String[] place(int[] keys, String[] labels, int max, boolean fromRight) {
        int[] count = prefixCounts(keys, max);
        String[] out = new String[keys.length];
        for (int t = 0; t < keys.length; t++) {
            int i = fromRight ? keys.length - 1 - t : t;
            out[--count[keys[i]]] = keys[i] + labels[i];
        }
        return out;
    }

    // Base-256 LSD radix sort; flip = false forgets that negative ints have the top bit set.
    static int[] radix(int[] input, boolean flip) {
        int[] a = input.clone(), out = new int[a.length];
        int mask = flip ? Integer.MIN_VALUE : 0;
        for (int shift = 0; shift < 32; shift += 8) {
            int[] count = new int[257];
            for (int x : a) count[(((x ^ mask) >>> shift) & 0xFF) + 1]++;
            for (int v = 0; v < 256; v++) count[v + 1] += count[v];
            for (int x : a) out[count[((x ^ mask) >>> shift) & 0xFF]++] = x;
            int[] t = a; a = out; out = t;
        }
        return a;
    }

    public static void main(String[] args) {
        System.out.println("prefix counts of [3, 1, 3, 0, 1, 3]: " + Arrays.toString(prefixCounts(new int[]{3, 1, 3, 0, 1, 3}, 3)));

        int[] keys = {2, 1, 2, 1};
        String[] labels = {"a", "b", "c", "d"};
        System.out.println("placed from the right: " + Arrays.toString(place(keys, labels, 2, true)));
        System.out.println("placed from the left:  " + Arrays.toString(place(keys, labels, 2, false)));

        int[] delays = {5, -3, 0, 12, -1};
        System.out.println("radix without the flip: " + Arrays.toString(radix(delays, false)));
        System.out.println("radix with the flip:    " + Arrays.toString(radix(delays, true)));
    }
}
