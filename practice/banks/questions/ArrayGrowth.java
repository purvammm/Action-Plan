// ArrayGrowth.java · how the array-backed collections of JDK 21 grow: ArrayList (default and
// new ArrayList<>(0)), the copies a million adds cause, what remove, clear and trimToSize do to
// the capacity, ArrayDeque's circular array, PriorityQueue's array and StringBuilder's capacity.
// Questions: int-arraylist-growth, int-arraylist-shrink, int-arraydeque, int-priorityqueue,
// java-string-building.
// Run: java --add-opens java.base/java.util=ALL-UNNAMED --source 21 ArrayGrowth.java
import java.lang.reflect.Field;
import java.util.*;

public class ArrayGrowth {
    static int len(Object o, Class<?> c, String field) throws Exception {
        Field f = c.getDeclaredField(field);
        f.setAccessible(true);
        return ((Object[]) f.get(o)).length;
    }
    static int cap(ArrayList<?> l) throws Exception { return len(l, ArrayList.class, "elementData"); }

    public static void main(String[] args) throws Exception {
        // ArrayList from the default constructor: a shared empty array, 10 slots at the first add, then x1.5.
        ArrayList<Integer> a = new ArrayList<>();
        List<Integer> caps = new ArrayList<>(List.of(cap(a)));
        long copies = 0;
        int grows = 0;
        for (int i = 0; i < 1_000_000; i++) {
            int before = cap(a);
            if (a.size() == before) { copies += before; grows++; }
            a.add(i);
            if (cap(a) != before && caps.size() < 12) caps.add(cap(a));
        }
        System.out.println("new ArrayList<>() capacities: " + caps + " ... " + cap(a) + " after 1 000 000 adds");
        System.out.printf("%d new arrays; %d references copied, %.2f per add%n", grows, copies, copies / 1e6);

        ArrayList<Integer> z = new ArrayList<>(0);
        List<Integer> zc = new ArrayList<>(List.of(cap(z)));
        for (int i = 0; i < 40; i++) { int before = cap(z); z.add(i); if (cap(z) != before) zc.add(cap(z)); }
        System.out.println("new ArrayList<>(0) capacities: " + zc);

        // Removing never shrinks the array; trimToSize does.
        int full = cap(a);
        while (a.size() > 10) a.remove(a.size() - 1);
        System.out.print("after removing down to 10 elements: capacity " + cap(a));
        a.trimToSize();
        System.out.print("; after trimToSize(): " + cap(a));
        a.clear();
        System.out.println("; after clear(): " + cap(a) + " (was " + full + " when full)");
        ArrayList<Integer> c = new ArrayList<>();
        for (int i = 0; i < 100_000; i++) c.add(i);
        int c0 = cap(c);
        c.clear();
        System.out.println("100 000 adds then clear(): capacity " + c0 + " -> " + cap(c));

        // ArrayDeque: a circular array with one free slot; 17 slots at first, x2 + 2 below 64, then x1.5.
        ArrayDeque<Integer> d = new ArrayDeque<>();
        List<Integer> dc = new ArrayList<>(List.of(len(d, ArrayDeque.class, "elements")));
        for (int i = 0; i < 1000; i++) { int before = len(d, ArrayDeque.class, "elements"); if (i % 2 == 0) d.addLast(i); else d.addFirst(i); int after = len(d, ArrayDeque.class, "elements"); if (after != before) dc.add(after); }
        System.out.println("ArrayDeque capacities (elements.length), adding at both ends: " + dc);
        Field head = ArrayDeque.class.getDeclaredField("head"), tail = ArrayDeque.class.getDeclaredField("tail");
        head.setAccessible(true); tail.setAccessible(true);
        ArrayDeque<Integer> w = new ArrayDeque<>();
        for (int i = 0; i < 5; i++) w.addLast(i);
        w.addFirst(-1);
        System.out.println("after addLast 0..4 and addFirst -1: head " + head.get(w) + ", tail " + tail.get(w) + " of " + len(w, ArrayDeque.class, "elements") + " slots; deque " + w);

        // PriorityQueue: 11 slots, x2 + 2 below 64, then x1.5.
        PriorityQueue<Integer> q = new PriorityQueue<>();
        List<Integer> qc = new ArrayList<>(List.of(len(q, PriorityQueue.class, "queue")));
        for (int i = 0; i < 1000; i++) { int before = len(q, PriorityQueue.class, "queue"); q.offer(i); int after = len(q, PriorityQueue.class, "queue"); if (after != before) qc.add(after); }
        System.out.println("PriorityQueue capacities: " + qc);

        // StringBuilder: 16 chars, then 2c + 2.
        StringBuilder sb = new StringBuilder();
        List<Integer> sc = new ArrayList<>(List.of(sb.capacity()));
        for (int i = 0; i < 2000; i++) { int before = sb.capacity(); sb.append('x'); if (sb.capacity() != before) sc.add(sb.capacity()); }
        System.out.println("StringBuilder capacities: " + sc);
    }
}
