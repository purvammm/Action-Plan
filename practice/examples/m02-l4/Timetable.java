import java.util.*;

// Lesson 2.4 · the collections the course uses, on one station's timetable.
public class Timetable {
    record Departure(int train, int minute) {}         // minute of the day: 0..1439

    public static void main(String[] args) {
        // TreeMap: keys kept sorted, so "the next departure at or after 09:40" is one call.
        TreeMap<Integer, String> byMinute = new TreeMap<>();
        byMinute.put(360, "06:00 to Pune");
        byMinute.put(545, "09:05 to Surat");
        byMinute.put(610, "10:10 to Agra");
        byMinute.put(900, "15:00 to Kota");
        int now = 9 * 60 + 40;
        System.out.println("ceilingKey(580) = " + byMinute.ceilingKey(now) + ", floorKey(580) = " + byMinute.floorKey(now)
                + ", ceilingKey(901) = " + byMinute.ceilingKey(901));
        System.out.println("headMap(610) = " + byMinute.headMap(610));
        System.out.println("tailMap(600) = " + byMinute.tailMap(600));
        System.out.println("pollFirstEntry() = " + byMinute.pollFirstEntry() + ", left " + byMinute.keySet());

        // TreeSet: a sorted set of platform numbers that are free.
        TreeSet<Integer> free = new TreeSet<>(List.of(5, 1, 9));
        System.out.println("free platforms " + free + ": floor(6) = " + free.floor(6) + ", ceiling(6) = " + free.ceiling(6)
                + ", pollFirst() = " + free.pollFirst() + ", then " + free);

        // PriorityQueue with a comparator: earliest departure first, ties by train number.
        PriorityQueue<Departure> next = new PriorityQueue<>(
                Comparator.comparingInt(Departure::minute).thenComparingInt(Departure::train));
        next.add(new Departure(12951, 960));
        next.add(new Departure(12431, 375));
        next.add(new Departure(12009, 375));
        StringBuilder order = new StringBuilder();
        while (!next.isEmpty()) order.append(next.poll().train()).append(' ');
        System.out.println("poll order: " + order.toString().trim());

        // HashMap: merge counts, computeIfAbsent groups, getOrDefault reads with a default.
        Map<String, Integer> bookings = new HashMap<>();
        for (String to : List.of("Pune", "Agra", "Pune", "Kota", "Pune")) bookings.merge(to, 1, Integer::sum);
        Map<String, List<Integer>> trainsTo = new HashMap<>();
        trainsTo.computeIfAbsent("Pune", k -> new ArrayList<>()).add(12127);
        trainsTo.computeIfAbsent("Pune", k -> new ArrayList<>()).add(11007);
        System.out.println("Pune bookings " + bookings.get("Pune") + ", Surat " + bookings.getOrDefault("Surat", 0)
                + ", trains to Pune " + trainsTo.get("Pune"));

        // put and Set.add report what was there before.
        Set<String> pnrs = new HashSet<>();
        System.out.println("put returns " + bookings.put("Kota", 5) + "; add returns " + pnrs.add("4521") + ", then " + pnrs.add("4521"));

        // LinkedHashMap keeps insertion order; re-putting a key keeps its place.
        Map<String, Integer> platformOf = new LinkedHashMap<>();
        platformOf.put("Surat", 3);
        platformOf.put("Agra", 1);
        platformOf.put("Pune", 2);
        platformOf.put("Surat", 4);
        System.out.println("LinkedHashMap " + platformOf);
    }
}
