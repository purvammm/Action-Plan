import java.util.*;

// Lesson 19.2 · Rail Saathi's fare team sends rules about fare zones: "A = B" (same zone) or
// "A != B" (different zones). Can all the rules hold at once? Stations are strings, so each gets
// an int id first. The correct check applies every "=" rule before it tests any "!=" rule.
public class FareZones {
    static int[] parent, size;

    static int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];                 // path halving
            x = parent[x];
        }
        return x;
    }

    static void union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return;
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        size[ra] += size[rb];
    }

    static int id(Map<String, Integer> ids, String name) {
        Integer i = ids.get(name);
        if (i == null) { i = ids.size(); ids.put(name, i); }
        return i;
    }

    // Returns the first "!=" rule that the "=" rules contradict, or null if every rule can hold.
    // twoPasses = false is the tempting version that tests each "!=" rule as soon as it is read.
    static String check(String[] rules, boolean twoPasses) {
        Map<String, Integer> ids = new HashMap<>();
        int[][] rule = new int[rules.length][];
        for (int k = 0; k < rules.length; k++) {
            String[] p = rules[k].split(" ");             // "Surat = Navsari" or "Surat != Vadodara"
            rule[k] = new int[]{id(ids, p[0]), id(ids, p[2]), p[1].equals("=") ? 1 : 0};
        }
        parent = new int[ids.size()];
        size = new int[ids.size()];
        for (int i = 0; i < parent.length; i++) { parent[i] = i; size[i] = 1; }
        if (twoPasses) for (int[] r : rule) if (r[2] == 1) union(r[0], r[1]);
        for (int k = 0; k < rules.length; k++) {
            int[] r = rule[k];
            if (r[2] == 1) { if (!twoPasses) union(r[0], r[1]); }
            else if (find(r[0]) == find(r[1])) return rules[k];
        }
        return null;
    }

    public static void main(String[] args) {
        String[] gujarat = {"Surat = Navsari", "Vadodara = Anand", "Surat != Vadodara", "Bharuch = Ankleshwar", "Navsari != Bharuch"};
        String[] late = {"Surat != Anand", "Surat = Bharuch", "Bharuch = Vadodara", "Vadodara = Anand"};
        for (String[] rules : List.of(gujarat, late)) {
            System.out.println(String.join(", ", rules));
            String bad = check(rules, true);
            System.out.println("  two passes: " + (bad == null ? "consistent" : "contradiction at \"" + bad + "\""));
            String oneBad = check(rules, false);
            System.out.println("  one pass:   " + (oneBad == null ? "consistent" : "contradiction at \"" + oneBad + "\""));
        }
    }
}
