// TreeStructures.java · ordered structures in JDK 21 and by hand: TreeMap's height on increasing
// keys (read from its private fields), floor and ceiling on a Rail Saathi timetable, the cost of
// headMap(t).size(), a plain BST's height on sorted and random input, and BST deletion checked
// against TreeSet.
// Questions: int-treemap, int-bst-balance, int-bst-delete, int-treemap-rank.
// Run: java --add-opens java.base/java.util=ALL-UNNAMED --source 21 TreeStructures.java
// Lines starting with [timing] vary from run to run.
import java.lang.reflect.Field;
import java.util.*;

public class TreeStructures {
    static Field ROOT, LEFT, RIGHT;
    static int height(Object e) throws Exception {          // in nodes; an empty tree has height 0
        int h = 0;
        ArrayDeque<Object[]> st = new ArrayDeque<>();
        if (e != null) st.push(new Object[]{e, 1});
        while (!st.isEmpty()) {
            Object[] top = st.pop();
            int d = (Integer) top[1];
            h = Math.max(h, d);
            Object l = LEFT.get(top[0]), r = RIGHT.get(top[0]);
            if (l != null) st.push(new Object[]{l, d + 1});
            if (r != null) st.push(new Object[]{r, d + 1});
        }
        return h;
    }

    // A plain BST without balancing (iterative, so a path of 10 000 nodes is fine).
    static final class Node { int key; Node left, right; Node(int k) { key = k; } }
    static Node insert(Node root, int k) {
        Node nn = new Node(k);
        if (root == null) return nn;
        Node cur = root;
        while (true) {
            if (k == cur.key) return root;
            if (k < cur.key) { if (cur.left == null) { cur.left = nn; return root; } cur = cur.left; }
            else { if (cur.right == null) { cur.right = nn; return root; } cur = cur.right; }
        }
    }
    static Node delete(Node root, int k) {                 // recursive; fine for the balanced-ish random test
        if (root == null) return null;
        if (k < root.key) root.left = delete(root.left, k);
        else if (k > root.key) root.right = delete(root.right, k);
        else {
            if (root.left == null) return root.right;
            if (root.right == null) return root.left;
            Node s = root.right;                            // the in-order successor: leftmost of the right subtree
            while (s.left != null) s = s.left;
            root.key = s.key;
            root.right = delete(root.right, s.key);
        }
        return root;
    }
    static int bstHeight(Node r) {
        int h = 0;
        ArrayDeque<Object[]> st = new ArrayDeque<>();
        if (r != null) st.push(new Object[]{r, 1});
        while (!st.isEmpty()) { Object[] t = st.pop(); Node x = (Node) t[0]; int d = (Integer) t[1]; h = Math.max(h, d); if (x.left != null) st.push(new Object[]{x.left, d + 1}); if (x.right != null) st.push(new Object[]{x.right, d + 1}); }
        return h;
    }
    static void inorder(Node r, List<Integer> out) {
        ArrayDeque<Node> st = new ArrayDeque<>();
        Node cur = r;
        while (cur != null || !st.isEmpty()) { while (cur != null) { st.push(cur); cur = cur.left; } cur = st.pop(); out.add(cur.key); cur = cur.right; }
    }

    public static void main(String[] args) throws Exception {
        ROOT = TreeMap.class.getDeclaredField("root"); ROOT.setAccessible(true);
        Class<?> entry = Class.forName("java.util.TreeMap$Entry");
        LEFT = entry.getDeclaredField("left"); LEFT.setAccessible(true);
        RIGHT = entry.getDeclaredField("right"); RIGHT.setAccessible(true);

        for (int n : new int[]{10_000, 1_000_000}) {
            TreeMap<Integer, Integer> tm = new TreeMap<>();
            for (int i = 1; i <= n; i++) tm.put(i, i);
            System.out.printf("TreeMap, keys 1..%d in increasing order: height %d nodes (2 log2(n + 1) = %.1f, log2(n + 1) = %.1f)%n",
                n, height(ROOT.get(tm)), 2 * Math.log(n + 1) / Math.log(2), Math.log(n + 1) / Math.log(2));
        }

        // A timetable keyed by minute of the day.
        TreeMap<Integer, String> departures = new TreeMap<>(Map.of(330, "T4300", 415, "T5100", 580, "T7400", 735, "T6200", 1290, "T8500"));
        System.out.println("first departure at or after 09:40 (580): " + departures.ceilingEntry(580) + "; last before 09:40: " + departures.lowerEntry(580)
            + "; at or after 22:00 (1320): " + departures.ceilingEntry(1320));
        try { departures.put(null, "x"); } catch (NullPointerException e) { System.out.println("TreeMap.put(null, ...) with natural ordering: NullPointerException"); }
        TreeMap<Integer, String> withNull = new TreeMap<>(Comparator.nullsFirst(Comparator.<Integer>naturalOrder()));
        withNull.put(600, "T4300"); withNull.put(null, "unscheduled");
        System.out.println("with Comparator.nullsFirst: " + withNull);

        // headMap(t).size() counts the view's entries one by one.
        TreeMap<Integer, Integer> big = new TreeMap<>();
        Random rnd = new Random(9);
        while (big.size() < 100_000) big.put(rnd.nextInt(1_000_000), 0);
        long t0 = System.nanoTime(), total = 0;
        for (int q = 0; q < 1000; q++) { total += big.headMap(rnd.nextInt(1_000_000)).size(); big.put(-1 - q, 0); }
        long t1 = System.nanoTime();
        System.out.printf("[timing] 1000 headMap(t).size() calls on 100 000 keys (map changing between calls): %.0f ms, %d entries counted%n", (t1 - t0) / 1e6, total);

        // TreeMap against HashMap: 10^6 random puts, then 10^6 gets.
        int[] keys0 = new int[1_000_000];
        Random kr = new Random(21);
        for (int i = 0; i < keys0.length; i++) keys0[i] = kr.nextInt();
        long tTree = Long.MAX_VALUE, tHash = Long.MAX_VALUE, chk = 0;
        for (int round = 0; round < 3; round++) {
            long s0 = System.nanoTime();
            TreeMap<Integer, Integer> tmap = new TreeMap<>();
            for (int k : keys0) tmap.put(k, k);
            for (int k : keys0) chk += tmap.get(k);
            long s1 = System.nanoTime();
            HashMap<Integer, Integer> hmap = new HashMap<>();
            for (int k : keys0) hmap.put(k, k);
            for (int k : keys0) chk += hmap.get(k);
            long s2 = System.nanoTime();
            tTree = Math.min(tTree, s1 - s0); tHash = Math.min(tHash, s2 - s1);
        }
        System.out.printf("[timing] 10^6 random puts then 10^6 gets, best of 3: TreeMap %.0f ms, HashMap %.0f ms (%d)%n", tTree / 1e6, tHash / 1e6, chk);

        // A plain BST: sorted input makes a path; random input stays shallow.
        Node path = null;
        for (int i = 0; i < 10_000; i++) path = insert(path, i);
        List<Integer> keys = new ArrayList<>();
        for (int i = 0; i < 10_000; i++) keys.add(i);
        Collections.shuffle(keys, new Random(11));
        Node rand = null;
        for (int k : keys) rand = insert(rand, k);
        System.out.println("plain BST of 10 000 keys: height " + bstHeight(path) + " nodes from sorted input, " + bstHeight(rand) + " from shuffled input");

        // Deletion with the successor, checked against TreeSet on random operations.
        Random r = new Random(13);
        Node root = null;
        TreeSet<Integer> ref = new TreeSet<>();
        boolean same = true;
        for (int op = 0; op < 200_000; op++) {
            int k = r.nextInt(5000);
            if (r.nextBoolean()) { root = insert(root, k); ref.add(k); } else { root = delete(root, k); ref.remove(k); }
            if (op % 1000 == 0) { List<Integer> got = new ArrayList<>(); inorder(root, got); if (!got.equals(new ArrayList<>(ref))) same = false; }
        }
        List<Integer> got = new ArrayList<>();
        inorder(root, got);
        System.out.println("BST insert/delete, 200 000 random operations: in-order traversal equals the TreeSet every 1000 operations: " + (same && got.equals(new ArrayList<>(ref))));
    }
}
