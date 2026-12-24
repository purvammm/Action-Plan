class Hooks {
    // The constructor's argument arrives as a JSON list of numbers (or as an int[] from Gen).
    // Like LeetCode's judge, hand the class a fresh java.util.Iterator<Integer> over those numbers;
    // its next() throws NoSuchElementException once the numbers run out. peek, next and hasNext
    // take no arguments, so they pass through unchanged.
    static List<?> designArgs(String op, List<?> a) throws Exception {
        if (!op.equals("PeekingIterator")) return a;
        List<Integer> nums = new ArrayList<>();
        for (int x : ints(a.get(0))) nums.add(x);
        return List.of(nums.iterator());
    }
}
