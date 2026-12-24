import java.util.*;

public class LowbitPaths {
    public static void main(String[] args) {
        for (int i : new int[]{12, 13, 6, 1, 0}) {
            System.out.println(i + " & -" + i + " = " + (i & -i));
        }
        List<Integer> read = new ArrayList<>();
        for (int i = 13; i > 0; i -= i & -i) read.add(i);          // a prefix query from index 13
        System.out.println("prefix query from 13 reads " + read);
        List<Integer> updated = new ArrayList<>();
        for (int i = 5; i <= 16; i += i & -i) updated.add(i);        // an update at index 5, n = 16
        System.out.println("update at 5 (n = 16) changes " + updated);
    }
}
