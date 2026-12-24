// Lesson 3.1 · Counting work. Each method counts how many times its innermost statement runs
// for n trains in a day's timetable, so the counts can be checked against the formulas derived
// in the lesson. The count is the "basic operation"; the loops around it are what we analyse.
// Run: java --source 21 CountWork.java
public class CountWork {

    // One pass over the trains, for example to add up the passengers: n steps.
    static long onePass(int n) {
        long steps = 0;
        for (int i = 0; i < n; i++) steps++;
        return steps;
    }

    // Every pair of trains i < j, for example to find two trains on one platform at one minute.
    static long allPairs(int n) {
        long steps = 0;
        for (int i = 0; i < n; i++)
            for (int j = i + 1; j < n; j++) steps++;
        return steps;
    }

    // Halve the part of the timetable still to search until one train is left.
    static long halvings(int n) {
        long steps = 0;
        for (int size = n; size > 1; size /= 2) steps++;
        return steps;
    }

    // Blocks of 1, 2, 4, 8, ... trains: two nested loops, yet fewer than 2n steps in total.
    static long doublingBlocks(int n) {
        long steps = 0;
        for (int len = 1; len < n; len *= 2)
            for (int i = 0; i < len; i++) steps++;
        return steps;
    }

    // For every stride s, visit trains 0, s, 2s, ...: about n/1 + n/2 + ... + n/n steps.
    static long everyStride(int n) {
        long steps = 0;
        for (int s = 1; s <= n; s++)
            for (int i = 0; i < n; i += s) steps++;
        return steps;
    }

    interface Counter { long count(int n); }

    public static void main(String[] args) {
        int[] sizes = {1000, 2000, 4000, 8000};
        String[] names = {"onePass", "allPairs", "halvings", "doublingBlocks", "everyStride"};
        Counter[] counters = {CountWork::onePass, CountWork::allPairs, CountWork::halvings,
                              CountWork::doublingBlocks, CountWork::everyStride};
        System.out.printf(java.util.Locale.ROOT, "%-15s", "steps for n =");
        for (int n : sizes) System.out.printf(java.util.Locale.ROOT, "%10d", n);
        System.out.printf(java.util.Locale.ROOT, "%16s%n", "last doubling");
        for (int k = 0; k < names.length; k++) {
            System.out.printf(java.util.Locale.ROOT, "%-15s", names[k]);
            long before = 0, last = 0;
            for (int n : sizes) {
                before = last;
                last = counters[k].count(n);
                System.out.printf(java.util.Locale.ROOT, "%10d", last);
            }
            long grew = last - before;
            String change = grew <= 2 ? "+" + grew : String.format(java.util.Locale.ROOT, "x%.2f", (double) last / before);
            System.out.printf(java.util.Locale.ROOT, "%16s%n", change);
        }
        int n = 8000;
        System.out.println("allPairs(8000) = 8000 * 7999 / 2 = " + (long) n * (n - 1) / 2);
        System.out.println("doublingBlocks(8000) = 1 + 2 + ... + 4096 = 2 * 4096 - 1 = " + (2 * 4096 - 1));
    }
}
