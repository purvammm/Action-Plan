import java.util.*;

// Lesson 17.2 · Duplicates and constraints. Sort first, so equal values are neighbours; then
// among the children of one node, try each distinct value once. A constraint decides which
// choices a node may make at all; testing it before the recursive call prunes the subtree.
class DuplicateTemplates {

    // EVERY DISTINCT SUBSET when values repeat (the start-index tree).
    static List<List<Integer>> distinctSubsets(int[] nums) {
        int[] a = nums.clone();                          // do not reorder the caller's array
        Arrays.sort(a);                                  // equal values side by side
        List<List<Integer>> out = new ArrayList<>();
        pick(a, 0, new ArrayList<>(), out);
        return out;
    }

    // Invariant: path is a sorted choice from a[0..start); among the children of this call each
    // distinct value is chosen once, at its first index i >= start.
    private static void pick(int[] a, int start, List<Integer> path, List<List<Integer>> out) {
        out.add(new ArrayList<>(path));                  // every node is a subset here
        for (int i = start; i < a.length; i++) {
            if (i > start && a[i] == a[i - 1]) continue; // a sibling with the same value: only repeats
            // What varies for a target sum: pass remaining, and first
            //     if (a[i] > remaining) break;          // sorted: every later value is too big as well
            path.add(a[i]);                              // choose
            pick(a, i + 1, path, out);                   // explore: i + 1 uses each element once, i reuses it
            path.remove(path.size() - 1);                // un-choose
        }
    }

    // EVERY DISTINCT ORDER when values repeat (the used[] tree).
    static List<List<Integer>> distinctOrders(int[] nums) {
        int[] a = nums.clone();
        Arrays.sort(a);
        List<List<Integer>> out = new ArrayList<>();
        arrange(a, new boolean[a.length], new ArrayList<>(), out);
        return out;
    }

    // Invariant: used marks exactly the indexes in path, and the copies of each value enter path
    // in index order (a copy may go next only after the copy before it).
    private static void arrange(int[] a, boolean[] used, List<Integer> path, List<List<Integer>> out) {
        if (path.size() == a.length) {
            out.add(new ArrayList<>(path));
            return;
        }
        for (int i = 0; i < a.length; i++) {
            if (used[i]) continue;
            if (i > 0 && a[i] == a[i - 1] && !used[i - 1]) continue;   // the earlier copy is still free
            used[i] = true;
            path.add(a[i]);
            arrange(a, used, path, out);
            path.remove(path.size() - 1);
            used[i] = false;
        }
    }

    // A CONSTRAINT AS A RULE ON THE NEXT CHOICE: every code of length n over the given letters in
    // which no letter appears twice in a row. Only valid prefixes are ever built.
    static List<String> codesWithoutRepeats(char[] letters, int n) {
        List<String> out = new ArrayList<>();
        build(letters, n, new StringBuilder(), out);
        return out;
    }

    private static void build(char[] letters, int n, StringBuilder sb, List<String> out) {
        if (sb.length() == n) {
            out.add(sb.toString());
            return;
        }
        for (char c : letters) {
            if (sb.length() > 0 && sb.charAt(sb.length() - 1) == c) continue;   // the rule, tested before choosing
            sb.append(c);                                // choose
            build(letters, n, sb, out);                  // explore
            sb.deleteCharAt(sb.length() - 1);            // un-choose: O(1) at the end
        }
    }
}
