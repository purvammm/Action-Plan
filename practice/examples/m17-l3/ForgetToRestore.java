import java.util.*;

// Lesson 17.3, try it: the equal-split search with and without the un-choose line.
public class ForgetToRestore {
    static boolean place(int[] a, int i, int[] load, int target, boolean restore) {
        if (i == a.length) return true;
        for (int g = 0; g < load.length; g++) {
            if (load[g] + a[i] > target) continue;
            load[g] += a[i];                                       // choose
            if (place(a, i + 1, load, target, restore)) return true;
            if (restore) load[g] -= a[i];                          // un-choose (missing in the buggy run)
        }
        return false;
    }

    public static void main(String[] args) {
        int[] shifts = {4, 3, 3, 2, 2, 2};                         // 16 hours, two crews of 8: {4, 2, 2} and {3, 3, 2}
        System.out.println("without the restore: " + place(shifts, 0, new int[2], 8, false));
        System.out.println("with the restore:    " + place(shifts, 0, new int[2], 8, true));
    }
}
