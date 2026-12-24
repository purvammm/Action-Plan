import java.util.Arrays;

public class WeightedOffByOne {
    // First index whose prefix sum passes the test, for r in [0, total).
    static int pick(long[] prefix, long r, boolean strict) {
        int lo = 0, hi = prefix.length - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            boolean goLeft = strict ? prefix[mid] > r : prefix[mid] >= r;
            if (goLeft) hi = mid; else lo = mid + 1;
        }
        return lo;
    }

    public static void main(String[] args) {
        long[] prefix = {1, 4, 6};                 // weights 1, 3, 2: a total of 6
        int[] right = new int[3], wrong = new int[3];
        for (long r = 0; r < 6; r++) {             // every value nextLong(6) can return, once each
            right[pick(prefix, r, true)]++;
            wrong[pick(prefix, r, false)]++;
        }
        System.out.println("prefix[mid] > r:  " + Arrays.toString(right));
        System.out.println("prefix[mid] >= r: " + Arrays.toString(wrong));
    }
}
