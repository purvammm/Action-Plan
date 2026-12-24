import java.util.Arrays;
import java.util.List;
import java.util.Random;
import java.util.function.IntSupplier;

// Lesson 26.4 · Randomised techniques. Make every outcome's probability come out exactly equal:
// keep the i-th item with chance 1/i, fill position i from a uniform choice at or before it, map
// a uniform number through prefix sums, and redraw instead of folding an uneven range.
class RandomTemplates {
    // Reservoir sampling, one item. Invariant: after item i (0-based), sample is each of
    // stream[0..i] with probability exactly 1/(i + 1). One pass, O(1) memory, n random draws.
    static int reservoirOne(int[] stream, Random rnd) {
        int sample = 0;
        for (int i = 0; i < stream.length; i++) {
            if (rnd.nextInt(i + 1) == 0) sample = stream[i];   // nextInt(i + 1): 0..i, never nextInt(i)
        }
        return sample;
    }

    // Reservoir sampling, k items: every k-subset of the first i + 1 items is equally likely.
    static int[] reservoirK(int[] stream, int k, Random rnd) {
        int[] r = Arrays.copyOf(stream, k);
        for (int i = k; i < stream.length; i++) {
            int j = rnd.nextInt(i + 1);
            if (j < k) r[j] = stream[i];                        // chance k / (i + 1) to enter
        }
        return r;
    }

    // Fisher-Yates. Invariant: after the step for i, a[i..n - 1] holds a uniformly random ordered
    // choice of n - i of the elements, and a[0..i - 1] the rest. n! equally likely outcomes.
    static void shuffle(int[] a, Random rnd) {
        for (int i = a.length - 1; i > 0; i--) {
            int j = rnd.nextInt(i + 1);                         // 0..i inclusive: a[i] may stay
            int t = a[i];
            a[i] = a[j];
            a[j] = t;
        }
    }

    // Weighted choice: index i with probability w[i] / total. O(n) build, O(log n) per pick.
    static final class WeightedPicker {
        private final long[] prefix;                            // prefix[i] = w[0] + ... + w[i], in long
        private final Random rnd;

        WeightedPicker(int[] w, Random rnd) {
            this.rnd = rnd;
            prefix = new long[w.length];
            long run = 0;
            for (int i = 0; i < w.length; i++) prefix[i] = run += w[i];
        }

        int pick() {
            long r = rnd.nextLong(prefix[prefix.length - 1]);  // uniform in [0, total)
            int lo = 0, hi = prefix.length - 1;                 // first index with prefix > r
            while (lo < hi) {
                int mid = lo + (hi - lo) / 2;
                if (prefix[mid] > r) hi = mid; else lo = mid + 1;   // > not >=: r is 0-based
            }
            return lo;
        }
    }

    // Rejection sampling: a uniform 1..10 from a uniform 1..7. A pair gives 1..49; keep 1..40,
    // which splits into 4 values per result, and redraw otherwise. Expected 49/40 pairs per result.
    static int rand10(IntSupplier rand7) {
        while (true) {
            int x = (rand7.getAsInt() - 1) * 7 + rand7.getAsInt();
            if (x <= 40) return (x - 1) % 10 + 1;
        }
    }

    // O(1) removal from an unordered list: move the last element into the hole, then drop the last
    // slot. Returns the element that moved (the caller must update its index), or null if none did.
    static <T> T swapRemove(List<T> list, int index) {
        int last = list.size() - 1;
        T moved = list.get(last);
        list.set(index, moved);
        list.remove(last);                                      // removing the last slot shifts nothing
        return index == last ? null : moved;
    }
}
