class Hooks {
    // Test input: [pairs]. Pair i is [val, randomIndex] for node i of the list; randomIndex is the
    // index of the node that node i's random pointer refers to, or null when random is null.
    // The driver builds that list, calls copyRandomList, checks that the original is unchanged and
    // that the copy is deep (no node of the copy is a node of the original, and every pointer of
    // the copy leads to a node of the copy), and returns the copy in the same format. When a check
    // fails it returns a sentence instead, which never equals the expected list.
    static Object drive(Object[] a) throws Exception {
        List<?> pairs = (List<?>) a[0];
        int n = pairs.size();
        Node[] orig = new Node[n];
        int[] vals = new int[n], randomOf = new int[n];
        for (int i = 0; i < n; i++) {
            List<?> p = (List<?>) pairs.get(i);
            vals[i] = asInt(p.get(0));
            randomOf[i] = p.get(1) == null ? -1 : asInt(p.get(1));
            orig[i] = new Node(vals[i]);
        }
        for (int i = 0; i < n; i++) {
            if (i + 1 < n) orig[i].next = orig[i + 1];
            if (randomOf[i] >= 0) orig[i].random = orig[randomOf[i]];
        }

        Node copy = new Solution().copyRandomList(n == 0 ? null : orig[0]);

        for (int i = 0; i < n; i++) {
            Node wantNext = i + 1 < n ? orig[i + 1] : null, wantRandom = randomOf[i] >= 0 ? orig[randomOf[i]] : null;
            if (orig[i].val != vals[i] || orig[i].next != wantNext || orig[i].random != wantRandom)
                return "the original list was changed at node " + i + "; it must be left exactly as it was";
        }
        IdentityHashMap<Node, Integer> origIndex = new IdentityHashMap<>();
        for (int i = 0; i < n; i++) origIndex.put(orig[i], i);
        IdentityHashMap<Node, Integer> copyIndex = new IdentityHashMap<>();
        List<Node> copies = new ArrayList<>();
        for (Node c = copy; c != null; c = c.next) {
            if (origIndex.containsKey(c)) return "copy node " + copies.size() + " is node " + origIndex.get(c) + " of the original, not a new node";
            if (copyIndex.containsKey(c)) return "the next pointers of the copy form a cycle";
            copyIndex.put(c, copies.size());
            copies.add(c);
        }
        List<Object> out = new ArrayList<>();
        for (int i = 0; i < copies.size(); i++) {
            Node c = copies.get(i);
            Integer r = null;
            if (c.random != null) {
                if (origIndex.containsKey(c.random)) return "the random pointer of copy node " + i + " points into the original list (node " + origIndex.get(c.random) + ")";
                r = copyIndex.get(c.random);
                if (r == null) return "the random pointer of copy node " + i + " points to a node that is not in the copied list";
            }
            out.add(Arrays.asList(c.val, r));
        }
        return out;
    }
}
