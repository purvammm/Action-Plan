class Hooks {
    // Test input: [nestedList, hasNextCalls]. nestedList is a JSON list whose elements are numbers or
    // further lists; the driver turns it into NestedInteger objects and then runs LeetCode's loop:
    // while hasNext() is true, call next() and record the value. With hasNextCalls = 2 it calls
    // hasNext() twice before every next(), which the Iterator contract allows. A correct iterator
    // returns each integer exactly once, so the loop also stops after one call more than the number
    // of integers in the input: an iterator that never finishes becomes a wrong answer, not a hang.
    static Object drive(Object[] a) throws Exception {
        List<?> raw = (List<?>) a[0];
        int calls = asInt(a[1]);
        int[] total = new int[1];
        List<NestedInteger> nested = build(raw, total);
        NestedIterator it = new NestedIterator(nested);
        List<Integer> out = new ArrayList<>();
        while (out.size() <= total[0]) {
            boolean more = false;
            for (int c = 0; c < calls; c++) more = it.hasNext();
            if (!more) break;
            out.add(it.next());
        }
        return out;
    }

    // Builds the NestedInteger objects for one JSON list and counts the integers inside it.
    static List<NestedInteger> build(List<?> raw, int[] total) {
        List<NestedInteger> out = new ArrayList<>();
        for (Object x : raw) {
            if (x instanceof List<?> inner) out.add(new NestedIntegerImpl(build(inner, total)));
            else { out.add(new NestedIntegerImpl(((Number) x).intValue())); total[0]++; }
        }
        return out;
    }
}
