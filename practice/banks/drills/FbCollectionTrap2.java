// FbCollectionTrap2.java · find-the-bug item fb-collection-trap-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbCollectionTrap2.java
import java.util.*;
import java.util.concurrent.Callable;

public class FbCollectionTrap2 {
    static class Buggy {
        // @code-start
        // The k cheapest fares, in increasing order.
        static List<Integer> cheapest(int[] fares, int k) {
            PriorityQueue<Integer> heap = new PriorityQueue<>(Comparator.reverseOrder());   // the k kept, largest on top
            for (int f : fares) {
                heap.offer(f);
                if (heap.size() > k) heap.poll();
            }
            return new ArrayList<>(heap); // @bug
        }
        // @code-end
    }

    static class Fixed {
        static List<Integer> cheapest(int[] fares, int k) {
            PriorityQueue<Integer> heap = new PriorityQueue<>(Comparator.reverseOrder());
            for (int f : fares) {
                heap.offer(f);
                if (heap.size() > k) heap.poll();
            }
            return heap.stream().sorted().toList(); // @fix
        }
    }

    static String attempt(Callable<?> task) {
        try {
            return String.valueOf(task.call());
        } catch (NullPointerException e) {
            return "NullPointerException";
        } catch (Throwable e) {
            return e.getClass().getSimpleName() + (e.getMessage() == null ? "" : ": " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        int[] fares = {900, 450, 700, 120, 800};
        System.out.println("input: cheapest([900, 450, 700, 120, 800], 3)");
        System.out.println("expected: " + attempt(() -> Fixed.cheapest(fares, 3)));
        System.out.println("observed: " + attempt(() -> Buggy.cheapest(fares, 3)));
    }
}
