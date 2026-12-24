public class Overflow {
    public static void main(String[] args) {
        // Bounds of an answer range, as in binary search on the answer (lesson 8.4).
        int lo = 1_500_000_000, hi = 2_000_000_000;
        System.out.println("(lo + hi) / 2      = " + (lo + hi) / 2);
        System.out.println("lo + (hi - lo) / 2 = " + (lo + (hi - lo) / 2));
        System.out.println("(lo + hi) >>> 1    = " + ((lo + hi) >>> 1));

        // An assignment is an expression: chained assignments run from right to left.
        int left = 2, right = 3;
        int mid = left = (right - left) / 2;
        System.out.println("int mid = left = (right - left) / 2 with left = 2, right = 3: mid = " + mid + ", left = " + left);
    }
}
