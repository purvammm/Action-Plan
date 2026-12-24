import java.util.*;

// Lesson 21.3 · Coaches with serial numbers must be formed into rakes of w coaches with
// consecutive serials, using every coach once. The smallest serial left can only be the first coach
// of its rake (nothing smaller is left to come before it), so the greedy choice is forced.
public class CoachRakes {
    static String rakes(int[] serials, int w) {
        TreeMap<Integer, Integer> count = new TreeMap<>();   // serial -> coaches left with it
        for (int s : serials) count.merge(s, 1, Integer::sum);
        List<List<Integer>> out = new ArrayList<>();
        while (!count.isEmpty()) {
            int first = count.firstKey();                     // the smallest serial left starts a rake
            List<Integer> rake = new ArrayList<>();
            for (int s = first; s < first + w; s++) {
                Integer c = count.get(s);
                if (c == null) return "impossible: no coach " + s + " for the rake that starts at " + first;
                if (c == 1) count.remove(s); else count.put(s, c - 1);
                rake.add(s);
            }
            out.add(rake);
        }
        return out.toString();
    }

    public static void main(String[] args) {
        int[] yard = {102, 103, 101, 205, 204, 206, 104, 105, 106};
        System.out.println(Arrays.toString(yard) + ", w = 3: " + rakes(yard, 3));
        int[] other = {301, 302, 304, 305, 303, 307};
        System.out.println(Arrays.toString(other) + ", w = 3: " + rakes(other, 3));
    }
}
