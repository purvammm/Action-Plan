import java.util.ArrayDeque;
import java.util.NoSuchElementException;
import java.util.StringJoiner;

// Lesson 11.1: one circular buffer of ints serves as a queue (the ticket window at Pune), as a
// stack (a dead-end siding) and as a deque (a passenger sent to the front). raw() prints the array
// itself, with _ for a free slot, so you can watch head move, the items wrap past the end of the
// array and the buffer grow by copying the items in queue order. ArrayDeque repeats the work.
public class RingBuffer {
    // Invariant: the items, front to back, are a[head], a[(head + 1) % a.length], ...,
    // a[(head + size - 1) % a.length]; every other slot is free; 0 <= size <= a.length.
    static final class IntRingDeque {
        private int[] a = new int[4];
        private int head = 0, size = 0;

        void addLast(int x) {
            if (size == a.length) grow();
            a[(head + size) % a.length] = x;              // the slot just after the last item
            size++;
        }

        void addFirst(int x) {
            if (size == a.length) grow();
            head = (head - 1 + a.length) % a.length;      // + a.length because Java's % keeps the sign
            a[head] = x;
            size++;
        }

        int pollFirst() {
            if (size == 0) throw new NoSuchElementException("the deque is empty");
            int x = a[head];
            head = (head + 1) % a.length;
            size--;
            return x;
        }

        int pollLast() {
            if (size == 0) throw new NoSuchElementException("the deque is empty");
            size--;
            return a[(head + size) % a.length];           // the slot of the old last item
        }

        int size() {
            return size;
        }

        private void grow() {                             // copy in queue order: the wrap disappears
            int[] b = new int[a.length * 2];
            for (int i = 0; i < size; i++) b[i] = a[(head + i) % a.length];
            a = b;
            head = 0;
        }

        String raw() {
            String[] cells = new String[a.length];
            java.util.Arrays.fill(cells, "_");
            for (int i = 0; i < size; i++) cells[(head + i) % a.length] = String.valueOf(a[(head + i) % a.length]);
            return "[" + String.join(", ", cells) + "] head=" + head + " size=" + size;
        }
    }

    static String drainFront(IntRingDeque d) {
        StringJoiner out = new StringJoiner(" ");
        while (d.size() > 0) out.add(String.valueOf(d.pollFirst()));
        return out.toString();
    }

    public static void main(String[] args) {
        IntRingDeque window = new IntRingDeque();
        System.out.println("Ticket window as a queue (addLast, pollFirst):");
        for (int token = 101; token <= 103; token++) window.addLast(token);
        System.out.println("  101-103 join   " + window.raw());
        int first = window.pollFirst(), second = window.pollFirst();
        System.out.println("  serve " + first + ", " + second + "   " + window.raw());
        for (int token = 104; token <= 106; token++) window.addLast(token);
        System.out.println("  104-106 join   " + window.raw());
        window.addLast(107);
        window.addLast(108);
        System.out.println("  107-108 join   " + window.raw());
        System.out.println("  served in order: " + drainFront(window));

        IntRingDeque siding = new IntRingDeque();
        System.out.println("Siding as a stack (addLast, pollLast):");
        for (int coach : new int[]{7, 3, 9}) siding.addLast(coach);
        System.out.println("  coaches 7, 3, 9 enter   " + siding.raw());
        System.out.println("  they leave: " + siding.pollLast() + " " + siding.pollLast() + " " + siding.pollLast());

        IntRingDeque line = new IntRingDeque();
        System.out.println("A deque (addFirst for a passenger sent to the front):");
        line.addLast(301);
        line.addLast(302);
        line.addFirst(300);
        System.out.println("  301, 302 join, 300 to the front   " + line.raw());
        System.out.println("  front to back: " + drainFront(line));

        ArrayDeque<Integer> queue = new ArrayDeque<>(), stack = new ArrayDeque<>();
        for (int token = 101; token <= 108; token++) queue.offer(token);
        for (int coach : new int[]{7, 3, 9}) stack.push(coach);
        System.out.println("ArrayDeque: queue " + queue + ", poll " + queue.poll() + "; stack " + stack + ", pop " + stack.pop());
    }
}
