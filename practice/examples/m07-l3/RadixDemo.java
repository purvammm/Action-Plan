import java.util.Arrays;
import java.util.Random;

// LSD radix sort (lesson 7.3): one stable counting sort per digit, least significant first.
public class RadixDemo {
    // Part 1: base 10 on three-digit train codes, printing every pass.
    static void radixBase10(int[] a, int digits) {
        int[] out = new int[a.length];
        for (int d = 0, place = 1; d < digits; d++, place *= 10) {
            int[] count = new int[10];
            for (int x : a) count[x / place % 10]++;
            for (int v = 1; v < 10; v++) count[v] += count[v - 1];
            for (int i = a.length - 1; i >= 0; i--) out[--count[a[i] / place % 10]] = a[i];
            System.arraycopy(out, 0, a, 0, a.length);
            System.out.println("after digit " + (d + 1) + ": " + Arrays.toString(a));
        }
    }

    // Part 2: any int, base 256, four passes. Flipping the sign bit turns signed order into
    // unsigned order, so negative values come first.
    static void radixSort(int[] a) {
        int n = a.length;
        int[] out = new int[n];
        for (int shift = 0; shift < 32; shift += 8) {
            int[] count = new int[257];
            for (int x : a) count[(((x ^ Integer.MIN_VALUE) >>> shift) & 0xFF) + 1]++;
            for (int v = 0; v < 256; v++) count[v + 1] += count[v];   // count[v] = first slot of byte v
            for (int x : a) out[count[((x ^ Integer.MIN_VALUE) >>> shift) & 0xFF]++] = x;  // left to right: stable
            int[] t = a; a = out; out = t;                            // four passes: ends in the caller's array
        }
    }

    public static void main(String[] args) {
        int[] codes = {329, 457, 657, 839, 436, 720, 355};
        System.out.println("codes:         " + Arrays.toString(codes));
        radixBase10(codes, 3);

        int[] small = {5, -3, 12, 0, -2147483648, 2147483647, -3};
        radixSort(small);
        System.out.println("base 256:      " + Arrays.toString(small));

        int[] big = new Random(7).ints(1_000_000).toArray();
        int[] expected = big.clone();
        Arrays.sort(expected);
        radixSort(big);
        System.out.println("10^6 random ints equal Arrays.sort: " + Arrays.equals(big, expected));
    }
}
