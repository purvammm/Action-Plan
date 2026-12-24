import java.lang.reflect.*;
import java.util.*;

// Lesson 15.3 · Reads the colours inside a real java.util.TreeMap with reflection, to compare them
// with RedBlackCheck.java. TreeMap's fields are private to java.base, so this needs a flag:
// Run: java --add-opens java.base/java.util=ALL-UNNAMED --source 21 TreeMapColours.java
public class TreeMapColours {
    static Field root, left, right, key, color;

    static String shape(Object e) throws ReflectiveOperationException {
        if (e == null) return "-";
        Object l = left.get(e), r = right.get(e);
        String me = key.get(e) + ((boolean) color.get(e) ? "B" : "R");        // TreeMap: BLACK = true
        if (l == null && r == null) return me;
        return me + "(" + shape(l) + ", " + shape(r) + ")";
    }

    static int height(Object e) throws ReflectiveOperationException {
        return e == null ? -1 : 1 + Math.max(height(left.get(e)), height(right.get(e)));
    }

    public static void main(String[] args) throws ReflectiveOperationException {
        root = TreeMap.class.getDeclaredField("root");
        Class<?> entry = Class.forName("java.util.TreeMap$Entry");
        left = entry.getDeclaredField("left");
        right = entry.getDeclaredField("right");
        key = entry.getDeclaredField("key");
        color = entry.getDeclaredField("color");
        for (Field f : new Field[]{root, left, right, key, color}) f.setAccessible(true);

        TreeMap<Integer, Integer> trains = new TreeMap<>();
        for (int t : new int[]{5100, 3200, 7400, 2100, 4300, 6200, 8500, 4000, 4600}) trains.put(t, t);
        System.out.println("nine trains: " + shape(root.get(trains)));
        TreeMap<Integer, Integer> sorted = new TreeMap<>();
        for (int k = 1; k <= 10_000; k++) sorted.put(k, k);
        System.out.println("1..10000 in increasing order: height " + height(root.get(sorted)));
    }
}
