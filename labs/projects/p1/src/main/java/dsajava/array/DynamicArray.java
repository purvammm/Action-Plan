package dsajava.array;

import java.util.Arrays;
import java.util.ConcurrentModificationException;
import java.util.Iterator;
import java.util.NoSuchElementException;
import java.util.Objects;

/**
 * A growable array: a list with constant-time access by index, written from scratch.
 *
 * <p><b>Invariant.</b> {@code elements[0..size)} hold the list in order and every slot of
 * {@code elements[size..capacity)} is {@code null}. The capacity is at least
 * {@link #MIN_CAPACITY}, and the array is more than a quarter full unless the capacity is
 * {@code MIN_CAPACITY}: {@code capacity == MIN_CAPACITY || 4 * size > capacity}. The nulls
 * matter: a removed element must not stay reachable from the array, or the garbage collector
 * could never reclaim it.
 *
 * <p><b>Growth and shrinking.</b> An add to a full array first doubles the capacity. A remove
 * that leaves the array a quarter full halves it, never below {@code MIN_CAPACITY}. Right after
 * either resize the array is about half full, so the next resize is at least capacity / 4 adds
 * or removes away, and those operations pay for its copies: adding and removing at the end are
 * O(1) amortised. Halving at half full instead would let one add and one remove at the boundary
 * resize every time, O(n) each.
 *
 * <p><b>Costs.</b> {@code get} and {@code set} O(1); {@code add} at the end O(1) amortised
 * (O(n) for the add that grows the array); {@code add} or {@code remove} at index i O(n - i) for
 * the shift; {@code indexOf} and {@code contains} O(n). Memory: by the invariant the capacity is
 * less than 4 times the size, or {@code MIN_CAPACITY}.
 *
 * <p>Like {@code java.util.ArrayList} it allows null elements, throws
 * {@code IndexOutOfBoundsException} for a bad index and has a fail-fast iterator. Unlike it, it
 * doubles instead of growing by half, and it shrinks by itself.
 *
 * @param <E> the element type
 */
public final class DynamicArray<E> implements Iterable<E> {

    /** The smallest capacity. It is small so that the tests reach growing and shrinking quickly. */
    public static final int MIN_CAPACITY = 4;

    private Object[] elements = new Object[MIN_CAPACITY];
    private int size;
    private int modCount;   // counts changes of size, so that an iterator can detect them

    /** Returns the number of elements. */
    public int size() {
        return size;
    }

    /** Returns true if there are no elements. */
    public boolean isEmpty() {
        return size == 0;
    }

    /** Returns the length of the backing array, for tests of growing and shrinking. */
    public int capacity() {
        return elements.length;
    }

    /**
     * Returns the element at {@code index}.
     *
     * @throws IndexOutOfBoundsException unless {@code 0 <= index < size()}
     */
    public E get(int index) {
        Objects.checkIndex(index, size);
        return elementAt(index);
    }

    /**
     * Replaces the element at {@code index} and returns the one it replaced.
     *
     * @throws IndexOutOfBoundsException unless {@code 0 <= index < size()}
     */
    public E set(int index, E element) {
        Objects.checkIndex(index, size);
        E old = elementAt(index);
        elements[index] = element;
        return old;
    }

    /** Appends {@code element} at the end. O(1) amortised. */
    public void add(E element) {
        if (size == elements.length) resize(2 * elements.length);
        elements[size++] = element;
        modCount++;
    }

    /**
     * Inserts {@code element} at {@code index}, shifting the elements from {@code index} on one
     * place to the right. {@code index == size()} appends.
     *
     * @throws IndexOutOfBoundsException unless {@code 0 <= index <= size()}
     */
    public void add(int index, E element) {
        Objects.checkIndex(index, size + 1);
        if (size == elements.length) resize(2 * elements.length);
        System.arraycopy(elements, index, elements, index + 1, size - index);
        elements[index] = element;
        size++;
        modCount++;
    }

    /**
     * Removes the element at {@code index}, shifting the later elements one place to the left,
     * and returns it.
     *
     * @throws IndexOutOfBoundsException unless {@code 0 <= index < size()}
     */
    public E remove(int index) {
        Objects.checkIndex(index, size);
        E old = elementAt(index);
        System.arraycopy(elements, index + 1, elements, index, size - index - 1);
        elements[--size] = null;                       // no stale reference past the end
        modCount++;
        if (4 * size <= elements.length && elements.length > MIN_CAPACITY) resize(elements.length / 2);
        return old;
    }

    /** Removes every element and goes back to {@code MIN_CAPACITY}. */
    public void clear() {
        elements = new Object[MIN_CAPACITY];
        size = 0;
        modCount++;
    }

    /** Returns the index of the first element equal to {@code o} (which may be null), or -1. */
    public int indexOf(Object o) {
        for (int i = 0; i < size; i++) {
            if (Objects.equals(o, elements[i])) return i;
        }
        return -1;
    }

    /** Returns true if some element equals {@code o} (which may be null). */
    public boolean contains(Object o) {
        return indexOf(o) >= 0;
    }

    /**
     * Returns an iterator in index order. It is fail-fast: once the size changes other than
     * through the iterator, its next call to {@code next()} throws
     * {@code ConcurrentModificationException}.
     */
    @Override
    public Iterator<E> iterator() {
        return new Iterator<>() {
            private int next;
            private final int expectedModCount = modCount;

            @Override
            public boolean hasNext() {
                return next != size;
            }

            @Override
            public E next() {
                if (modCount != expectedModCount) throw new ConcurrentModificationException();
                if (next >= size) throw new NoSuchElementException();
                return elementAt(next++);
            }
        };
    }

    /** Returns the elements in the format of {@code ArrayList.toString()}, such as "[1, null, 3]". */
    @Override
    public String toString() {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < size; i++) {
            if (i > 0) sb.append(", ");
            sb.append(elements[i]);
        }
        return sb.append(']').toString();
    }

    private void resize(int capacity) {
        elements = Arrays.copyOf(elements, capacity);   // the slots past size are null in both arrays
    }

    @SuppressWarnings("unchecked")                     // only E values are ever stored
    private E elementAt(int index) {
        return (E) elements[index];
    }
}
