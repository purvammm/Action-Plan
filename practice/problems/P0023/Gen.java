class Gen {
    // Builds a list from values that are already sorted.
    static ListNode chain(int[] vals) {
        ListNode head = null;
        for (int i = vals.length - 1; i >= 0; i--) head = new ListNode(vals[i], head);
        return head;
    }

    static int[] sortedValues(Random rnd, int len) {
        int[] v = new int[len];
        for (int i = 0; i < len; i++) v[i] = rnd.nextInt(20_001) - 10_000;
        Arrays.sort(v);
        return v;
    }

    // LeetCode's largest k: 10^4 lists of one node each (N = 10^4).
    static Object[] perfInput1(Random rnd) {
        ListNode[] lists = new ListNode[10_000];
        for (int i = 0; i < lists.length; i++) lists[i] = chain(sortedValues(rnd, 1));
        return new Object[]{lists};
    }

    // 20 lists of 500 nodes (N = 10^4, LeetCode's largest total with the longest lists).
    static Object[] perfInput2(Random rnd) {
        ListNode[] lists = new ListNode[20];
        for (int i = 0; i < lists.length; i++) lists[i] = chain(sortedValues(rnd, 500));
        return new Object[]{lists};
    }

    // Beyond LeetCode's limits on purpose: 2 * 10^4 lists of 10 nodes (N = 2 * 10^5). Every list
    // ends with the largest value 10^4, so merging one list at a time walks the whole result
    // every time: about 10 * k^2 / 2 = 2 * 10^9 steps, while the heap needs about N log k.
    static Object[] perfInput0(Random rnd) {
        ListNode[] lists = new ListNode[20_000];
        for (int i = 0; i < lists.length; i++) {
            int[] v = sortedValues(rnd, 10);
            v[9] = 10_000;
            lists[i] = chain(v);
        }
        return new Object[]{lists};
    }

    // Small inputs for the stress test: up to 5 lists (some empty) of up to 5 values in [-5, 5].
    static Object[] stressInput(Random rnd, int t) {
        int k = rnd.nextInt(Math.min(6, 2 + t / 40));
        ListNode[] lists = new ListNode[k];
        for (int i = 0; i < k; i++) {
            int[] v = new int[rnd.nextInt(5)];
            for (int j = 0; j < v.length; j++) v[j] = rnd.nextInt(11) - 5;
            Arrays.sort(v);
            lists[i] = chain(v);
        }
        return new Object[]{lists};
    }
}
