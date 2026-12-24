import java.util.HashSet;
import java.util.Set;

// Lesson 18.5, fix the bug: a state (cell, mask of keys held) packed into one int for a visited
// array. With K keys the mask runs from 0 to 2^K - 1, so the cell must be multiplied by 2^K, not K.
public class EncodeBug {
    public static void main(String[] args) {
        int cells = 4, keys = 3;
        Set<Integer> buggy = new HashSet<>(), fixed = new HashSet<>();
        for (int cell = 0; cell < cells; cell++)
            for (int mask = 0; mask < (1 << keys); mask++) {
                buggy.add(cell * keys + mask);
                fixed.add(cell * (1 << keys) + mask);
            }
        int states = cells * (1 << keys);
        System.out.println(states + " states; cell * K + mask gives " + buggy.size() + " ids, cell * 2^K + mask gives " + fixed.size());
    }
}
