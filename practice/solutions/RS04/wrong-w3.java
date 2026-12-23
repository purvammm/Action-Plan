// Wrong version w3 of RS04: An int counter (generated from the reference by tools/run-java.mjs)
import java.util.*;
import java.util.stream.*;

class Solution {
    private record Journey(String from, String to) {}   // equals and hashCode come from both codes

    public long countReturnPairs(String[][] journeys) {
        Map<Journey, Integer> seen = new HashMap<>();   // journey -> how many earlier bookings made it
        int pairs = 0;                                  // up to n(n - 1)/2, about 5 * 10^9: needs a long
        // Invariant: before booking j, seen counts every journey of bookings 0..j-1,
        // and pairs counts the return pairs (i, k) with i < k < j.
        for (String[] booking : journeys) {
            pairs += seen.getOrDefault(new Journey(booking[1], booking[0]), 0);   // earlier trips this one returns
            seen.merge(new Journey(booking[0], booking[1]), 1, Integer::sum);       // look up first, then insert
        }
        return pairs;
    }
}
