import java.util.*;

public class TieBreak {
    // The Try it values: the tails array for [2, 6, 3, 4, 1, 5], and the envelope sort's tie-break.
    static int lis(int[] a, boolean print) {
        int[] tails = new int[a.length];
        int len = 0;
        for (int x : a) {
            int pos = Arrays.binarySearch(tails, 0, len, x);
            if (pos < 0) pos = -(pos + 1);
            tails[pos] = x;
            if (pos == len) len++;
        }
        if (print) System.out.println("tails = " + Arrays.toString(Arrays.copyOf(tails, len)) + ", length " + len);
        return len;
    }

    static int nest(int[][] boxes, boolean heightDescending) {
        int[][] s = boxes.clone();
        Arrays.sort(s, (p, q) -> p[0] != q[0] ? Integer.compare(p[0], q[0])
                                              : heightDescending ? Integer.compare(q[1], p[1]) : Integer.compare(p[1], q[1]));
        return lis(Arrays.stream(s).mapToInt(b -> b[1]).toArray(), false);
    }

    public static void main(String[] args) {
        lis(new int[] {2, 6, 3, 4, 1, 5}, true);
        int[][] boxes = {{4, 5}, {4, 6}};
        System.out.println("boxes 4x5 and 4x6: ascending tie-break " + nest(boxes, false) + ", descending tie-break " + nest(boxes, true));
    }
}
