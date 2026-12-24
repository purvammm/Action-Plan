// Lesson 3.4 · Amortised growth. Part 1 watches a real StringBuilder grow (capacity() is public)
// and counts the characters copied at each growth. Part 2 simulates three growth rules for 10^6
// appends and counts the element copies: doubling, the ArrayList rule from the JDK 21 source
// (new capacity = old + old >> 1, starting at 10), and a fixed step of 16 slots.
// Run: java --source 21 Growth.java
import java.util.Locale;
import java.util.function.IntUnaryOperator;

public class Growth {
    static void simulate(String rule, int start, IntUnaryOperator grow, int n) {
        int capacity = start, size = 0, growths = 0;
        long copies = 0;
        for (int i = 0; i < n; i++) {
            if (size == capacity) {                         // full: allocate a bigger array, copy everything
                copies += size;
                capacity = grow.applyAsInt(capacity);
                growths++;
            }
            size++;                                         // write the new element
        }
        System.out.printf(Locale.ROOT, "  %-34s %5d growths, %,15d copies, %,10.2f copies per append%n",
                rule, growths, copies, (double) copies / n);
    }

    public static void main(String[] args) {
        System.out.println("A real StringBuilder, one character at a time:");
        StringBuilder sb = new StringBuilder();
        int capacity = sb.capacity(), growths = 0;
        long copied = 0;
        System.out.println("  new StringBuilder(): capacity " + capacity);
        for (int length = 1; length <= 1_000_000; length++) {
            sb.append('a');
            if (sb.capacity() != capacity) {
                copied += length - 1;                       // the characters already there move to the new array
                growths++;
                if (growths <= 4) System.out.println("  append " + length + ": capacity " + capacity + " -> " + sb.capacity());
                capacity = sb.capacity();
            }
        }
        System.out.printf(Locale.ROOT, "  after 1,000,000 appends: capacity %,d, %d growths, %,d characters copied, %.2f per append%n",
                capacity, growths, copied, copied / 1e6);

        System.out.println("Three growth rules, 1,000,000 appends:");
        simulate("double: 1, 2, 4, 8, ...", 1, c -> 2 * c, 1_000_000);
        simulate("ArrayList: 10, 15, 22, 33, ...", 10, c -> c + (c >> 1), 1_000_000);
        simulate("fixed step: 16, 32, 48, 64, ...", 16, c -> c + 16, 1_000_000);
    }
}
