public class QuizInversions {
    // The module quiz asks how many inversions [2, 4, 1, 3, 5] has; this is the counting merge sort.
    static long sortCount(int[] a, int[] buf, int lo, int hi) {
        if (hi - lo < 2) return 0;
        int mid = lo + (hi - lo) / 2;
        long count = sortCount(a, buf, lo, mid) + sortCount(a, buf, mid, hi);
        int i = lo, j = mid, k = lo;
        while (i < mid && j < hi) {
            if (a[i] <= a[j]) buf[k++] = a[i++];
            else {
                count += mid - i;
                buf[k++] = a[j++];
            }
        }
        while (i < mid) buf[k++] = a[i++];
        while (j < hi) buf[k++] = a[j++];
        System.arraycopy(buf, lo, a, lo, hi - lo);
        return count;
    }

    public static void main(String[] args) {
        int[] a = {2, 4, 1, 3, 5};
        System.out.println(sortCount(a, new int[a.length], 0, a.length));
    }
}
