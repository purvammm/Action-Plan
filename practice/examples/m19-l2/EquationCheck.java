import java.util.*;

// Lesson 19.2 · Try it: station-code rules checked in two passes ("=" first) and in one pass.
public class EquationCheck {
    static int[] parent, size;

    static int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];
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

    static String check(String[] rules, boolean twoPasses) {
        Map<String, Integer> ids = new HashMap<>();
        int[][] rule = new int[rules.length][];
        for (int k = 0; k < rules.length; k++) {
            String[] p = rules[k].split(" ");
            int a = ids.computeIfAbsent(p[0], s -> ids.size());
            int b = ids.computeIfAbsent(p[2], s -> ids.size());
            rule[k] = new int[]{a, b, p[1].equals("=") ? 1 : 0};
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
        return "consistent";
    }

    public static void main(String[] args) {
        String[] rules = {"NDLS != CNB", "NDLS = AGC", "LKO != AGC", "CNB = LKO", "AGC = LKO"};
        System.out.println("two passes: " + check(rules, true));
        System.out.println("one pass:   " + check(rules, false));
    }
}
