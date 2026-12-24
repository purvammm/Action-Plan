class Hooks {
    // "In place" is part of the contract: the answer must be made of the original nodes, and every
    // node must keep its own coach code. track() builds the input list and remembers its nodes;
    // post() checks the returned list against them and replaces a bad answer with a sentence that
    // never equals the expected list. The stress test runs adapt() and post() too, so it checks the
    // same rules for both the solution and the brute force.
    static ListNode[] tracked;
    static int[] trackedCodes;

    static ListNode track(int[] codes) {
        tracked = new ListNode[codes.length];
        trackedCodes = codes.clone();
        ListNode head = null;
        for (int i = codes.length - 1; i >= 0; i--) { head = new ListNode(codes[i], head); tracked[i] = head; }
        return head;
    }

    static Object[] adapt(Object[] a) throws Exception {
        return new Object[]{ track(ints(a[0])) };
    }

    static Object post(Object result, Object[] args) throws Exception {
        if (tracked == null) return result;
        ListNode[] nodes = tracked;
        int[] codes = trackedCodes;
        tracked = null;
        // A null head reaches this hook as [] (the harness records an empty list that way).
        if (!(result instanceof ListNode head)) return result;
        IdentityHashMap<ListNode, Integer> index = new IdentityHashMap<>();
        for (int i = 0; i < nodes.length; i++) index.put(nodes[i], i);
        IdentityHashMap<ListNode, Boolean> seen = new IdentityHashMap<>();
        for (ListNode cur = head; cur != null; cur = cur.next) {
            Integer i = index.get(cur);
            if (i == null) return "a new node appeared: relink the original coaches instead of creating nodes";
            if (cur.val != codes[i]) return "coach " + codes[i] + " now carries code " + cur.val + ": move the nodes, do not rewrite their values";
            if (seen.put(cur, Boolean.TRUE) != null) return "the train loops back on itself: some coach's next still points at an earlier coach";
        }
        return result;
    }
}
