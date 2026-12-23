class Hooks {
    // Test input: [values, pos]. pos is the index the tail links back to, or -1 for no cycle.
    // The answer is the index of the node detectCycle returns (-1 for null). The list must not
    // be changed, so every link and value is checked after the call.
    static Object drive(Object[] a) throws Exception {
        int[] vals = ints(a[0]);
        int pos = asInt(a[1]);
        ListNode[] nodes = new ListNode[vals.length];
        for (int i = 0; i < vals.length; i++) {
            nodes[i] = new ListNode(vals[i]);
            if (i > 0) nodes[i - 1].next = nodes[i];
        }
        if (pos >= 0 && vals.length > 0) nodes[vals.length - 1].next = nodes[pos];
        ListNode got = new Solution().detectCycle(vals.length == 0 ? null : nodes[0]);
        for (int i = 0; i < nodes.length; i++) {
            ListNode want = i + 1 < nodes.length ? nodes[i + 1] : (pos >= 0 ? nodes[pos] : null);
            if (nodes[i].next != want || nodes[i].val != vals[i]) return "the list was modified at index " + i;
        }
        if (got == null) return -1;
        for (int i = 0; i < nodes.length; i++) if (nodes[i] == got) return i;
        return "a node that is not in the list";
    }
}
