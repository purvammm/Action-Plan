import java.util.ArrayList;
import java.util.List;

public class Counters {
    // Up through the return value: lateFrom(delays, i) returns how many of delays[i..] exceed 5 minutes.
    static int lateFrom(int[] delays, int i) {
        if (i == delays.length) return 0;                     // the empty suffix has no late trains
        int rest = lateFrom(delays, i + 1);                   // trusted: the count for delays[i + 1..]
        return rest + (delays[i] > 5 ? 1 : 0);
    }

    // Down through a parameter: acc is the count for delays[0..i); the call returns the whole count.
    static int lateAcc(int[] delays, int i, int acc) {
        if (i == delays.length) return acc;
        return lateAcc(delays, i + 1, acc + (delays[i] > 5 ? 1 : 0));
    }

    // Into a shared object: every frame appends to the same list, so nothing has to be returned.
    static void collectLate(int[] delays, int[] trains, int i, List<Integer> out) {
        if (i == delays.length) return;
        if (delays[i] > 5) out.add(trains[i]);
        collectLate(delays, trains, i + 1, out);
    }

    public static void main(String[] args) {
        int[] trains = {101, 102, 103, 104, 105};
        int[] delays = {7, 0, 12, 3, 25};                     // minutes late at Vadodara
        System.out.println("returned value: " + lateFrom(delays, 0));
        System.out.println("accumulator:    " + lateAcc(delays, 0, 0));
        List<Integer> late = new ArrayList<>();
        collectLate(delays, trains, 0, late);
        System.out.println("shared list:    " + late);
    }
}
