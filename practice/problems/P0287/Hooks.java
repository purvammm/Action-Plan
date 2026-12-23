class Hooks {
    // The task forbids changing nums. For every visible and hidden test, adapt keeps a copy of
    // the array as given, and post replaces the answer with a message when the method changed it.
    static int[] givenNums;

    static Object[] adapt(Object[] a) {
        givenNums = ints(a[0]);                       // a fresh int[] built from the JSON list
        return a;
    }

    static Object post(Object result, Object[] args) {
        int[] before = givenNums;
        givenNums = null;                             // performance tests skip adapt, so no check
        if (before != null && !Arrays.equals(before, (int[]) args[0])) return "nums was modified";
        return result;
    }
}
