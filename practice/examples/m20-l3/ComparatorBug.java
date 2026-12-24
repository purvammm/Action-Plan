import java.util.*;

/**
 * Lesson 20.3 · a comparator that subtracts two long distances and casts the difference to int.
 * 3 000 000 000 - 0 does not fit in an int: the cast wraps it to a negative number, so the queue
 * believes the far entry is the closer one and polls it first.
 */
public class ComparatorBug {
    public static void main(String[] args) {
        Comparator<long[]> buggy = (a, b) -> (int) (a[0] - b[0]);
        Comparator<long[]> fixed = Comparator.comparingLong(e -> e[0]);
        for (Comparator<long[]> cmp : List.of(buggy, fixed)) {
            PriorityQueue<long[]> pq = new PriorityQueue<>(cmp);
            pq.add(new long[]{0, 1});
            pq.add(new long[]{3_000_000_000L, 2});
            System.out.println((cmp == buggy ? "buggy: " : "fixed: ") + "first poll has distance " + pq.poll()[0]);
        }
    }
}
