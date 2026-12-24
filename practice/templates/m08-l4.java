import java.util.function.LongPredicate;

class AnswerSearchTemplates {
    // Step 0, before any code: write the monotonicity argument in one sentence,
    // "if x works then x + 1 works, because ..." (minimise), or "if x works then x - 1 works" (maximise),
    // and pick lo and hi so that the answer is certainly inside.

    // Minimise: the smallest x in [lo, hi] with works(x), when works is false ... false, true ... true
    // and works(hi) is known to be true. Long bounds, because answer ranges reach 10^9 and beyond.
    // Invariant: works(x) is false for every x < lo, and works(hi) is true.
    static long smallestThatWorks(long lo, long hi, LongPredicate works) {
        while (lo < hi) {
            long mid = lo + (hi - lo) / 2;
            if (works.test(mid)) hi = mid;         // mid works: the answer is mid or smaller
            else lo = mid + 1;                     // mid fails, and so does everything below it
        }
        return lo;
    }

    // Maximise: the largest x in [lo, hi] with works(x), when works is true ... true, false ... false.
    // It is the first x that fails, minus one; hi + 1 stands for "fails" and is never evaluated.
    static long largestThatWorks(long lo, long hi, LongPredicate works) {
        return smallestThatWorks(lo, hi + 1, x -> !works.test(x)) - 1;   // lo - 1 when nothing works
    }

    // What varies is the check. Example (minimise): crews clean coaches in parallel; crew i needs
    // minutesPerCoach[i] minutes per coach. Monotone: more minutes never clean fewer coaches.
    static boolean cleanedInTime(int[] minutesPerCoach, long coaches, long minutes) {
        long done = 0;
        for (int m : minutesPerCoach) {
            done += minutes / m;
            if (done >= coaches) return true;      // early exit also keeps done small
        }
        return false;
    }

    // Example (maximise the minimum): can k posts stand at stations km[] (sorted) at least gap apart?
    // Monotone: a placement that works for gap also works for every smaller gap.
    static boolean postsFit(int[] km, int k, long gap) {
        int placed = 1;
        long last = km[0];
        for (int i = 1; i < km.length && placed < k; i++) {
            if (km[i] - last >= gap) {             // greedy: the earliest station that is far enough
                placed++;
                last = km[i];
            }
        }
        return placed >= k;
    }

    // Usage:
    //   long t = smallestThatWorks(1, (long) min(minutesPerCoach) * coaches, x -> cleanedInTime(m, coaches, x));
    //   long g = largestThatWorks(1, km[n - 1] - km[0], x -> postsFit(km, k, x));
}
