import java.util.*;

class TimeMap {
    // Invariant: history.get(key) maps every timestamp at which key was set to the value stored then.
    private final Map<String, TreeMap<Integer, String>> history = new HashMap<>();

    public TimeMap() {
    }

    public void set(String key, String value, int timestamp) {
        history.computeIfAbsent(key, k -> new TreeMap<>()).put(timestamp, value);
        Trace.row("call", "set(" + key + ", " + value + ", " + timestamp + ")", "returns", "", "versions of the key", new TreeMap<>(history.get(key))); // @trace
    }

    public String get(String key, int timestamp) {
        TreeMap<Integer, String> versions = history.get(key);           // null if the key was never set
        Map.Entry<Integer, String> latest = versions == null ? null : versions.floorEntry(timestamp);
        String value = latest == null ? "" : latest.getValue();         // floorEntry: largest timestamp <= the query
        Trace.row("call", "get(" + key + ", " + timestamp + ")", "returns", value, "versions of the key", versions == null ? Map.of() : new TreeMap<>(versions)); // @trace
        return value;
    }
}
