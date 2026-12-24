import java.util.*;

// Lesson 17.2 · Duplicates and constraints on one question: in which orders can the trains
// waiting at a Rail Saathi junction leave, when several trains are of the same type?
public class DistinctOrders {
    static long calls;                               // one call = one node of the decision tree

    // trains must be sorted, so that equal types sit side by side.
    // Invariant: used[i] is true exactly for the trains in path; with skip on, the copies of each
    // type appear in path in index order, so each distinct order is built exactly once.
    static void orders(String[] trains, boolean[] used, List<String> path, List<List<String>> out,
                       boolean skip, boolean noTwoExpress) {
        calls++;
        if (path.size() == trains.length) {
            out.add(new ArrayList<>(path));
            return;
        }
        for (int i = 0; i < trains.length; i++) {
            if (used[i]) continue;
            // The skip rule: a copy may go next only if the copy just before it is already placed.
            if (skip && i > 0 && trains[i].equals(trains[i - 1]) && !used[i - 1]) continue;
            // A constraint, checked when choosing: never two Express trains one after the other.
            if (noTwoExpress && trains[i].equals("Express") && !path.isEmpty() && path.getLast().equals("Express")) continue;
            used[i] = true;                          // choose
            path.add(trains[i]);
            orders(trains, used, path, out, skip, noTwoExpress);   // explore
            path.remove(path.size() - 1);            // un-choose
            used[i] = false;
        }
    }

    static List<List<String>> run(String[] trains, boolean skip, boolean noTwoExpress) {
        List<List<String>> out = new ArrayList<>();
        calls = 0;
        orders(trains, new boolean[trains.length], new ArrayList<>(), out, skip, noTwoExpress);
        return out;
    }

    static String show(List<List<String>> lists) {
        StringBuilder sb = new StringBuilder();
        for (List<String> l : lists) sb.append(sb.length() == 0 ? "" : " ").append(l);
        return sb.toString();
    }

    public static void main(String[] args) {
        String[] three = {"Express", "Express", "Local"};            // already sorted
        List<List<String>> plain = run(three, false, false);
        System.out.println("Departure orders of " + Arrays.toString(three));
        System.out.println("  without the skip rule: " + plain.size() + " orders, " + new HashSet<>(plain).size() + " of them distinct");
        System.out.println("    " + show(plain));
        List<List<String>> distinct = run(three, true, false);
        System.out.println("  with the skip rule: " + distinct.size() + " orders");
        System.out.println("    " + show(distinct));

        String[] five = {"Express", "Express", "Express", "Local", "Local"};
        System.out.println("Five trains, three Express and two Local");
        List<List<String>> a = run(five, false, false);
        System.out.println("  no skip rule: " + a.size() + " orders, " + calls + " calls");
        List<List<String>> b = run(five, true, false);
        System.out.println("  skip rule: " + b.size() + " orders, " + calls + " calls");
        List<List<String>> c = run(five, true, true);
        System.out.println("  skip rule and no two Express in a row: " + c.size() + " order, " + calls + " calls: " + show(c));
    }
}
