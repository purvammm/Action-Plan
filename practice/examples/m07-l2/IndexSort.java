import java.util.Arrays;
import java.util.Comparator;

// Sorting indices by value (lesson 7.2): the trains keep their positions, and an index array
// says in which order to visit them. Delays are in minutes; negative means early.
public class IndexSort {
    public static void main(String[] args) {
        int[] delay = {5, -3, 12, 0, -3, 7};
        int n = delay.length;

        // 1. Boxed indices with a key comparator. Arrays.sort on objects is stable, so trains
        //    with equal delays (1 and 4) stay in index order.
        Integer[] order = new Integer[n];
        for (int i = 0; i < n; i++) order[i] = i;
        Arrays.sort(order, Comparator.comparingInt(i -> delay[i]));
        System.out.println("order by delay:   " + Arrays.toString(order));

        // 2. Most delayed first. reversed() flips the key; stability still keeps 1 before 4.
        Integer[] worstFirst = order.clone();
        Arrays.sort(worstFirst, Comparator.comparingInt((Integer i) -> delay[i]).reversed());
        System.out.println("most delayed:     " + Arrays.toString(worstFirst));

        // 3. The rank of each train: rank[i] = the position of train i in the sorted order.
        int[] rank = new int[n];
        for (int r = 0; r < n; r++) rank[order[r]] = r;
        System.out.println("rank:             " + Arrays.toString(rank));

        // 4. No boxing: pack (value, index) into one long. The value sits in the high 32 bits,
        //    so sorting the longs sorts by value, then by index. Works for negative values.
        long[] packed = new long[n];
        for (int i = 0; i < n; i++) packed[i] = ((long) delay[i] << 32) | i;
        Arrays.sort(packed);
        int[] order2 = new int[n];
        for (int r = 0; r < n; r++) order2[r] = (int) packed[r];      // the low 32 bits
        System.out.println("order via longs:  " + Arrays.toString(order2));
        System.out.println("delays unchanged: " + Arrays.toString(delay));
    }
}
