// Wrong version w2 of P0981: No check for a key that was never set (generated from the reference by tools/run-java.mjs)
import java.util.*;

class TimeMap {
    // Invariant: history.get(key) maps every timestamp at which key was set to the value stored then.
    private final Map<String, TreeMap<Integer, String>> history = new HashMap<>();

    public TimeMap() {
    }

    public void set(String key, String value, int timestamp) {
        history.computeIfAbsent(key, k -> new TreeMap<>()).put(timestamp, value);
    }

    public String get(String key, int timestamp) {
        TreeMap<Integer, String> versions = history.get(key);           // null if the key was never set
        Map.Entry<Integer, String> latest = versions.floorEntry(timestamp);
        String value = latest == null ? "" : latest.getValue();         // floorEntry: largest timestamp <= the query
        return value;
    }
}
