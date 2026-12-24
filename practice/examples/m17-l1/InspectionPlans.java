import java.util.*;

// Lesson 17.1 · The backtracking template on two Rail Saathi planning questions:
// which stations an inspection team visits (combinations) and in which order (permutations).
public class InspectionPlans {
    static long calls;                               // one call = one node of the decision tree

    // Invariant: path holds the stations chosen so far, in index order, all from stations[0..start).
    // The call adds every way to finish path to k stations, then leaves path as it found it.
    static void choose(String[] stations, int k, int start, List<String> path,
                       List<List<String>> plans, boolean prune) {
        calls++;
        if (path.size() == k) {                      // a leaf: a complete plan
            plans.add(new ArrayList<>(path));        // record a copy: path keeps changing
            return;
        }
        for (int i = start; i < stations.length; i++) {
            if (prune && stations.length - i < k - path.size()) break;   // too few stations left
            path.add(stations[i]);                   // choose
            choose(stations, k, i + 1, path, plans, prune);              // explore: later stations only
            path.remove(path.size() - 1);            // un-choose
        }
    }

    // Invariant: used[i] is true exactly for the stations in path.
    static void order(String[] stations, boolean[] used, List<String> path, List<List<String>> orders) {
        calls++;
        if (path.size() == stations.length) {        // a leaf: every station placed
            orders.add(new ArrayList<>(path));
            return;
        }
        for (int i = 0; i < stations.length; i++) {
            if (used[i]) continue;                   // already in this order
            used[i] = true;                          // choose
            path.add(stations[i]);
            order(stations, used, path, orders);     // explore
            path.remove(path.size() - 1);            // un-choose both changes
            used[i] = false;
        }
    }

    static String show(List<List<String>> lists) {
        StringBuilder sb = new StringBuilder();
        for (List<String> l : lists) sb.append(sb.length() == 0 ? "" : " ").append(l);
        return sb.toString();
    }

    public static void main(String[] args) {
        String[] four = {"Agra", "Bhopal", "Chennai", "Delhi"};
        List<List<String>> plans = new ArrayList<>();
        calls = 0;
        choose(four, 2, 0, new ArrayList<>(), plans, false);
        long plain = calls;
        calls = 0;
        choose(four, 2, 0, new ArrayList<>(), new ArrayList<>(), true);
        System.out.println("Two of four stations for a surprise check:");
        System.out.println("  " + show(plans));
        System.out.println("  " + plans.size() + " plans, " + plain + " calls; with the \"too few left\" check, " + calls + " calls");

        String[] ten = new String[10];
        for (int i = 0; i < 10; i++) ten[i] = "S" + i;
        List<List<String>> five = new ArrayList<>();
        calls = 0;
        choose(ten, 5, 0, new ArrayList<>(), five, false);
        plain = calls;
        calls = 0;
        choose(ten, 5, 0, new ArrayList<>(), new ArrayList<>(), true);
        System.out.println("Five of ten stations: " + five.size() + " plans, " + plain + " calls; with the check, " + calls + " calls");

        String[] three = {"Agra", "Bhopal", "Chennai"};
        List<List<String>> orders = new ArrayList<>();
        calls = 0;
        order(three, new boolean[3], new ArrayList<>(), orders);
        System.out.println("Orders for visiting three stations:");
        System.out.println("  " + show(orders));
        System.out.println("  " + orders.size() + " orders, " + calls + " calls");

        System.out.println("Counting leaves: orders of n stations");
        for (int n = 1; n <= 8; n++) {
            String[] s = new String[n];
            for (int i = 0; i < n; i++) s[i] = "S" + i;
            List<List<String>> all = new ArrayList<>();
            calls = 0;
            order(s, new boolean[n], new ArrayList<>(), all);
            System.out.printf("  n = %d: %6d leaves, %7d calls, calls / leaves = %.3f%n",
                    n, all.size(), calls, (double) calls / all.size());
        }
    }
}
