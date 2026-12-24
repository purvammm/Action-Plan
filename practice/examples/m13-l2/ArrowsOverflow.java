import java.util.*;

// Lesson 13.2 · Try it: the fewest points for closed intervals whose ends span the whole int range.
public class ArrowsOverflow {
    static int arrows(int[][] points, Comparator<int[]> byEnd) {
        int[][] sorted = points.clone();
        Arrays.sort(sorted, byEnd);
        int count = 0;
        long arrow = Long.MIN_VALUE;
        for (int[] p : sorted) {
            if (p[0] > arrow) {
                count++;
                arrow = p[1];
            }
        }
        return count;
    }

    public static void main(String[] args) {
        int[][] balloons = {{-2147483646, -2147483645}, {2147483646, 2147483647}};
        System.out.println("subtraction: " + arrows(balloons, (a, b) -> a[1] - b[1]));
        System.out.println("comparingInt: " + arrows(balloons, Comparator.comparingInt(a -> a[1])));
    }
}
