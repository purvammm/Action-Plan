public class RotateNoMod {
    static void reverse(int[] a, int i, int j) {
        while (i < j) {
            int t = a[i];
            a[i] = a[j];
            a[j] = t;
            i++;
            j--;
        }
    }

    // Three reversals, but without k %= n first.
    static void rotateRight(int[] a, int k) {
        int n = a.length;
        reverse(a, 0, n - 1);
        reverse(a, 0, k - 1);
        reverse(a, k, n - 1);
    }

    public static void main(String[] args) {
        int[] roster = {101, 102, 103, 104, 105, 106, 107};
        try {
            rotateRight(roster, 10);
            System.out.println("no exception");
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("k = 10, n = 7: " + e.getMessage());
        }
    }
}
