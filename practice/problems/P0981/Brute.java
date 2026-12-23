import java.util.*;

class Brute {
    // Keeps every set in one list and scans all of them for each get: O(number of sets) per get.
    private final List<String[]> entries = new ArrayList<>();   // {key, value, timestamp}

    public void set(String key, String value, int timestamp) {
        entries.add(new String[]{key, value, String.valueOf(timestamp)});
    }

    public String get(String key, int timestamp) {
        String best = "";
        int bestTime = Integer.MIN_VALUE;
        for (String[] e : entries) {
            int t = Integer.parseInt(e[2]);
            if (e[0].equals(key) && t <= timestamp && t > bestTime) {
                best = e[1];
                bestTime = t;
            }
        }
        return best;
    }
}
