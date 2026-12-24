import java.util.HashMap;
import java.util.Map;

public class LoadFactor {
    public static void main(String[] args) {
        // HashMap's iteration order is bucket order. Order is never part of its contract, but
        // here it shows when the table grows: 17 and 1 share bucket 1 while there are 16 buckets
        // (17 & 15 == 1), and they separate once there are 32 (17 & 31 == 17).
        Map<Integer, String> m = new HashMap<>();          // 16 buckets after the first put, threshold 12
        m.put(17, "x");
        m.put(1, "y");
        for (int k = 2; k <= 11; k++) m.put(k, "-");
        System.out.println("12 keys: " + m.keySet());
        m.put(12, "-");                                     // size 13 > 12: the table doubles to 32
        System.out.println("13 keys: " + m.keySet());

        // new HashMap<>(100) rounds 100 up to 128 buckets, so its threshold is 96: the 97th key
        // makes it grow. 129 and 1 share bucket 1 of 128 and separate in a table of 256.
        Map<Integer, String> sized = new HashMap<>(100);
        sized.put(129, "x");
        sized.put(1, "y");
        for (int k = 2; k <= 95; k++) sized.put(k, "-");
        System.out.println("new HashMap<>(100), 96 keys: starts with " + sized.keySet().iterator().next());
        sized.put(96, "-");
        System.out.println("new HashMap<>(100), 97 keys: starts with " + sized.keySet().iterator().next());

        // HashMap.newHashMap(100) (Java 19+) sizes the table for 100 keys: 100 / 0.75 rounds up to 256 buckets.
        Map<Integer, String> planned = HashMap.newHashMap(100);
        planned.put(129, "x");
        planned.put(1, "y");
        System.out.println("HashMap.newHashMap(100), 2 keys: starts with " + planned.keySet().iterator().next());
    }
}
