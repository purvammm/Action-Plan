// BoxingTraps.java · boxing on JDK 21: == on Integer inside and outside the cache, the classic
// map.get(a) == map.get(b) bug, Long's cache, unboxing null, getOrDefault and merge, and an
// Integer[] memo whose null means "not computed".
// Questions: java-integer-cache, java-unboxing-null.
// Run: java --source 21 BoxingTraps.java
//      java -XX:AutoBoxCacheMax=1000 --source 21 BoxingTraps.java   (the first line changes)
import java.util.*;

public class BoxingTraps {
    public static void main(String[] args) {
        Integer a = 1000, b = 1000, c = 100, d = 100;
        System.out.println("Integer a = 1000, b = 1000: a == b " + (a == b) + ", a.equals(b) " + a.equals(b) + "; 100 == 100 " + (c == d)
            + "; Integer.valueOf(127) == Integer.valueOf(127) " + (Integer.valueOf(127) == Integer.valueOf(127)) + ", 128: " + (Integer.valueOf(128) == Integer.valueOf(128)));
        int prim = 1000;
        System.out.println("int 1000 == Integer 1000: " + (prim == a) + " (the Integer is unboxed); a.intValue() == b.intValue(): " + (a.intValue() == b.intValue())
            + "; Objects.equals(a, b): " + Objects.equals(a, b) + "; a.compareTo(b) == 0: " + (a.compareTo(b) == 0));
        Long la = 127L, lb = 127L, lc = 128L, ld = 128L;
        System.out.println("Long 127L == 127L: " + (la == lb) + ", 128L == 128L: " + (lc == ld) + "; Long.valueOf(5).equals(5): " + Long.valueOf(5).equals(5) + " (5 boxes to an Integer)");

        // Two counters that agree: == works until the counts pass 127.
        for (int count : new int[]{127, 128}) {
            Map<Character, Integer> left = new HashMap<>(), right = new HashMap<>();
            for (int i = 0; i < count; i++) { left.merge('a', 1, Integer::sum); right.merge('a', 1, Integer::sum); }
            System.out.println(count + " of each letter: left.get('a') == right.get('a') is " + (left.get('a') == right.get('a')) + ", equals is " + left.get('a').equals(right.get('a')));
        }

        // Unboxing null.
        Map<String, Integer> seats = new HashMap<>(Map.of("T4300", 72));
        try { int free = seats.get("T5100"); System.out.println(free); } catch (NullPointerException e) { System.out.println("int free = seats.get(\"T5100\") for a missing key: NullPointerException"); }
        try { seats.put("T5100", seats.get("T5100") + 1); } catch (NullPointerException e) { System.out.println("seats.put(k, seats.get(k) + 1) for a new key: NullPointerException"); }
        seats.merge("T5100", 1, Integer::sum);
        System.out.println("after merge(\"T5100\", 1, Integer::sum): " + seats.get("T5100") + "; getOrDefault(\"T7400\", 0) = " + seats.getOrDefault("T7400", 0));
        Integer boxedSum = 0;
        for (int i = 0; i < 1000; i++) boxedSum += i;                // each += unboxes, adds and boxes again
        System.out.println("Integer total += i for 0..999: " + boxedSum + " (it works, with a new Integer for most steps)");

        Integer[] memo = new Integer[5];
        System.out.println("new Integer[5] starts as " + Arrays.toString(memo) + "; new int[5] starts as " + Arrays.toString(new int[5]));
        try { int v = memo[2]; System.out.println(v); } catch (NullPointerException e) { System.out.println("int v = memo[2] before it is filled: NullPointerException"); }
        try { Integer.valueOf(1).compareTo(null); } catch (NullPointerException e) { System.out.println("comparing with a null Integer: NullPointerException"); }
        boolean flag = false;
        Integer viaTernary = null;
        try { Integer r = flag ? 1 : viaTernary; System.out.println(r); } catch (NullPointerException e) { System.out.println("Integer r = flag ? 1 : nullInteger: NullPointerException (the int branch makes the result an int)"); }
    }
}
