import java.util.LinkedHashMap;
import java.util.Map;

// Lesson 10.5 · Try it: a LinkedHashMap cache of capacity 2 whose removeEldestEntry test is off by one.
// Run: java --source 21 EldestOff.java
public class EldestOff {
    static Map<Integer, Integer> cache(int capacity, boolean buggy) {
        return new LinkedHashMap<>(16, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<Integer, Integer> eldest) {
                return buggy ? size() >= capacity : size() > capacity;
            }
        };
    }

    public static void main(String[] args) {
        for (boolean buggy : new boolean[]{true, false}) {
            Map<Integer, Integer> c = cache(2, buggy);
            c.put(1, 10);
            c.put(2, 20);
            System.out.println((buggy ? "size() >= capacity: " : "size() > capacity:  ") + c);
        }
    }
}
