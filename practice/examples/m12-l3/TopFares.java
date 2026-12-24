import java.util.*;

// Lesson 12.3 · Top k with a heap of size k: a min-heap keeps the k largest, a max-heap the k smallest.
public class TopFares {
    record Run(String train, int delay) {              // delay in minutes; negative means early
        public String toString() { return train + " (" + delay + ")"; }
    }

    public static void main(String[] args) {
        int k = 3;
        // Tatkal fares (₹) on the Mumbai-Ahmedabad route, in the order they are booked.
        int[] fares = {1450, 890, 2210, 760, 1890, 2210, 640, 2500};
        PriorityQueue<Integer> top = new PriorityQueue<>();      // min-heap: the weakest of the k on top
        StringJoiner third = new StringJoiner(" ");
        for (int fare : fares) {
            top.offer(fare);
            if (top.size() > k) top.poll();                      // the smallest of k + 1 cannot be in the top k
            third.add(top.size() < k ? "-" : String.valueOf(top.peek()));
        }
        System.out.println("3rd highest fare after each booking: " + third);
        List<Integer> best = new ArrayList<>(top);
        best.sort(Comparator.reverseOrder());
        System.out.println("top 3 fares: " + best);

        // The k runs closest to on time: keep the k smallest |delay| in a MAX-heap of size k.
        List<Run> runs = List.of(new Run("12951", 14), new Run("12139", -3), new Run("22691", 0),
                new Run("11057", 25), new Run("12627", 3), new Run("12301", -7), new Run("12002", 3));
        Comparator<Run> closer = Comparator.comparingInt((Run r) -> Math.abs(r.delay())).thenComparing(Run::train);
        PriorityQueue<Run> keep = new PriorityQueue<>(closer.reversed());   // the worst kept run on top
        for (Run r : runs) {
            keep.offer(r);
            if (keep.size() > k) keep.poll();
        }
        List<Run> closest = new ArrayList<>(keep);
        closest.sort(closer);
        System.out.println("closest to on time: " + closest);
    }
}
