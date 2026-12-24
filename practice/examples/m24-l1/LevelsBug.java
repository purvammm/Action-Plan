public class LevelsBug {
    static int[][] build(int[] nums, int levels) {
        int n = nums.length;
        int[][] min = new int[levels][];
        min[0] = nums.clone();
        for (int k = 1; k < levels; k++) {
            min[k] = new int[n - (1 << k) + 1];
            for (int i = 0; i + (1 << k) <= n; i++) min[k][i] = Math.min(min[k - 1][i], min[k - 1][i + (1 << (k - 1))]);
        }
        return min;
    }

    static int query(int[][] min, int l, int r) {
        int k = 31 - Integer.numberOfLeadingZeros(r - l + 1);
        return Math.min(min[k][l], min[k][r - (1 << k) + 1]);
    }

    public static void main(String[] args) {
        int[] nums = {6, 3, 8, 1, 9, 4, 7, 5};                       // n = 8, a power of two
        int n = nums.length;
        int buggy = 31 - Integer.numberOfLeadingZeros(n), fixed = 32 - Integer.numberOfLeadingZeros(n);
        System.out.println("n = " + n + ": levels needed " + fixed + ", buggy formula gives " + buggy);
        try {
            System.out.println("query [0, 7] = " + query(build(nums, buggy), 0, 7));
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("query [0, 7]: " + e);
        }
        System.out.println("fixed: minimum of [0, 7] = " + query(build(nums, fixed), 0, 7));
    }
}
