import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Random;

// How many comparisons does List.sort (TimSort) make? Lesson 7.2, Try it.
public class TimSortCount {
    static long calls;

    static long count(List<Integer> list) {
        calls = 0;
        Comparator<Integer> counting = (a, b) -> { calls++; return Integer.compare(a, b); };
        new ArrayList<>(list).sort(counting);
        return calls;
    }

    public static void main(String[] args) {
        int n = 100_000;
        List<Integer> sorted = new ArrayList<>();
        for (int i = 0; i < n; i++) sorted.add(i);
        List<Integer> reversed = new ArrayList<>(sorted);
        Collections.reverse(reversed);
        List<Integer> shuffled = new ArrayList<>(sorted);
        Collections.shuffle(shuffled, new Random(7));

        System.out.println("n = " + n + ", n log2 n = " + Math.round(n * Math.log(n) / Math.log(2)));
        System.out.println("sorted:   " + count(sorted));
        System.out.println("reversed: " + count(reversed));
        System.out.println("shuffled: " + count(shuffled));
    }
}
