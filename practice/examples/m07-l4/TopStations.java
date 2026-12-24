import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;

// Top-k by frequency (lesson 7.4): the 3 stations with the most bookings today, two ways.
public class TopStations {
    public static void main(String[] args) {
        String[] bookings = {"NDLS", "CSMT", "NDLS", "HWH", "SBC", "NDLS", "MAS", "CSMT", "SBC",
                             "NDLS", "HWH", "CSMT", "ADI", "NDLS", "SBC", "CSMT", "PUNE", "SBC"};
        int k = 3;

        Map<String, Integer> count = new HashMap<>();
        for (String s : bookings) count.merge(s, 1, Integer::sum);       // O(1) expected each

        // 1. Buckets: a count is between 1 and n, so bucket f lists the stations seen f times.
        List<List<String>> bucket = new ArrayList<>();
        for (int f = 0; f <= bookings.length; f++) bucket.add(new ArrayList<>());
        for (Map.Entry<String, Integer> e : count.entrySet()) bucket.get(e.getValue()).add(e.getKey());
        List<String> top = new ArrayList<>();
        for (int f = bookings.length; f >= 1 && top.size() < k; f--)
            for (String s : bucket.get(f)) if (top.size() < k) top.add(s + "=" + f);
        System.out.println("buckets: " + top);

        // 2. A min-heap of size k: the root is the weakest of the k best so far.
        PriorityQueue<Map.Entry<String, Integer>> heap =
            new PriorityQueue<>(Map.Entry.comparingByValue());
        for (Map.Entry<String, Integer> e : count.entrySet()) {
            heap.offer(e);                                                 // O(log k)
            if (heap.size() > k) heap.poll();                              // drop the weakest
        }
        List<String> fromHeap = new ArrayList<>();
        while (!heap.isEmpty()) {
            Map.Entry<String, Integer> e = heap.poll();
            fromHeap.add(0, e.getKey() + "=" + e.getValue());              // weakest comes out first
        }
        System.out.println("heap:    " + fromHeap);
    }
}
