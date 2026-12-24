import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.PriorityQueue;

// Lesson 11.6: one worklist loop over a small Rail Saathi network, run with three containers.
// The loop is always "take an item out, record it, put its unseen neighbours in"; only the order in
// which the container hands items back changes, and with it what the loop computes.
//   queue (first in, first out)  -> breadth-first: fewest hops from Pune, correct
//   stack (last in, first out)   -> depth-first: the same "hops" are no longer shortest
//   priority queue by fare       -> cheapest first: the cheapest fares (Dijkstra, module 20)
public class ProcessingOrder {
    static final String[] NAME = {"Pune", "Lonavala", "Daund", "Mumbai", "Solapur", "Thane", "Kalyan"};
    // undirected lines: {a, b, fare in rupees}
    static final int[][] LINES = {{0, 1, 90}, {0, 2, 60}, {1, 3, 110}, {2, 4, 150}, {3, 5, 30}, {4, 6, 400}, {5, 6, 20}, {2, 6, 380}};
    static final List<List<int[]>> ADJ = new ArrayList<>();

    static {
        for (int i = 0; i < NAME.length; i++) ADJ.add(new ArrayList<>());
        for (int[] e : LINES) {
            ADJ.get(e[0]).add(new int[]{e[1], e[2]});
            ADJ.get(e[1]).add(new int[]{e[0], e[2]});
        }
    }

    // fifo = true: a queue (offer, poll); fifo = false: a stack (push, pop). The hop count is fixed
    // when a station is first discovered, as BFS does.
    static void hops(boolean fifo) {
        int[] hop = new int[NAME.length];
        Arrays.fill(hop, -1);
        ArrayDeque<Integer> work = new ArrayDeque<>();
        hop[0] = 0;
        work.offer(0);
        List<String> order = new ArrayList<>();
        while (!work.isEmpty()) {
            int u = fifo ? work.poll() : work.pop();
            order.add(NAME[u]);
            for (int[] e : ADJ.get(u)) {
                int v = e[0];
                if (hop[v] == -1) {                     // first discovery: fix the hop count now
                    hop[v] = hop[u] + 1;
                    if (fifo) work.offer(v); else work.push(v);
                }
            }
        }
        System.out.println((fifo ? "queue: " : "stack: ") + String.join(" ", order));
        System.out.println("       hops " + Arrays.toString(hop));
    }

    // Cheapest first: a PriorityQueue of {fare so far, station}; a station is final when polled.
    static void cheapest() {
        long[] fare = new long[NAME.length];
        Arrays.fill(fare, Long.MAX_VALUE);
        PriorityQueue<long[]> pq = new PriorityQueue<>((a, b) -> Long.compare(a[0], b[0]));
        fare[0] = 0;
        pq.offer(new long[]{0, 0});
        List<String> order = new ArrayList<>();
        while (!pq.isEmpty()) {
            long[] top = pq.poll();
            int u = (int) top[1];
            if (top[0] > fare[u]) continue;            // a stale entry: u was reached more cheaply
            order.add(NAME[u]);
            for (int[] e : ADJ.get(u)) {
                if (fare[u] + e[1] < fare[e[0]]) {
                    fare[e[0]] = fare[u] + e[1];
                    pq.offer(new long[]{fare[e[0]], e[0]});
                }
            }
        }
        System.out.println("heap:  " + String.join(" ", order));
        System.out.println("       fares " + Arrays.toString(fare));
    }

    public static void main(String[] args) {
        System.out.println("stations " + Arrays.toString(NAME));
        hops(true);
        hops(false);
        cheapest();
    }
}
