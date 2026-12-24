import java.util.Arrays;
import java.util.NoSuchElementException;

// Lesson 11.1 · Building stacks, queues and deques on arrays. Move indices, never items: a stack
// moves one index, a queue or a deque moves two that wrap around the end of the array.
class LinearStructures {

    // A stack of ints. Invariant: a[0..size) holds the items from the bottom to the top.
    static final class IntStack {
        private int[] a = new int[16];
        private int size;

        void push(int x) {
            if (size == a.length) a = Arrays.copyOf(a, 2 * size);   // doubling: amortised O(1)
            a[size++] = x;
        }

        int pop() {
            if (size == 0) throw new NoSuchElementException("empty stack");
            return a[--size];
        }

        int peek() {
            if (size == 0) throw new NoSuchElementException("empty stack");
            return a[size - 1];
        }

        boolean isEmpty() {
            return size == 0;
        }
    }

    // A deque of ints on a circular buffer; as a queue use addLast and pollFirst.
    // Invariant: the items, front to back, are a[head], a[(head + 1) % cap], ...,
    // a[(head + size - 1) % cap], where cap = a.length; every other slot is free; 0 <= size <= cap.
    // size (not head == tail) tells "empty" from "full".
    static final class IntRingDeque {
        private int[] a = new int[16];
        private int head, size;

        void addLast(int x) {
            if (size == a.length) grow();                  // what varies: a fixed capacity returns false here
            a[(head + size) % a.length] = x;               // the slot just after the last item
            size++;
        }

        void addFirst(int x) {
            if (size == a.length) grow();
            head = (head - 1 + a.length) % a.length;       // never (head - 1) % cap: -1 % cap is -1 in Java
            a[head] = x;
            size++;
        }

        int pollFirst() {
            if (size == 0) throw new NoSuchElementException("empty deque");
            int x = a[head];
            head = (head + 1) % a.length;
            size--;
            return x;
        }

        int pollLast() {
            if (size == 0) throw new NoSuchElementException("empty deque");
            size--;
            return a[(head + size) % a.length];            // the slot of the old last item
        }

        int peekFirst() {
            if (size == 0) throw new NoSuchElementException("empty deque");
            return a[head];
        }

        int peekLast() {
            if (size == 0) throw new NoSuchElementException("empty deque");
            return a[(head + size - 1) % a.length];
        }

        int size() {
            return size;
        }

        // Copy the items in queue order into an array twice as long, so the wrap disappears.
        // Arrays.copyOf alone would leave a wrapped part in the wrong place.
        private void grow() {
            int[] b = new int[2 * a.length];
            for (int i = 0; i < size; i++) b[i] = a[(head + i) % a.length];
            a = b;
            head = 0;
        }
    }
}
