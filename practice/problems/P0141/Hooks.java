class Hooks {
    // Test input: [values, pos]. pos is the index the tail links back to, or -1 for no cycle.
    static Object drive(Object[] a) throws Exception {
        int[] vals = ints(a[0]);
        int pos = asInt(a[1]);
        ListNode head = null, tail = null, entry = null;
        for (int i = 0; i < vals.length; i++) {
            ListNode node = new ListNode(vals[i]);
            if (head == null) head = node; else tail.next = node;
            tail = node;
            if (i == pos) entry = node;
        }
        if (tail != null && pos >= 0) tail.next = entry;
        return new Solution().hasCycle(head);
    }
}
