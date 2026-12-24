import java.util.Arrays;
import java.util.Comparator;

public class TrGreedy2 {
    // The most trips one rake can run; trips may not overlap (each is [start, end), end excluded).
    static int pick(int[][] trips, Comparator<int[]> order) {
        int[][] t = trips.clone();
        Arrays.sort(t, order);
        int count = 0, freeAt = Integer.MIN_VALUE;
        for (int[] trip : t) {
            if (trip[0] >= freeAt) {
                count++;
                freeAt = trip[1];
            }
        }
        return count;
    }

    public static void main(String[] args) {
        int[][] trips = {{1, 10}, {2, 3}, {4, 5}, {6, 8}};
        System.out.println(pick(trips, Comparator.comparingInt(t -> t[0])));
        System.out.println(pick(trips, Comparator.comparingInt(t -> t[1])));
    }
}
