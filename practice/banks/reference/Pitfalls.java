// Pitfalls.java · the Java toolbox's pitfalls (src/content/reference.js, #/toolbox), each as a
// small demonstration whose printed output the toolbox quotes. Every claim on that page about what
// these lines do comes from a run of this file with JDK 21.
// Run all of them:   java --source 21 Pitfalls.java
// Run one of them:   java --source 21 Pitfalls.java 7
import java.io.*;
import java.util.*;

public class Pitfalls {
    public static void main(String[] args) {
        List<Runnable> all = List.of(
            Pitfalls::boxedEquality, Pitfalls::removeIndexOrValue, Pitfalls::comparatorSubtraction,
            Pitfalls::mutatedKey, Pitfalls::arrayKeys, Pitfalls::fixedSizeLists,
            Pitfalls::treeSetTies, Pitfalls::heapOrder, Pitfalls::hashMapOrder,
            Pitfalls::removeWhileIterating, Pitfalls::dequeEnds, Pitfalls::intOverflow,
            Pitfalls::infinityPlusWeight, Pitfalls::midpoint, Pitfalls::negativeModulo,
            Pitfalls::charArithmetic, Pitfalls::stringIdentity, Pitfalls::splitRegex,
            Pitfalls::sharedRows, Pitfalls::pathNotCopied, Pitfalls::unflushedWriter,
            Pitfalls::deepRecursion, Pitfalls::descendingInts);
        int only = args.length > 0 ? Integer.parseInt(args[0]) : 0;
        for (int i = 1; i <= all.size(); i++) {
            if (only != 0 && only != i) continue;
            System.out.println("== " + i);
            all.get(i - 1).run();
        }
    }

    // 1. == on boxed values compares references; only -128..127 are cached.
    static void boxedEquality() {
        Map<String, Integer> monday = new HashMap<>(), tuesday = new HashMap<>();
        monday.put("12951", 127);  tuesday.put("12951", 127);   // bookings per train
        monday.put("12627", 1000); tuesday.put("12627", 1000);
        System.out.println(monday.get("12951") == tuesday.get("12951"));
        System.out.println(monday.get("12627") == tuesday.get("12627"));
        System.out.println(monday.get("12627").equals(tuesday.get("12627")));
    }

    // 2. List<Integer>.remove(int) removes by index; remove(Object) removes by value.
    static void removeIndexOrValue() {
        List<Integer> platforms = new ArrayList<>(List.of(4, 7, 1));
        platforms.remove(1);
        System.out.println(platforms);
        List<Integer> again = new ArrayList<>(List.of(4, 7, 1));
        again.remove(Integer.valueOf(1));
        System.out.println(again);
    }

    // 3. A comparator that subtracts overflows for values far apart.
    static void comparatorSubtraction() {
        Integer[] fares = {2_000_000_000, -2_000_000_000, 5};
        Arrays.sort(fares, (x, y) -> x - y);
        System.out.println(Arrays.toString(fares));
        Arrays.sort(fares, Integer::compare);
        System.out.println(Arrays.toString(fares));
    }

    // 4. A key changed after it went into a HashSet or HashMap cannot be found again.
    static void mutatedKey() {
        Set<List<String>> seen = new HashSet<>();
        List<String> route = new ArrayList<>(List.of("Pune", "Nashik"));
        seen.add(route);
        route.add("Surat");                     // the key changes after it was stored
        System.out.println(seen.contains(route));
        System.out.println(seen.contains(List.of("Pune", "Nashik")));
        System.out.println(seen.size());
    }

    // 5. Arrays inherit equals and hashCode from Object: two equal arrays are different keys.
    record Cell(int r, int c) {}
    static void arrayKeys() {
        Set<int[]> visited = new HashSet<>();
        visited.add(new int[]{2, 3});
        System.out.println(visited.contains(new int[]{2, 3}));
        Set<Cell> cells = new HashSet<>();
        cells.add(new Cell(2, 3));
        System.out.println(cells.contains(new Cell(2, 3)));
        Set<Long> packed = new HashSet<>();
        int cols = 1000;
        packed.add(2L * cols + 3);
        System.out.println(packed.contains(2L * cols + 3));
    }

    // 6. Arrays.asList of an int[] is a list of one array; Arrays.asList and List.of cannot grow.
    static void fixedSizeLists() {
        int[] seats = {4, 1, 3};
        System.out.println(Arrays.asList(seats).size());
        List<Integer> fixed = Arrays.asList(4, 1, 3);
        try { fixed.add(9); } catch (UnsupportedOperationException e) { System.out.println("Arrays.asList add: " + e.getClass().getSimpleName()); }
        List<Integer> frozen = List.of(4, 1, 3);
        try { frozen.set(0, 9); } catch (UnsupportedOperationException e) { System.out.println("List.of set: " + e.getClass().getSimpleName()); }
        try { frozen.contains(null); } catch (NullPointerException e) { System.out.println("List.of contains(null): " + e.getClass().getSimpleName()); }
        List<Integer> growable = new ArrayList<>(List.of(4, 1, 3));
        growable.add(9);
        System.out.println(growable);
    }

    // 7. TreeSet and TreeMap treat compare(a, b) == 0 as "the same element".
    record Train(String no, int departs) {}
    static void treeSetTies() {
        TreeSet<Train> byTime = new TreeSet<>(Comparator.comparingInt(Train::departs));
        byTime.add(new Train("12951", 1035));
        byTime.add(new Train("12627", 1035));   // same minute, different train
        System.out.println(byTime.size());
        TreeSet<Train> byTimeThenNo = new TreeSet<>(Comparator.comparingInt(Train::departs).thenComparing(Train::no));
        byTimeThenNo.add(new Train("12951", 1035));
        byTimeThenNo.add(new Train("12627", 1035));
        System.out.println(byTimeThenNo.size());
    }

    // 8. A PriorityQueue prints and iterates in heap order; only poll() gives sorted order.
    static void heapOrder() {
        PriorityQueue<Integer> delays = new PriorityQueue<>(List.of(5, 1, 4, 2, 3));
        System.out.println(delays);
        StringBuilder polled = new StringBuilder();
        while (!delays.isEmpty()) polled.append(delays.poll()).append(' ');
        System.out.println(polled.toString().trim());
        PriorityQueue<Integer> largestFirst = new PriorityQueue<>(Comparator.reverseOrder());
        largestFirst.addAll(List.of(5, 1, 4));
        System.out.println(largestFirst.poll() + " " + largestFirst.peek());
    }

    // 9. HashMap iteration order is not insertion order.
    static void hashMapOrder() {
        List<String> stops = List.of("Mumbai", "Pune", "Solapur", "Kalaburagi", "Hyderabad");
        Map<String, Integer> hash = new HashMap<>(), linked = new LinkedHashMap<>(), tree = new TreeMap<>();
        for (int i = 0; i < stops.size(); i++) { hash.put(stops.get(i), i); linked.put(stops.get(i), i); tree.put(stops.get(i), i); }
        System.out.println(hash.keySet());
        System.out.println(linked.keySet());
        System.out.println(tree.keySet());
    }

    // 10. Removing from a list inside a for-each loop over it.
    static void removeWhileIterating() {
        List<Integer> waitlist = new ArrayList<>(List.of(3, 8, 5, 8));
        try {
            for (int x : waitlist) if (x == 8) waitlist.remove(Integer.valueOf(x));
        } catch (ConcurrentModificationException e) {
            System.out.println(e.getClass().getSimpleName());
        }
        List<Integer> again = new ArrayList<>(List.of(3, 8, 5, 8));
        again.removeIf(x -> x == 8);
        System.out.println(again);
    }

    // 11. ArrayDeque: push and pop use the front, offer and add use the back; no nulls.
    static void dequeEnds() {
        Deque<Integer> d = new ArrayDeque<>();
        d.push(1);
        d.push(2);
        d.offer(3);
        System.out.println(d);
        System.out.println(d.pop() + " " + d.pollLast());
        try { d.push(null); } catch (NullPointerException e) { System.out.println("push(null): " + e.getClass().getSimpleName()); }
        Deque<Integer> empty = new ArrayDeque<>();
        System.out.println("poll on empty: " + empty.poll() + ", peek on empty: " + empty.peek());
        try { empty.remove(); } catch (NoSuchElementException e) { System.out.println("remove on empty: " + e.getClass().getSimpleName()); }
    }

    // 12. int arithmetic wraps silently; widening after the multiplication is too late.
    static void intOverflow() {
        int fare = 1_000_000_000, seats = 3;
        int total = fare + fare + fare;
        long late = fare * seats;               // the int product overflows first
        long early = (long) fare * seats;
        System.out.println(total + " " + late + " " + early);
        System.out.println(Math.abs(Integer.MIN_VALUE) + " " + (Integer.MAX_VALUE + 1));
    }

    // 13. "Infinity" plus an edge weight wraps to a negative number.
    static void infinityPlusWeight() {
        int[] dist = {0, Integer.MAX_VALUE, Integer.MAX_VALUE};   // station 1 not reached yet
        int w = 5;
        System.out.println(dist[1] + w < dist[2]);
        final int INF = 1_000_000_000;                            // half of int range: INF + w fits
        int[] safe = {0, INF, INF};
        System.out.println(safe[1] + w < safe[2]);
    }

    // 14. (lo + hi) / 2 overflows for large indexes or answers.
    static void midpoint() {
        int lo = 1_500_000_000, hi = 2_000_000_000;
        System.out.println((lo + hi) / 2);
        System.out.println(lo + (hi - lo) / 2);
        System.out.println((lo + hi) >>> 1);
    }

    // 15. % keeps the sign of the dividend; / rounds towards zero.
    static void negativeModulo() {
        System.out.println(-7 % 3 + " " + Math.floorMod(-7, 3));
        System.out.println(-7 / 2 + " " + Math.floorDiv(-7, 2));
        int platforms = 5, at = 1, back = 3;                     // step back 3 platforms on a ring
        System.out.println((at - back) % platforms + " " + Math.floorMod(at - back, platforms));
    }

    // 16. char is a number: + with an int gives an int; + with a String concatenates.
    static void charArithmetic() {
        char c = 'a';
        System.out.println(c + 1);
        System.out.println((char) (c + 1));
        System.out.println("" + c + 1);
        System.out.println(c + 1 + "");
        System.out.println('7' - '0');
        c += 1;                                  // compound assignment casts back to char
        System.out.println(c);
    }

    // 17. == on strings compares references; strings built at run time are new objects.
    static void stringIdentity() {
        int n = 42;
        String built = "PNR" + n;
        String literal = "PNR42";
        System.out.println(built == literal);
        System.out.println(built.equals(literal));
    }

    // 18. split takes a regular expression, and drops trailing empty strings.
    static void splitRegex() {
        System.out.println("12.30".split(".").length);
        System.out.println(Arrays.toString("12.30".split("\\.")));
        System.out.println("A1,B2,,".split(",").length + " " + "A1,B2,,".split(",", -1).length);
    }

    // 19. Collections.nCopies and Arrays.fill with one object share that object.
    static void sharedRows() {
        List<List<Integer>> adj = new ArrayList<>(Collections.nCopies(3, new ArrayList<>()));
        adj.get(0).add(1);
        System.out.println(adj);
        List<List<Integer>> fresh = new ArrayList<>();
        for (int i = 0; i < 3; i++) fresh.add(new ArrayList<>());
        fresh.get(0).add(1);
        System.out.println(fresh);
    }

    // 20. Backtracking that stores the path itself instead of a copy.
    static void pathNotCopied() {
        List<List<Integer>> wrong = new ArrayList<>(), right = new ArrayList<>();
        subsets(new int[]{1, 2}, 0, new ArrayList<>(), wrong, false);
        subsets(new int[]{1, 2}, 0, new ArrayList<>(), right, true);
        System.out.println(wrong);
        System.out.println(right);
    }
    static void subsets(int[] a, int i, List<Integer> path, List<List<Integer>> out, boolean copy) {
        if (i == a.length) { out.add(copy ? new ArrayList<>(path) : path); return; }
        subsets(a, i + 1, path, out, copy);                       // skip a[i]
        path.add(a[i]);
        subsets(a, i + 1, path, out, copy);                       // take a[i]
        path.remove(path.size() - 1);
    }

    // 21. A PrintWriter that is never flushed prints nothing.
    static void unflushedWriter() {
        PrintWriter out = new PrintWriter(System.out);
        out.print("this line is lost");          // no flush() or close()
        System.out.println("after the unflushed PrintWriter");
        PrintWriter flushed = new PrintWriter(System.out);
        flushed.println("this line arrives");
        flushed.flush();
    }

    // 22. A million nested calls overflow the default stack; a thread with a large stack copes.
    static int depth(int n) { return n == 0 ? 0 : 1 + depth(n - 1); }
    static int reached = 0;
    static void probe() { reached++; probe(); }
    static void deepRecursion() {
        try { probe(); } catch (StackOverflowError e) {
            System.out.println("[varies] the main thread overflowed after " + reached + " nested calls");
        }
        try {
            System.out.println(depth(1_000_000));
        } catch (StackOverflowError e) {
            System.out.println("main thread: StackOverflowError");
        }
        int[] result = new int[1];
        Thread big = new Thread(null, () -> result[0] = depth(1_000_000), "solver", 1L << 29);   // 512 MB stack
        big.start();
        try { big.join(); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
        System.out.println("512 MB thread: " + result[0]);
    }

    // 23. A Comparator cannot sort an int[] (compile-errors/SortIntDescending.java shows the error).
    static void descendingInts() {
        int[] fares = {300, 120, 450};
        Arrays.sort(fares);                                       // ascending, primitives
        for (int i = 0, j = fares.length - 1; i < j; i++, j--) { int t = fares[i]; fares[i] = fares[j]; fares[j] = t; }
        System.out.println(Arrays.toString(fares));
        Integer[] boxed = {300, 120, 450};
        Arrays.sort(boxed, Collections.reverseOrder());           // objects take a Comparator
        System.out.println(Arrays.toString(boxed));
    }
}
