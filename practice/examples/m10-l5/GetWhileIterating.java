import java.util.ConcurrentModificationException;
import java.util.LinkedHashMap;
import java.util.Map;

// Lesson 10.5 · In an access-ordered LinkedHashMap, get moves the entry, so it changes the
// structure: calling it while iterating over the keys breaks the iterator.
// Run: java --source 21 GetWhileIterating.java
public class GetWhileIterating {
    public static void main(String[] args) {
        for (boolean accessOrder : new boolean[]{false, true}) {
            Map<Integer, Integer> m = new LinkedHashMap<>(16, 0.75f, accessOrder);
            m.put(1, 10);
            m.put(2, 20);
            m.put(3, 30);
            int sum = 0;
            try {
                for (int key : m.keySet()) sum += m.get(key);
                System.out.println("accessOrder = " + accessOrder + ": sum " + sum);
            } catch (ConcurrentModificationException e) {
                System.out.println("accessOrder = " + accessOrder + ": ConcurrentModificationException");
            }
        }
    }
}
