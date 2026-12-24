// FbCollectionTrap3.java · find-the-bug item fb-collection-trap-3 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbCollectionTrap3.java
import java.util.*;
import java.util.concurrent.Callable;

public class FbCollectionTrap3 {
    static class Buggy {
        // @code-start
        // A fare cache that evicts the least recently used route once it holds more than `capacity` routes.
        static Map<String, Integer> fareCache(int capacity) {
            return new LinkedHashMap<String, Integer>(16, 0.75f, false) { // @bug
                @Override
                protected boolean removeEldestEntry(Map.Entry<String, Integer> eldest) {
                    return size() > capacity;
                }
            };
        }
        // @code-end
    }

    static class Fixed {
        static Map<String, Integer> fareCache(int capacity) {
            return new LinkedHashMap<String, Integer>(16, 0.75f, true) { // @fix
                @Override
                protected boolean removeEldestEntry(Map.Entry<String, Integer> eldest) {
                    return size() > capacity;
                }
            };
        }
    }

    static Object useCache(Map<String, Integer> cache) {
        cache.put("NDLS-BCT", 1500);
        cache.put("NDLS-HWH", 1800);
        cache.get("NDLS-BCT");
        cache.put("NDLS-MAS", 2100);
        return cache.keySet();
    }

    static String attempt(Callable<?> task) {
        try {
            return String.valueOf(task.call());
        } catch (NullPointerException e) {
            return "NullPointerException";
        } catch (Throwable e) {
            return e.getClass().getSimpleName() + (e.getMessage() == null ? "" : ": " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        System.out.println("input: capacity 2; put NDLS-BCT, put NDLS-HWH, get NDLS-BCT, put NDLS-MAS; the routes kept");
        System.out.println("expected: " + attempt(() -> useCache(Fixed.fareCache(2))));
        System.out.println("observed: " + attempt(() -> useCache(Buggy.fareCache(2))));
    }
}
