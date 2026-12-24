import java.util.*;

// Lesson 15.3 · TreeMap's ordered API on one day of departures from Bhopal (minutes after midnight
// as keys), and the same station names in a HashMap and a TreeMap.
// Run: java --source 21 OrderedViews.java
public class OrderedViews {
    static String hm(int minute) { return String.format("%02d:%02d", minute / 60, minute % 60); }

    static String times(Collection<Integer> minutes) {
        List<String> out = new ArrayList<>();
        for (int m : minutes) out.add(hm(m));
        return out.toString();
    }

    public static void main(String[] args) {
        TreeMap<Integer, Integer> departures = new TreeMap<>();     // minute -> train number
        int[][] day = {{600, 1301}, {330, 4012}, {845, 3122}, {525, 6105}, {615, 5007},
                       {1130, 2950}, {410, 2210}, {910, 3177}, {700, 7203}, {1015, 4310}};
        for (int[] d : day) departures.put(d[0], d[1]);

        System.out.println("all, in order:       " + times(departures.keySet()));
        System.out.println("first and last:      " + hm(departures.firstKey()) + " train " + departures.firstEntry().getValue()
                + ", " + hm(departures.lastKey()) + " train " + departures.lastEntry().getValue());
        System.out.println("headMap(10:00):      " + times(departures.headMap(600).keySet()));
        NavigableMap<Integer, Integer> midday = departures.subMap(600, true, 900, false);
        System.out.println("subMap(10:00, 15:00): " + times(midday.keySet()));
        System.out.println("tailMap(15:00):      " + times(departures.tailMap(900, true).keySet()));
        departures.put(750, 6620);                                    // 12:30, added to the map, not to the view
        System.out.println("after put(12:30), the same subMap view: " + times(midday.keySet()));
        System.out.println("descendingMap():     " + times(departures.descendingMap().keySet()));
        Map.Entry<Integer, Integer> first = departures.pollFirstEntry();
        System.out.println("pollFirstEntry():    " + hm(first.getKey()) + " train " + first.getValue()
                + "; the first key is now " + hm(departures.firstKey()));

        String[] stations = {"pune", "surat", "nagpur", "indore", "bhopal", "agra", "jhansi", "itarsi"};
        Map<String, Integer> hash = new HashMap<>(), tree = new TreeMap<>();
        for (int i = 0; i < stations.length; i++) { hash.put(stations[i], i); tree.put(stations[i], i); }
        System.out.println("HashMap keys: " + hash.keySet());
        System.out.println("TreeMap keys: " + tree.keySet());
        hash.put(null, -1);
        System.out.println("HashMap.put(null, -1) works: get(null) = " + hash.get(null));
        try {
            tree.put(null, -1);
        } catch (NullPointerException e) {
            System.out.println("TreeMap.put(null, -1) throws NullPointerException: a null key cannot be compared");
        }
    }
}
