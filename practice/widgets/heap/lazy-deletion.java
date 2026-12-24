// Mirror of the heap/lazy-deletion engine (src/app/widgets/heap.js): java.util.PriorityQueue has
// no decrease-key and remove(Object) is O(n), so "add 5 a" pushes a new entry and "remove a"
// only updates the map of live priorities; poll skips entries that are no longer live when they
// reach the top. The heap is recorded in PriorityQueue's own iteration order (its internal
// array), as "priority name" strings, so the verifier also checks the JavaScript heap layout.
// Check: node tools/verify-widgets.mjs --only heap/lazy-deletion
import java.util.*;

class LazyDeletion {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> run(in.strings("ops")));
    }

    static List<String> show(PriorityQueue<Entry> heap) {
        List<String> out = new ArrayList<>();
        for (Entry e : heap) out.add(e.priority() + " " + e.name());
        return out;
    }

    static Set<String> stale(PriorityQueue<Entry> heap, Map<String, Integer> live) {
        Set<String> out = new TreeSet<>();
        for (Entry e : heap) if (!isLive(e, live)) out.add(e.priority() + " " + e.name());
        return out;
    }

    static String text(Entry e) { return e == null ? null : e.priority() + " " + e.name(); }

    // @code-start
    record Entry(int priority, String name) { }

    static List<String> run(String[] ops) {
        PriorityQueue<Entry> heap = new PriorityQueue<>(
            Comparator.comparingInt(Entry::priority).thenComparing(Entry::name));
        Map<String, Integer> live = new HashMap<>();
        List<String> polled = new ArrayList<>();
        Steps.after("Start with an empty heap", "heap", show(heap), "live", live, "stale", stale(heap, live), "polled", polled); // @step
        for (String op : ops) {
            String[] parts = op.split(" ");
            if (parts[0].equals("add")) {
                int priority = Integer.parseInt(parts[1]);
                heap.offer(new Entry(priority, parts[2]));
                live.put(parts[2], priority);
                Steps.after("Add a new entry; never update one", "op", op, "heap", show(heap), "live", live, "stale", stale(heap, live), "polled", polled); // @step
            } else if (parts[0].equals("remove")) {
                live.remove(parts[1]);
                Steps.after("Remove by forgetting the name", "op", op, "heap", show(heap), "live", live, "stale", stale(heap, live), "polled", polled); // @step
            } else {
                while (!heap.isEmpty() && !isLive(heap.peek(), live)) {
                    Entry dropped = heap.poll();
                    Steps.after("Poll: skip stale entries at the top", "op", op, "dropped", text(dropped), "heap", show(heap), "live", live, "stale", stale(heap, live), "polled", polled); // @step
                }
                Entry top = heap.poll();
                if (top == null) Steps.after("Poll: skip stale entries at the top", "op", op, "top", null, "heap", show(heap), "live", live, "stale", stale(heap, live), "polled", polled); // @step
                if (top != null) {
                    live.remove(top.name());
                    polled.add(top.name());
                    Steps.after("Poll: skip stale entries at the top", "op", op, "top", text(top), "heap", show(heap), "live", live, "stale", stale(heap, live), "polled", polled); // @step
                }
            }
        }
        Steps.before("Return the polled names", "heap", show(heap), "live", live, "polled", polled); // @step
        return polled;
    }

    static boolean isLive(Entry e, Map<String, Integer> live) {
        Integer p = live.get(e.name());
        return p != null && p == e.priority();
    }
    // @code-end
}
