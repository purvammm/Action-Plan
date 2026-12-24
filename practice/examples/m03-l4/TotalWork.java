// Lesson 3.4 · Count the whole loop, not the worst single step. A monotonic stack (for every
// train, the next train with more passengers) and a two-pointer scan (the longest run of
// segments within a fare budget) both hide an inner while loop, yet each element enters and
// leaves at most once, so the total work is at most 2n.
// Run: java --source 21 TotalWork.java
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Deque;
import java.util.Locale;
import java.util.Random;

public class TotalWork {
    static long pushes, pops, mostPops;

    // next[i] = index of the first later train with more passengers, or -1.
    static int[] nextBusier(int[] passengers) {
        int n = passengers.length;
        int[] next = new int[n];
        Arrays.fill(next, -1);
        Deque<Integer> waiting = new ArrayDeque<>();     // indices still waiting; counts fall from bottom to top
        pushes = pops = mostPops = 0;
        for (int i = 0; i < n; i++) {
            long popsNow = 0;
            while (!waiting.isEmpty() && passengers[waiting.peek()] < passengers[i]) {
                next[waiting.pop()] = i;
                popsNow++;
            }
            waiting.push(i);
            pushes++;
            pops += popsNow;
            mostPops = Math.max(mostPops, popsNow);
        }
        return next;
    }

    static long rightMoves, leftMoves;

    // Longest run of consecutive segments whose fares add up to at most budget (all fares > 0).
    static int longestWithin(int[] fare, long budget) {
        int best = 0, left = 0;
        long sum = 0;
        rightMoves = leftMoves = 0;
        for (int right = 0; right < fare.length; right++) {
            sum += fare[right];
            rightMoves++;
            while (sum > budget) {
                sum -= fare[left++];
                leftMoves++;
            }
            best = Math.max(best, right - left + 1);
        }
        return best;
    }

    static void stackReport(String what) {
        System.out.printf(Locale.ROOT, "  %s: pushes %,d, pops %,d, most pops in one step %,d%n", what, pushes, pops, mostPops);
    }

    public static void main(String[] args) {
        System.out.println("Next busier train with a monotonic stack:");
        int[] small = {5, 4, 3, 2, 1, 6};
        System.out.println("  passengers " + Arrays.toString(small) + " -> next " + Arrays.toString(nextBusier(small)));
        stackReport("6 trains");

        int n = 1_000_000;
        Random rnd = new Random(7);
        int[] random = new int[n];
        for (int i = 0; i < n; i++) random[i] = 1 + rnd.nextInt(2000);
        nextBusier(random);
        stackReport("10^6 random counts");

        int[] falling = new int[n];
        for (int i = 0; i < n - 1; i++) falling[i] = n - i;    // n, n-1, ..., 2
        falling[n - 1] = n + 1;                                  // then the busiest train of all
        nextBusier(falling);
        stackReport("10^6 falling, then one big");

        System.out.println("Longest run within a budget, with two pointers:");
        int[] fare = new int[n];
        for (int i = 0; i < n; i++) fare[i] = 10 + rnd.nextInt(491);   // Rs 10 to Rs 500 per segment
        int best = longestWithin(fare, 5_000);
        System.out.printf(Locale.ROOT, "  10^6 segments, budget Rs 5000: longest %d segments; right moved %,d times, left %,d times, %,d moves in total%n",
                best, rightMoves, leftMoves, rightMoves + leftMoves);
    }
}
