import java.util.Arrays;

public class Rotate {
    // Reverses a[i..j] inclusive: the two indices walk towards each other and swap.
    static void reverse(int[] a, int i, int j) {
        while (i < j) {
            int t = a[i];
            a[i] = a[j];
            a[j] = t;
            i++;
            j--;
        }
    }

    // Rotates right by k: the last k elements move to the front, in order.
    static void rotateRight(int[] a, int k, boolean show) {
        int n = a.length;
        if (n == 0) return;
        k %= n;                                         // rotating by n changes nothing
        reverse(a, 0, n - 1);
        if (show) System.out.println("reverse all:  " + Arrays.toString(a));
        reverse(a, 0, k - 1);
        if (show) System.out.println("reverse 0..2: " + Arrays.toString(a));
        reverse(a, k, n - 1);
        if (show) System.out.println("reverse 3..6: " + Arrays.toString(a));
    }

    public static void main(String[] args) {
        // Driver ids on a 7-day Rail Saathi duty roster; next week every driver moves 3 days later.
        int[] roster = {101, 102, 103, 104, 105, 106, 107};
        System.out.println("start:        " + Arrays.toString(roster));
        rotateRight(roster, 3, true);

        int[] again = {101, 102, 103, 104, 105, 106, 107};
        rotateRight(again, 10, false);                  // 10 % 7 = 3
        System.out.println("k = 10:       " + Arrays.toString(again));
    }
}
