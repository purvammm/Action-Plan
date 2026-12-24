import java.util.*;

class Brute {
    // Add the new interval, replace any two overlapping intervals by their union until none
    // overlap, then sort by start. O(n^3) at worst.
    public int[][] insert(int[][] intervals, int[] newInterval) {
        List<int[]> list = new ArrayList<>();
        for (int[] iv : intervals) list.add(new int[]{iv[0], iv[1]});
        list.add(new int[]{newInterval[0], newInterval[1]});
        boolean changed = true;
        while (changed) {
            changed = false;
            search:
            for (int i = 0; i < list.size(); i++) {
                for (int j = i + 1; j < list.size(); j++) {
                    int[] a = list.get(i), b = list.get(j);
                    if (a[0] <= b[1] && b[0] <= a[1]) {          // closed intervals share a point
                        a[0] = Math.min(a[0], b[0]);
                        a[1] = Math.max(a[1], b[1]);
                        list.remove(j);
                        changed = true;
                        break search;
                    }
                }
            }
        }
        list.sort(Comparator.comparingInt(iv -> iv[0]));
        return list.toArray(new int[0][]);
    }
}
