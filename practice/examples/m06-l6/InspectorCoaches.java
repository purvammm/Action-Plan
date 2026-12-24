import java.util.Arrays;

// A Rail Saathi ticket inspector has time for exactly k coaches and can only enter from the
// ends of the train: each coach she checks is the first or the last one not yet checked.
// passengers[i] is the count in coach i. What is the most passengers she can check?
public class InspectorCoaches {

    // Look at what is kept: the coaches she skips are one contiguous block of n - k coaches.
    // Checking the most means skipping the block with the smallest sum: a fixed window.
    static long mostChecked(int[] passengers, int k) {
        int n = passengers.length, keep = n - k;
        long total = 0, window = 0, smallest;
        for (int p : passengers) total += p;
        for (int i = 0; i < keep; i++) window += passengers[i];
        smallest = window;
        for (int right = keep; right < n; right++) {
            window += passengers[right] - passengers[right - keep];   // one enters, one leaves
            smallest = Math.min(smallest, window);
        }
        return total - smallest;
    }

    // The direct way: try every split of i coaches from the front and k - i from the back.
    static long mostCheckedSplits(int[] passengers, int k) {
        int n = passengers.length;
        long best = 0;
        for (int i = 0; i <= k; i++) {
            long sum = 0;
            for (int f = 0; f < i; f++) sum += passengers[f];
            for (int b = 0; b < k - i; b++) sum += passengers[n - 1 - b];
            best = Math.max(best, sum);
        }
        return best;
    }

    // A greedy that always enters at the fuller end. It looks plausible and is wrong.
    static long greedy(int[] passengers, int k) {
        int lo = 0, hi = passengers.length - 1;
        long sum = 0;
        for (int step = 0; step < k; step++) {
            if (passengers[lo] >= passengers[hi]) sum += passengers[lo++];
            else sum += passengers[hi--];
        }
        return sum;
    }

    public static void main(String[] args) {
        int[] passengers = {30, 5, 5, 90, 40, 20, 25};
        int k = 4;
        System.out.println("passengers = " + Arrays.toString(passengers) + ", k = " + k);
        System.out.println("skip the lightest block of " + (passengers.length - k) + ": " + mostChecked(passengers, k));
        System.out.println("try every split:          " + mostCheckedSplits(passengers, k));
        System.out.println("greedy, fuller end first: " + greedy(passengers, k));
    }
}
