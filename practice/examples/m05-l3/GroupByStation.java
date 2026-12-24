import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

public class GroupByStation {
    // The grouping key: equal exactly when two entries name the same station.
    static String signature(String typed) {
        return typed.strip().toLowerCase();
    }

    public static void main(String[] args) {
        // Station names as booking agents typed them.
        String[] typed = {"Pune", "SURAT ", " pune", "Vadodara", "surat", "PUNE", "Surat"};

        // TreeMap only to print the groups in a fixed order; a HashMap groups just as well.
        Map<String, List<String>> groups = new TreeMap<>();
        for (String t : typed) {
            groups.computeIfAbsent(signature(t), k -> new ArrayList<>()).add(t);
        }
        // After the loop: each signature maps to every entry that has it, in input order.
        for (Map.Entry<String, List<String>> e : groups.entrySet()) {
            List<String> quoted = new ArrayList<>();
            for (String s : e.getValue()) quoted.add("\"" + s + "\"");
            System.out.println(e.getKey() + " <- " + quoted);
        }

        // The busiest station: a frequency map, with the tie rule in the comparison.
        Map<String, Integer> count = new TreeMap<>();
        for (String t : typed) count.merge(signature(t), 1, Integer::sum);
        String best = null;
        for (Map.Entry<String, Integer> e : count.entrySet()) {
            if (best == null || e.getValue() > count.get(best)
                    || (e.getValue().equals(count.get(best)) && e.getKey().compareTo(best) < 0)) {
                best = e.getKey();
            }
        }
        System.out.println("busiest: " + best + " (" + count.get(best) + ")");
    }
}
