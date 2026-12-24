public class InversionOverflow {
    public static void main(String[] args) {
        int n = 100_000;
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = n - i;                 // strictly decreasing: every pair is an inversion
        int[] tree = new int[n + 1];
        int asInt = 0;
        long asLong = 0;
        for (int j = 0; j < n; j++) {
            int smallerOrEqual = 0;
            for (int i = a[j]; i > 0; i -= i & -i) smallerOrEqual += tree[i];
            asInt += j - smallerOrEqual;                          // the earlier values that are greater
            asLong += j - smallerOrEqual;
            for (int i = a[j]; i <= n; i += i & -i) tree[i]++;
        }
        System.out.println("int counter:  " + asInt);
        System.out.println("long counter: " + asLong);
        System.out.println("n(n - 1)/2:   " + (long) n * (n - 1) / 2);
    }
}
