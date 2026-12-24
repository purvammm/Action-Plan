import java.util.List;

class TrustTemplates {
    // 1. Contract first, then trust it for smaller inputs (the inductive step).
    // lateFrom(d, i) returns how many of d[i..] exceed 5 minutes; it needs 0 <= i <= d.length.
    static int lateFrom(int[] d, int i) {
        if (i == d.length) return 0;                         // base case: the empty suffix
        int rest = lateFrom(d, i + 1);                       // trusted: the count for d[i + 1..]
        return rest + (d[i] > 5 ? 1 : 0);                    // combine: this train, then the rest
    }

    // 2. An accumulator carries the answer down instead of up.
    // acc is the count for d[0..i); the call returns the count for the whole array.
    static int lateAcc(int[] d, int i, int acc) {
        if (i == d.length) return acc;                       // nothing left: acc is the answer
        return lateAcc(d, i + 1, acc + (d[i] > 5 ? 1 : 0));  // a new value for the callee's copy
    }

    // 3. The problem's signature outside, a helper with the extra state inside (indices, not copies).
    // mirror(s, lo, hi) returns whether s[lo..hi] (inclusive) reads the same both ways.
    static boolean isMirror(String s) {
        return mirror(s, 0, s.length() - 1);
    }
    private static boolean mirror(String s, int lo, int hi) {
        if (lo >= hi) return true;                           // zero or one character left
        return s.charAt(lo) == s.charAt(hi) && mirror(s, lo + 1, hi - 1);
    }

    // 4. Shared output: every frame appends to one list that the caller owns.
    static void collectLate(int[] d, int[] trains, int i, List<Integer> out) {
        if (i == d.length) return;
        if (d[i] > 5) out.add(trains[i]);
        collectLate(d, trains, i + 1, out);
    }

    // 5. Strengthen the contract when the answer alone cannot be combined, and return a record.
    // stretch(d, i) describes d[0..i): best = the longest run of on-time trains (delay <= 5),
    // endingHere = the length of the on-time run that ends at the last of those i trains.
    record Stretch(int best, int endingHere) {}
    static Stretch stretch(int[] d, int i) {
        if (i == 0) return new Stretch(0, 0);                // the empty prefix
        Stretch before = stretch(d, i - 1);                  // trusted: describes d[0..i - 1)
        int ending = d[i - 1] <= 5 ? before.endingHere() + 1 : 0;
        return new Stretch(Math.max(before.best(), ending), ending);
    }

    // 6. Halves of a half-open range. maxDelay(d, lo, hi) returns the largest of d[lo..hi); needs lo < hi.
    static int maxDelay(int[] d, int lo, int hi) {
        if (hi - lo == 1) return d[lo];                      // one value
        int mid = lo + (hi - lo) / 2;                        // both halves are non-empty
        return Math.max(maxDelay(d, lo, mid), maxDelay(d, mid, hi));
    }
}
