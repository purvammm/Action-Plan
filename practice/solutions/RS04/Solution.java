import java.util.*;
import java.util.stream.*;

class Solution {
    private record Journey(String from, String to) {}   // equals and hashCode come from both codes

    public long countReturnPairs(String[][] journeys) {
        Map<Journey, Integer> seen = new HashMap<>();   // journey -> how many earlier bookings made it
        long pairs = 0;                                  // up to n(n - 1)/2, about 5 * 10^9: needs a long
        // Invariant: before booking j, seen counts every journey of bookings 0..j-1,
        // and pairs counts the return pairs (i, k) with i < k < j.
        for (String[] booking : journeys) {
            pairs += seen.getOrDefault(new Journey(booking[1], booking[0]), 0);   // earlier trips this one returns
            seen.merge(new Journey(booking[0], booking[1]), 1, Integer::sum);       // look up first, then insert
            Trace.row("booking", booking, "reverse looked up", booking[1] + "→" + booking[0], "pairs", pairs, "seen", seen.entrySet().stream().collect(Collectors.toMap(e -> e.getKey().from() + "→" + e.getKey().to(), Map.Entry::getValue, (x, y) -> x, TreeMap::new))); // @trace
        }
        return pairs;
    }
}
