import java.util.Arrays;

public class TrInvariant1 {
    // Group coach classes 0, 1 and 2 in one pass.
    // Meant to keep: a[0..lo) are 0, a[lo..i) are 1, a[i..hi] not seen yet, a(hi..] are 2.
    static void group(int[] a) {
        int lo = 0, i = 0, hi = a.length - 1;
        while (i <= hi) {
            if (a[i] == 0) swap(a, lo++, i++);
            else if (a[i] == 2) swap(a, i++, hi--);
            else i++;
        }
    }

    static void swap(int[] a, int x, int y) {
        int t = a[x];
        a[x] = a[y];
        a[y] = t;
    }

    public static void main(String[] args) {
        int[] first = {2, 0, 1};
        int[] second = {1, 2, 0};
        group(first);
        group(second);
        System.out.println(Arrays.toString(first));
        System.out.println(Arrays.toString(second));
    }
}
