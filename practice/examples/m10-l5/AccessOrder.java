import java.util.LinkedHashMap;
import java.util.Map;

// Lesson 10.5 · Try it: which calls count as a use in an access-ordered LinkedHashMap?
// Run: java --source 21 AccessOrder.java
public class AccessOrder {
    public static void main(String[] args) {
        for (boolean accessOrder : new boolean[]{true, false}) {
            Map<Integer, String> m = new LinkedHashMap<>(16, 0.75f, accessOrder);
            m.put(1, "Pune");
            m.put(2, "Surat");
            m.put(3, "Agra");
            m.get(1);                    // a read
            m.put(2, "Surat Jn");        // an update of a key that is already there
            m.containsKey(3);            // only a membership test
            System.out.println("accessOrder = " + accessOrder + ": " + m.keySet());
        }
    }
}
