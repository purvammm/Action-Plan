import java.util.*;

// Lesson 12.2 · The Nagpur control room: which train arrives next, while delays keep changing.
// PriorityQueue has no decrease-key, so a changed arrival time is a new entry (lazy deletion).
public class ControlRoom {
    record Eta(int minute, String train) {}            // equals and hashCode come with the record

    public static void main(String[] args) {
        // Earlier minute first; the train number breaks ties, so the order is total.
        Comparator<Eta> earliest = Comparator.comparingInt(Eta::minute).thenComparing(Eta::train);
        PriorityQueue<Eta> heap = new PriorityQueue<>(earliest);
        Map<String, Integer> live = new HashMap<>();   // the current arrival minute of every train

        String[] log = {
            "eta 12951 610", "eta 12139 595", "eta 22691 600", "eta 11057 640",
            "delay 12139 30", "next", "delay 12951 5", "cancel 11057", "next", "next", "next"
        };
        for (String line : log) {
            String[] p = line.split(" ");
            switch (p[0]) {
                case "eta" -> {
                    heap.offer(new Eta(Integer.parseInt(p[2]), p[1]));
                    live.put(p[1], Integer.parseInt(p[2]));
                }
                case "delay" -> {                      // never change an entry: offer a new one
                    int minute = live.get(p[1]) + Integer.parseInt(p[2]);
                    heap.offer(new Eta(minute, p[1]));
                    live.put(p[1], minute);
                }
                case "cancel" -> live.remove(p[1]);    // O(1): the old entry stays, now stale
                case "next" -> {
                    // Invariant: an entry is live exactly when live.get(train) equals its minute.
                    int skipped = 0;
                    while (!heap.isEmpty() && !Objects.equals(live.get(heap.peek().train()), heap.peek().minute())) {
                        heap.poll();
                        skipped++;
                    }
                    Eta e = heap.poll();
                    if (e != null) live.remove(e.train());
                    System.out.println("next: " + (e == null ? "none" : e.train() + " at minute " + e.minute())
                            + " · skipped " + skipped + " stale · " + heap.size() + (heap.size() == 1 ? " entry, " : " entries, ") + live.size() + " live");
                }
                default -> throw new IllegalArgumentException(line);
            }
        }
    }
}
