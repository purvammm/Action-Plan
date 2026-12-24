import java.util.*;

public class FareHistory {
    public static void main(String[] args) {
        // Fare changes for one Rail Saathi route: day of the year -> fare in rupees from that day on.
        TreeMap<Integer, Integer> fareFrom = new TreeMap<>(Map.of(1, 450, 32, 480, 91, 520, 182, 505, 274, 560));
        System.out.println("changes: " + fareFrom);
        System.out.println("fare on day 100: floorEntry(100) = " + fareFrom.floorEntry(100));
        System.out.println("fare on day 91:  floorEntry(91)  = " + fareFrom.floorEntry(91));
        System.out.println("before day 1:    floorEntry(0)   = " + fareFrom.floorEntry(0));
        System.out.println("next change after day 100: ceilingKey(100) = " + fareFrom.ceilingKey(100) + ", higherKey(182) = " + fareFrom.higherKey(182) + ", lowerKey(182) = " + fareFrom.lowerKey(182));
        System.out.println("no change after day 300: ceilingKey(300) = " + fareFrom.ceilingKey(300));
        System.out.println("changes in days 30..200: subMap(30, true, 200, true) = " + fareFrom.subMap(30, true, 200, true));

        // Departures as a TreeSet of minutes after midnight: the nearest departure to a time.
        TreeSet<Integer> departs = new TreeSet<>(List.of(330, 345, 410, 465, 525, 600, 615, 790));
        int t = 500;
        Integer before = departs.floor(t), after = departs.ceiling(t);
        System.out.println("around " + t + ": floor " + before + ", ceiling " + after);
        System.out.println("after 800: ceiling(800) = " + departs.ceiling(800));
        try {
            int next = departs.ceiling(800);              // unboxing null
            System.out.println("next = " + next);
        } catch (NullPointerException e) {
            System.out.println("int next = departs.ceiling(800) throws " + e.getClass().getSimpleName());
        }
    }
}
