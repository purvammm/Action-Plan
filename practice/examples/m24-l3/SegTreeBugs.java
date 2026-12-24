public class SegTreeBugs {
    static int[] tree;
    static boolean zeroForOutside;

    static void build(int[] a, int k, int lo, int hi) {
        if (lo == hi) { tree[k] = a[lo]; return; }
        int mid = lo + (hi - lo) / 2;
        build(a, 2 * k, lo, mid);
        build(a, 2 * k + 1, mid + 1, hi);
        tree[k] = Math.max(tree[2 * k], tree[2 * k + 1]);
    }

    static int max(int k, int lo, int hi, int l, int r) {
        if (r < lo || hi < l) return zeroForOutside ? 0 : Integer.MIN_VALUE;
        if (l <= lo && hi <= r) return tree[k];
        int mid = lo + (hi - lo) / 2;
        return Math.max(max(2 * k, lo, mid, l, r), max(2 * k + 1, mid + 1, hi, l, r));
    }

    public static void main(String[] args) {
        int[] losses = {-5, -3, -8, -6};                        // every value is negative
        tree = new int[4 * losses.length];
        build(losses, 1, 0, losses.length - 1);
        zeroForOutside = true;
        System.out.println("outside returns 0:         max of [0, 2] = " + max(1, 0, 3, 0, 2));
        zeroForOutside = false;
        System.out.println("outside returns MIN_VALUE: max of [0, 2] = " + max(1, 0, 3, 0, 2));

        int[] six = {1, 2, 3, 4, 5, 6};
        try {
            tree = new int[2 * six.length];                    // 2n is enough only for the bottom-up layout
            build(six, 1, 0, six.length - 1);
            System.out.println("2n slots worked");
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("recursive build with 2n slots: " + e.getMessage());
        }
        tree = new int[4 * six.length];
        build(six, 1, 0, six.length - 1);
        System.out.println("with 4n slots: root = " + tree[1]);
    }
}
