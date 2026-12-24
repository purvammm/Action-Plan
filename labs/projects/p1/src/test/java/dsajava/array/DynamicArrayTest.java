package dsajava.array;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.ConcurrentModificationException;
import java.util.Iterator;
import java.util.List;
import java.util.NoSuchElementException;

import org.junit.jupiter.api.Test;

/** The edge cases, one behaviour per test. The randomised comparison is in DynamicArrayRandomTest. */
class DynamicArrayTest {

    private static DynamicArray<Integer> of(int... values) {
        DynamicArray<Integer> a = new DynamicArray<>();
        for (int v : values) a.add(v);
        return a;
    }

    @Test
    void startsEmptyAtTheMinimumCapacity() {
        DynamicArray<String> a = new DynamicArray<>();
        assertEquals(0, a.size());
        assertTrue(a.isEmpty());
        assertEquals(DynamicArray.MIN_CAPACITY, a.capacity());
        assertEquals("[]", a.toString());
    }

    @Test
    void addAppendsInOrder() {
        DynamicArray<Integer> a = of(7, 3, 9);
        assertEquals(3, a.size());
        assertFalse(a.isEmpty());
        assertEquals(7, a.get(0));
        assertEquals(3, a.get(1));
        assertEquals(9, a.get(2));
    }

    @Test
    void doublesWhenAnAddFindsItFull() {
        DynamicArray<Integer> a = of(1, 2, 3, 4);
        assertEquals(4, a.capacity());       // full, but no growth until the next add
        a.add(5);
        assertEquals(8, a.capacity());
        for (int v = 6; v <= 9; v++) a.add(v);
        assertEquals(16, a.capacity());
        assertEquals("[1, 2, 3, 4, 5, 6, 7, 8, 9]", a.toString());
    }

    @Test
    void halvesWhenARemoveLeavesItAQuarterFull() {
        DynamicArray<Integer> a = new DynamicArray<>();
        for (int v = 0; v < 16; v++) a.add(v);
        assertEquals(16, a.capacity());
        while (a.size() > 5) a.remove(a.size() - 1);
        assertEquals(16, a.capacity());      // 5 of 16 is more than a quarter
        a.remove(a.size() - 1);
        assertEquals(8, a.capacity());       // 4 of 16 is a quarter: halve
        a.remove(a.size() - 1);
        a.remove(a.size() - 1);
        assertEquals(4, a.capacity());       // 2 of 8
        a.remove(a.size() - 1);
        a.remove(a.size() - 1);
        assertEquals(DynamicArray.MIN_CAPACITY, a.capacity());   // never below the minimum
        assertTrue(a.isEmpty());
    }

    @Test
    void addAndRemoveAtTheBoundaryDoNotResizeEveryTime() {
        DynamicArray<Integer> a = of(1, 2, 3, 4, 5, 6, 7, 8);
        a.add(9);                            // 8 of 8: grows to 16
        for (int i = 0; i < 1000; i++) {
            a.remove(a.size() - 1);          // 8 of 16: halving at half full would resize here
            assertEquals(16, a.capacity());
            a.add(9);
            assertEquals(16, a.capacity());
        }
    }

    @Test
    void insertsAtTheFrontInTheMiddleAndAtTheEnd() {
        DynamicArray<Integer> a = of(2, 4);
        a.add(0, 1);
        a.add(2, 3);
        a.add(a.size(), 5);                  // index == size appends
        assertEquals("[1, 2, 3, 4, 5]", a.toString());
    }

    @Test
    void insertGrowsAFullArray() {
        DynamicArray<Integer> a = of(1, 2, 3, 4);
        a.add(1, 99);
        assertEquals(8, a.capacity());
        assertEquals("[1, 99, 2, 3, 4]", a.toString());
    }

    @Test
    void removeShiftsLeftAndReturnsTheElement() {
        DynamicArray<Integer> a = of(10, 20, 30, 40);
        assertEquals(20, a.remove(1));
        assertEquals("[10, 30, 40]", a.toString());
        assertEquals(40, a.remove(2));       // the last one
        assertEquals(10, a.remove(0));       // the first one
        assertEquals("[30]", a.toString());
    }

    @Test
    void setReplacesAndReturnsTheOldValue() {
        DynamicArray<Integer> a = of(1, 2, 3);
        assertEquals(2, a.set(1, 20));
        assertEquals("[1, 20, 3]", a.toString());
        assertEquals(3, a.size());
    }

    @Test
    void badIndicesThrowIndexOutOfBounds() {
        DynamicArray<Integer> a = of(1, 2, 3);
        assertThrows(IndexOutOfBoundsException.class, () -> a.get(-1));
        assertThrows(IndexOutOfBoundsException.class, () -> a.get(3));
        assertThrows(IndexOutOfBoundsException.class, () -> a.set(3, 0));
        assertThrows(IndexOutOfBoundsException.class, () -> a.remove(3));
        assertThrows(IndexOutOfBoundsException.class, () -> a.add(4, 0));
        assertThrows(IndexOutOfBoundsException.class, () -> a.add(-1, 0));
        assertThrows(IndexOutOfBoundsException.class, () -> new DynamicArray<Integer>().remove(0));
        assertEquals("[1, 2, 3]", a.toString());   // a failed call changes nothing
    }

    @Test
    void nullElementsAreAllowed() {
        DynamicArray<String> a = new DynamicArray<>();
        a.add("a");
        a.add(null);
        assertNull(a.get(1));
        assertEquals(1, a.indexOf(null));
        assertTrue(a.contains(null));
        assertEquals("[a, null]", a.toString());
    }

    @Test
    void indexOfFindsTheFirstEqualElement() {
        DynamicArray<String> a = new DynamicArray<>();
        for (String s : List.of("x", "y", "x")) a.add(s);
        assertEquals(0, a.indexOf(new String("x")));   // equals, not ==
        assertEquals(1, a.indexOf("y"));
        assertEquals(-1, a.indexOf("z"));
        assertFalse(a.contains("z"));
    }

    @Test
    void clearEmptiesAndGoesBackToTheMinimumCapacity() {
        DynamicArray<Integer> a = new DynamicArray<>();
        for (int v = 0; v < 100; v++) a.add(v);
        a.clear();
        assertTrue(a.isEmpty());
        assertEquals(DynamicArray.MIN_CAPACITY, a.capacity());
        a.add(5);
        assertEquals("[5]", a.toString());
    }

    @Test
    void iteratorVisitsTheElementsInOrder() {
        List<Integer> seen = new ArrayList<>();
        for (int v : of(3, 1, 2)) seen.add(v);
        assertEquals(List.of(3, 1, 2), seen);
    }

    @Test
    void iteratorThrowsPastTheEnd() {
        Iterator<Integer> it = of(1).iterator();
        assertTrue(it.hasNext());
        assertEquals(1, it.next());
        assertFalse(it.hasNext());
        assertThrows(NoSuchElementException.class, it::next);
    }

    @Test
    void iteratorIsFailFast() {
        DynamicArray<Integer> a = of(1, 2, 3);
        Iterator<Integer> it = a.iterator();
        it.next();
        a.add(4);
        assertThrows(ConcurrentModificationException.class, it::next);
        Iterator<Integer> it2 = a.iterator();
        it2.next();
        while (!a.isEmpty()) a.remove(0);
        assertTrue(it2.hasNext());           // as in ArrayList: the next call to next() reports the change
        assertThrows(ConcurrentModificationException.class, it2::next);
    }

    @Test
    void setDoesNotDisturbAnIterator() {
        DynamicArray<Integer> a = of(1, 2);
        Iterator<Integer> it = a.iterator();
        a.set(1, 5);                         // not a change of size, as in ArrayList
        assertEquals(1, it.next());
        assertEquals(5, it.next());
    }
}
