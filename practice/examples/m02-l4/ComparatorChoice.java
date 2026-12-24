import java.util.*;

// Lesson 2.4 · try-it 2: four comparators for {train, minute} pairs on the same input.
public class ComparatorChoice {
    static String run(Comparator<int[]> cmp) {
        List<int[]> trains = new ArrayList<>(List.of(new int[]{12951, 960}, new int[]{12009, 375},
                new int[]{11007, 1200}, new int[]{12431, 45}, new int[]{22209, 610}));
        trains.sort(cmp);
        StringBuilder sb = new StringBuilder();
        for (int[] t : trains) sb.append(t[1]).append(' ');
        return sb.toString().trim();
    }

    public static void main(String[] args) {
        System.out.println("comparingInt(t -> t[1]):        " + run(Comparator.comparingInt(t -> t[1])));
        System.out.println("(a, b) -> a[1] > b[1] ? 1 : 0:  " + run((a, b) -> a[1] > b[1] ? 1 : 0));
        System.out.println("Integer.compare(b[1], a[1]):    " + run((a, b) -> Integer.compare(b[1], a[1])));
    }
}
