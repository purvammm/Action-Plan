package dsajava.array;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Iterator;
import java.util.List;
import java.util.Random;
import java.util.function.Supplier;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * 100,000 random operations on a DynamicArray and on a java.util.ArrayList, the reference,
 * comparing every return value, every exception and the size after each operation, and all
 * the elements every 1,000 operations. The operations come in phases of mostly adds and mostly
 * removes, so the array grows from 4 slots to 2,048 and shrinks back to 4, a dozen times.
 * A failure names the seed and the operation, so it can be replayed.
 */
class DynamicArrayRandomTest {

    private static final int OPERATIONS = 100_000;
    private static final int PHASE = 4_000;

    @ParameterizedTest(name = "seed {0}")
    @ValueSource(longs = {1, 2027, 31_415})
    void behavesLikeArrayList(long seed) {
        Random rnd = new Random(seed);
        DynamicArray<Integer> mine = new DynamicArray<>();
        List<Integer> ref = new ArrayList<>();
        int resizes = 0;
        for (int op = 1; op <= OPERATIONS; op++) {
            boolean growing = (op / PHASE) % 2 == 0;
            int roll = rnd.nextInt(100);
            int n = ref.size();
            // Duplicates, nulls, and values above 127, outside the Integer cache, so that comparing with ==
            // instead of equals fails here as it would in real code.
            Integer value = rnd.nextInt(50) == 0 ? null : 1_000 + rnd.nextInt(100);
            int capacityBefore = mine.capacity();
            String what;
            Object expected;
            Object actual;
            if (rnd.nextInt(20_000) == 0) {
                what = "clear()";
                mine.clear();
                ref.clear();
                expected = actual = "cleared";
            } else if (roll < (growing ? 45 : 15)) {
                what = "add(" + value + ")";
                expected = outcome(() -> { ref.add(value); return "added"; });
                actual = outcome(() -> { mine.add(value); return "added"; });
            } else if (roll < (growing ? 55 : 20)) {
                int i = rnd.nextInt(n + 1);
                what = "add(" + i + ", " + value + ")";
                expected = outcome(() -> { ref.add(i, value); return "added"; });
                actual = outcome(() -> { mine.add(i, value); return "added"; });
            } else if (roll < (growing ? 65 : 90)) {
                int i = n == 0 ? 0 : rnd.nextInt(n);
                what = "remove(" + i + ")";
                expected = outcome(() -> ref.remove(i));
                actual = outcome(() -> mine.remove(i));
            } else if (roll < (growing ? 80 : 95)) {
                int i = n == 0 ? 0 : rnd.nextInt(n);
                what = "get(" + i + ")";
                expected = outcome(() -> ref.get(i));
                actual = outcome(() -> mine.get(i));
            } else if (roll < (growing ? 90 : 97)) {
                int i = n == 0 ? 0 : rnd.nextInt(n);
                what = "set(" + i + ", " + value + ")";
                expected = outcome(() -> ref.set(i, value));
                actual = outcome(() -> mine.set(i, value));
            } else if (roll < (growing ? 95 : 99)) {
                what = "indexOf(" + value + ")";
                expected = ref.indexOf(value);
                actual = mine.indexOf(value);
            } else {
                int i = switch (rnd.nextInt(3)) { case 0 -> -1; case 1 -> n; default -> n + 1; };   // bad for get
                int j = i == n ? n + 1 : i;                                                         // bad for add
                what = "get(" + i + ") and add(" + j + ", " + value + "), both out of range";
                expected = Arrays.asList(outcome(() -> ref.get(i)), outcome(() -> { ref.add(j, value); return "added"; }));
                actual = Arrays.asList(outcome(() -> mine.get(i)), outcome(() -> { mine.add(j, value); return "added"; }));
            }
            String where = "seed " + seed + ", operation " + op + ": " + what;
            assertEquals(expected, actual, where);
            assertEquals(ref.size(), mine.size(), where + ", size");
            assertInvariant(mine, where);
            if (mine.capacity() != capacityBefore) resizes++;
            if (op % 1_000 == 0) assertSameElements(ref, mine, where);
        }
        assertTrue(resizes > 100, "the array should grow and shrink many times, but it resized " + resizes + " times");
    }

    /** The value a call returns, or the exception family it throws. */
    private static Object outcome(Supplier<?> call) {
        try {
            return call.get();
        } catch (IndexOutOfBoundsException e) {
            return "throws IndexOutOfBoundsException";
        }
    }

    private static void assertInvariant(DynamicArray<Integer> a, String where) {
        int capacity = a.capacity();
        assertTrue(capacity >= DynamicArray.MIN_CAPACITY && a.size() <= capacity, where + ": capacity " + capacity);
        assertTrue(capacity == DynamicArray.MIN_CAPACITY || 4 * a.size() > capacity,
                where + ": " + a.size() + " elements in capacity " + capacity + " is a quarter full or less");
    }

    private static void assertSameElements(List<Integer> ref, DynamicArray<Integer> mine, String where) {
        Iterator<Integer> it = mine.iterator();
        for (int i = 0; i < ref.size(); i++) {
            assertEquals(ref.get(i), mine.get(i), where + ", element " + i);
            assertEquals(ref.get(i), it.next(), where + ", iterator at " + i);
        }
        assertFalse(it.hasNext(), where + ", the iterator should be finished");
        assertEquals(ref.toString(), mine.toString(), where + ", toString");
    }
}
