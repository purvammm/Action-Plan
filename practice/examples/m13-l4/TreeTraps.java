import java.util.*;

// Lesson 13.4 · Two collection traps with intervals in ordered structures.
public class TreeTraps {
    public static void main(String[] args) {
        // 1. Two boxed ends compared with ==: the same object only inside the Integer cache.
        TreeMap<Integer, Integer> ends = new TreeMap<>(Map.of(1, 100, 2, 100, 3, 1000, 4, 1000));
        System.out.println("ends of 1 and 2 (100):  == " + (ends.get(1) == ends.get(2)) + ", equals " + ends.get(1).equals(ends.get(2)));
        System.out.println("ends of 3 and 4 (1000): == " + (ends.get(3) == ends.get(4)) + ", equals " + ends.get(3).equals(ends.get(4)));

        // 2. A TreeSet treats elements that compare as 0 as the same element.
        TreeSet<int[]> byStartOnly = new TreeSet<>(Comparator.comparingInt(iv -> iv[0]));
        byStartOnly.add(new int[]{10, 20});
        boolean added = byStartOnly.add(new int[]{10, 15});
        System.out.println("TreeSet by start only: add [10, 15] after [10, 20] returns " + added + ", size " + byStartOnly.size());
    }
}
