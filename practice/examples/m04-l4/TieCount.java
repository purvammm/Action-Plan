public class TieCount {
    static long sortCount(int[] a, int[] buf, int lo, int hi, boolean strict) {
        if (hi - lo < 2) return 0;
        int mid = lo + (hi - lo) / 2;
        long count = sortCount(a, buf, lo, mid, strict) + sortCount(a, buf, mid, hi, strict);
        int i = lo, j = mid, k = lo;
        while (i < mid && j < hi) {
            boolean takeLeft = strict ? a[i] < a[j] : a[i] <= a[j];
            if (takeLeft) buf[k++] = a[i++];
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
        System.out.println("with <  on [2, 2]: " + sortCount(new int[]{2, 2}, new int[2], 0, 2, true));
        System.out.println("with <= on [2, 2]: " + sortCount(new int[]{2, 2}, new int[2], 0, 2, false));
    }
}
