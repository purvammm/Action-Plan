// CollectionTraps.java · collection-API traps on JDK 21: remove(int) against remove(Object), keys
// that change or have no value equality, equals without hashCode, ConcurrentModificationException,
// Arrays.asList and List.of, aliasing through fill and nCopies, shallow clones, sorted sets whose
// comparator disagrees with equals, Arrays.binarySearch, descending primitive sorts, sequenced
// collections, and a static field that leaks between calls.
// Questions: java-remove-index, java-mutable-keys, java-array-keys, java-equals-hashcode,
// java-concurrent-modification, java-aslist-listof, java-aliasing, java-comparator-equals,
// java-binary-search-api, java-sort-descending, java-sequenced, java-static-state.
// Run: java --source 21 CollectionTraps.java
import java.util.*;

public class CollectionTraps {
    static final class Point {                       // equals without hashCode
        final int x, y; Point(int x, int y) { this.x = x; this.y = y; }
        @Override public boolean equals(Object o) { return o instanceof Point p && p.x == x && p.y == y; }
    }
    record Cell(int r, int c) {}

    static void subsets(int[] a, int i, List<Integer> path, List<List<Integer>> res, boolean copy) {
        if (i == a.length) { res.add(copy ? new ArrayList<>(path) : path); return; }
        subsets(a, i + 1, path, res, copy);
        path.add(a[i]);
        subsets(a, i + 1, path, res, copy);
        path.remove(path.size() - 1);
    }

    static int calls = 0;                            // a static counter that is never reset
    static int countCalls(int[] a) { for (int x : a) calls++; return calls; }

    public static void main(String[] args) {
        List<Integer> l = new ArrayList<>(List.of(10, 20, 30));
        l.remove(1);
        List<Integer> m = new ArrayList<>(List.of(10, 20, 30));
        m.remove(Integer.valueOf(10));
        Set<Integer> st = new HashSet<>(List.of(1, 2));
        st.remove(1);
        System.out.println("[10, 20, 30].remove(1) -> " + l + "; remove(Integer.valueOf(10)) -> " + m + "; a Set<Integer> {1, 2}.remove(1) -> " + st);

        // Mutable and array keys.
        Set<List<Integer>> routes = new HashSet<>();
        List<Integer> route = new ArrayList<>(List.of(1, 2));
        routes.add(route);
        route.add(3);
        System.out.println("list key changed after add: contains(route) " + routes.contains(route) + ", contains(List.of(1, 2, 3)) " + routes.contains(List.of(1, 2, 3)) + "; add again -> size " + (routes.add(route) ? routes.size() : -1));
        Map<int[], String> byArray = new HashMap<>();
        byArray.put(new int[]{2, 3}, "cell");
        Map<List<Integer>, String> byList = new HashMap<>(Map.of(List.of(2, 3), "cell"));
        Map<Cell, String> byRecord = new HashMap<>(Map.of(new Cell(2, 3), "cell"));
        System.out.println("get with a new equal key: int[] " + byArray.get(new int[]{2, 3}) + ", List.of " + byList.get(List.of(2, 3)) + ", record " + byRecord.get(new Cell(2, 3))
            + "; new int[]{2, 3}.equals(new int[]{2, 3}) " + new int[]{2, 3}.equals(new int[]{2, 3}) + ", Arrays.equals " + Arrays.equals(new int[]{2, 3}, new int[]{2, 3}));
        Set<Point> pts = new HashSet<>();
        pts.add(new Point(1, 2));
        System.out.println("equals without hashCode: new Point(1, 2).equals(new Point(1, 2)) " + new Point(1, 2).equals(new Point(1, 2)) + ", but the HashSet contains it: " + pts.contains(new Point(1, 2)));

        // Removing while iterating.
        List<Integer> w = new ArrayList<>(List.of(1, 2, 3, 4));
        try { for (Integer x : w) if (x % 2 == 0) w.remove(x); } catch (ConcurrentModificationException e) { System.out.println("remove inside for-each over [1, 2, 3, 4]: ConcurrentModificationException"); }
        List<Integer> quirk = new ArrayList<>(List.of(1, 2, 3));
        for (Integer x : quirk) if (x == 2) quirk.remove(x);
        System.out.println("removing the second-to-last element inside for-each: no exception, list " + quirk + " (3 was never visited)");
        List<Integer> ok = new ArrayList<>(List.of(1, 2, 3, 4));
        ok.removeIf(x -> x % 2 == 0);
        List<Integer> it = new ArrayList<>(List.of(1, 2, 3, 4));
        for (Iterator<Integer> i = it.iterator(); i.hasNext(); ) if (i.next() % 2 == 0) i.remove();
        Map<String, Integer> counts = new HashMap<>(Map.of("a", 1, "b", 2, "c", 3));
        counts.values().removeIf(v -> v < 2);
        System.out.println("removeIf -> " + ok + "; Iterator.remove -> " + it + "; map.values().removeIf(v < 2) -> " + new TreeMap<>(counts));
        Map<String, Integer> priced = new HashMap<>(Map.of("Agra", 300, "Pune", 900));
        for (String k : priced.keySet()) priced.put(k, priced.get(k) + 50);   // existing keys only: no structural change
        System.out.println("put on existing keys while iterating a HashMap: no exception, " + new TreeMap<>(priced));

        // Arrays.asList and List.of.
        List<Integer> fixed = Arrays.asList(3, 1, 2);
        fixed.set(0, 9);
        Collections.sort(fixed);
        try { fixed.add(4); } catch (UnsupportedOperationException e) { System.out.println("Arrays.asList: set and sort work " + fixed + ", add throws UnsupportedOperationException"); }
        Integer[] backing = {1, 2, 3};
        List<Integer> view = Arrays.asList(backing);
        backing[0] = 100;
        int[] prims = {1, 2, 3};
        System.out.println("Arrays.asList(Integer[]) is a view: " + view + "; Arrays.asList(int[]) has size " + Arrays.asList(prims).size() + " (a List<int[]>)");
        try { List.of(1, 2).add(3); } catch (UnsupportedOperationException e) { System.out.print("List.of(...).add: UnsupportedOperationException; "); }
        try { List.of(1, null); } catch (NullPointerException e) { System.out.print("List.of(1, null): NullPointerException; "); }
        try { List.of(1, 2).contains(null); } catch (NullPointerException e) { System.out.println("List.of(1, 2).contains(null): NullPointerException"); }
        try { java.util.stream.Stream.of(1, 2).toList().add(3); } catch (UnsupportedOperationException e) { System.out.println("Stream.toList().add: UnsupportedOperationException"); }
        List<Integer> src = new ArrayList<>(List.of(1, 2));
        List<Integer> unmod = Collections.unmodifiableList(src), copy = List.copyOf(src);
        src.add(3);
        System.out.println("after src.add(3): Collections.unmodifiableList(src) shows " + unmod + ", List.copyOf(src) shows " + copy);

        // Aliasing.
        @SuppressWarnings("unchecked") List<Integer>[] adj = new ArrayList[3];
        Arrays.fill(adj, new ArrayList<>());
        adj[0].add(7);
        List<List<Integer>> rows = new ArrayList<>(Collections.nCopies(3, new ArrayList<>()));
        rows.get(0).add(7);
        System.out.println("Arrays.fill(adj, new ArrayList<>()) then adj[0].add(7): " + Arrays.toString(adj) + "; nCopies the same: " + rows);
        int[][] grid = {{1, 2}, {3, 4}};
        int[][] shallow = grid.clone();
        shallow[0][0] = 99;
        int[][] deep = new int[2][];
        for (int i = 0; i < 2; i++) deep[i] = grid[i].clone();
        deep[1][1] = -1;
        int[][] viaCopyOf = Arrays.copyOf(grid, grid.length);
        viaCopyOf[1][0] = -7;
        System.out.println("Arrays.copyOf(grid, n) is shallow too: grid[1][0] became " + grid[1][0]);
        int[] orig = {1, 2, 3}, alias = orig;
        alias[0] = 50;
        System.out.println("grid.clone() shares rows: grid[0][0] = " + grid[0][0] + "; row-by-row clone keeps grid[1][1] = " + grid[1][1] + "; int[] b = a then b[0] = 50 gives a = " + Arrays.toString(orig)
            + "; Arrays.toString(grid) starts with \"[[I@\": " + Arrays.toString(grid).startsWith("[[I@") + ", deepToString " + Arrays.deepToString(grid));

        // Backtracking: adding the path without a copy stores the same list every time.
        List<List<Integer>> shared = new ArrayList<>(), copied = new ArrayList<>();
        subsets(new int[]{1, 2}, 0, new ArrayList<>(), shared, false);
        subsets(new int[]{1, 2}, 0, new ArrayList<>(), copied, true);
        System.out.println("subsets of [1, 2]: res.add(path) gives " + shared + "; res.add(new ArrayList<>(path)) gives " + copied);

        // Sorted sets and maps use the comparator, not equals.
        TreeSet<String> byLength = new TreeSet<>(Comparator.comparingInt(String::length));
        byLength.addAll(List.of("Pune", "Agra", "Surat", "Delhi", "Goa"));
        TreeMap<String, Integer> fares = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        fares.put("PUNE", 100); fares.put("pune", 200);
        TreeSet<int[]> byFirst = new TreeSet<>(Comparator.comparingInt((int[] p) -> p[0]));
        byFirst.add(new int[]{5, 1}); byFirst.add(new int[]{5, 2});
        System.out.println("TreeSet by length of Pune, Agra, Surat, Delhi, Goa: " + byLength + "; case-insensitive TreeMap after put PUNE then pune: " + fares + "; TreeSet<int[]> by p[0] keeps " + byFirst.size() + " of 2");
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt((int[] p) -> p[0]));
        pq.add(new int[]{5, 1}); pq.add(new int[]{5, 2});
        System.out.println("a PriorityQueue with the same comparator keeps both: size " + pq.size());

        // Arrays.binarySearch.
        int[] sorted = {10, 20, 20, 20, 30};
        System.out.println("binarySearch for 20 in [10, 20, 20, 20, 30]: " + Arrays.binarySearch(sorted, 20) + "; for 25: " + Arrays.binarySearch(sorted, 25) + " (= -(insertion point 4) - 1); for 5: " + Arrays.binarySearch(sorted, 5)
            + "; on unsorted [3, 1, 2] for 3: " + Arrays.binarySearch(new int[]{3, 1, 2}, 3) + " (3 is at index 0)");

        int[][] trips = {{900, 1030}, {615, 700}, {720, 815}};
        Arrays.sort(trips, Comparator.comparingInt((int[] t) -> t[0]));
        System.out.println("int[][] sorted by start with comparingInt(t -> t[0]): " + Arrays.deepToString(trips)
            + "; \"a.b\".split(Pattern.quote(\".\")) = " + Arrays.toString("a.b".split(java.util.regex.Pattern.quote("."))) + ", Pattern.quote(\".\") = " + java.util.regex.Pattern.quote("."));

        // Sorting int[] in descending order.
        int[] desc = {3, -1, Integer.MIN_VALUE, 7};
        int[] neg = desc.clone();
        for (int i = 0; i < neg.length; i++) neg[i] = -neg[i];
        Arrays.sort(neg);
        for (int i = 0; i < neg.length; i++) neg[i] = -neg[i];
        int[] rev = desc.clone();
        Arrays.sort(rev);
        for (int i = 0, j = rev.length - 1; i < j; i++, j--) { int t = rev[i]; rev[i] = rev[j]; rev[j] = t; }
        Integer[] boxed = Arrays.stream(desc).boxed().toArray(Integer[]::new);
        Arrays.sort(boxed, Collections.reverseOrder());
        System.out.println("descending [3, -1, MIN_VALUE, 7]: negate-sort-negate " + Arrays.toString(neg) + "; sort then reverse " + Arrays.toString(rev) + "; Integer[] with reverseOrder " + Arrays.toString(boxed));

        // Sequenced collections (Java 21).
        List<String> stops = new ArrayList<>(List.of("Delhi", "Agra", "Gwalior", "Bhopal"));
        LinkedHashMap<String, Integer> arrivals = new LinkedHashMap<>();
        arrivals.put("Delhi", 0); arrivals.put("Agra", 125); arrivals.put("Bhopal", 470);
        Deque<Integer> dq = new ArrayDeque<>(List.of(1, 2, 3));
        System.out.println("getFirst " + stops.getFirst() + ", getLast " + stops.getLast() + ", reversed " + stops.reversed() + "; LinkedHashMap firstEntry " + arrivals.firstEntry() + ", lastEntry " + arrivals.lastEntry()
            + "; deque reversed " + dq.reversed() + "; removeLast " + stops.removeLast() + " -> " + stops);
        arrivals.putFirst("Mathura", -60);
        System.out.println("LinkedHashMap putFirst(\"Mathura\", -60) -> " + arrivals + "; reversed() " + arrivals.reversed() + "; pollFirstEntry() " + arrivals.pollFirstEntry() + " -> " + arrivals);
        List<String> rv = stops.reversed();
        stops.add("Itarsi");
        System.out.println("reversed() is a view: after stops.add(\"Itarsi\") it shows " + rv);

        // Arrays check every store against their element type at run time.
        Object[] objs = new String[1];
        try { objs[0] = 1; } catch (ArrayStoreException e) { System.out.println("Object[] objs = new String[1]; objs[0] = 1: ArrayStoreException"); }

        // A static field keeps its value between calls in the same JVM.
        int first = countCalls(new int[]{4, 5, 6});
        int second = countCalls(new int[]{4, 5, 6});
        System.out.println("static counter: first call returns " + first + ", the same call again returns " + second);
    }
}
