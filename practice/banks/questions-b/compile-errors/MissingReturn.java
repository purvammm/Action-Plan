// MissingReturn.java · javac rejects a non-void method that can finish without returning a value
// (te-recursion-bugs). verify.mjs checks that compiling it fails with "missing return statement".
public class MissingReturn {
    static int search(int[] a, int lo, int hi, int x) {
        if (lo > hi) return -1;
        int mid = lo + (hi - lo) / 2;
        if (a[mid] == x) return mid;
        if (a[mid] < x) search(a, mid + 1, hi, x);
        else search(a, lo, mid - 1, x);
    }
    public static void main(String[] args) { System.out.println(search(new int[]{10, 20, 30}, 0, 2, 20)); }
}
