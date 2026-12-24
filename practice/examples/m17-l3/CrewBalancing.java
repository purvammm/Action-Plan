import java.util.*;

// Lesson 17.3 · Pruning, measured. Rail Saathi wants to split the duty hours of a day's shifts
// among k crews so that every crew works exactly the same number of hours. The same search runs
// with three levels of pruning; calls counts the nodes of the search tree.
public class CrewBalancing {
    static long calls;

    // Invariant: shifts[0..i) are placed (crewOf says where), every load is at most target, and
    // the loads add up to the hours placed so far.
    static boolean fill(int[] shifts, int i, int[] load, int[] crewOf, int target, boolean symmetry) {
        calls++;
        if (i == shifts.length) return true;            // all placed, none over target: all exactly target
        for (int c = 0; c < load.length; c++) {
            if (load[c] + shifts[i] > target) continue;  // prune: this crew would work too long
            if (symmetry && c > 0 && load[c] == load[c - 1]) continue;   // same load as the crew before: same subtree
            load[c] += shifts[i];                        // choose
            crewOf[i] = c;
            if (fill(shifts, i + 1, load, crewOf, target, symmetry)) return true;   // explore; stop at the first answer
            load[c] -= shifts[i];                        // un-choose
        }
        return false;
    }

    static String solve(int[] hours, int k, String how) {
        int total = Arrays.stream(hours).sum();
        if (total % k != 0) return "impossible: " + total + " hours do not split into " + k + " equal parts";
        int[] shifts = hours.clone();
        if (!how.equals("input order")) {                // longest shifts first: they fail fastest
            Arrays.sort(shifts);
            for (int l = 0, r = shifts.length - 1; l < r; l++, r--) { int t = shifts[l]; shifts[l] = shifts[r]; shifts[r] = t; }
        }
        int[] load = new int[k], crewOf = new int[shifts.length];
        calls = 0;
        boolean ok = fill(shifts, 0, load, crewOf, total / k, how.equals("longest first, skip equal loads"));
        String line = String.format("%-32s %-5s %,9d calls", how, ok, calls);
        if (ok && !how.equals("input order") && how.contains("skip")) {
            List<List<Integer>> crews = new ArrayList<>();
            for (int c = 0; c < k; c++) crews.add(new ArrayList<>());
            for (int i = 0; i < shifts.length; i++) crews.get(crewOf[i]).add(shifts[i]);
            line += "  " + crews;
        }
        return line;
    }

    public static void main(String[] args) {
        int[] day = {2, 4, 3, 3, 6, 5, 5, 7, 6, 9, 9, 9};       // 68 hours: 4 crews of 17
        int[] hard = {2, 2, 1, 8, 3, 9, 3, 4, 8, 3, 9, 8};      // 60 hours: 4 crews of 15, but no split exists
        String[] levels = {"input order", "longest first", "longest first, skip equal loads"};
        System.out.println("12 shifts, 4 crews of 17 hours");
        for (String how : levels) System.out.println("  " + solve(day, 4, how));
        System.out.println("12 shifts, 4 crews of 15 hours");
        for (String how : levels) System.out.println("  " + solve(hard, 4, how));
        System.out.println("3 shifts, 2 crews: " + solve(new int[]{5, 5, 3}, 2, "longest first"));
    }
}
