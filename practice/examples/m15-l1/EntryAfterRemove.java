import java.util.*;

// Lesson 15.1 · TreeMap deletes a node with two children the way this lesson does: it copies the
// successor's key and value into the node and unlinks the successor's node instead. An Entry you
// got from an iterator is that node, so it can change under you after the removal.
// Run: java --source 21 EntryAfterRemove.java
public class EntryAfterRemove {
    public static void main(String[] args) {
        TreeMap<Integer, String> trains = new TreeMap<>();
        for (int t : new int[]{5100, 3200, 7400, 2100, 4300, 6200, 8500}) trains.put(t, "train " + t);

        Iterator<Map.Entry<Integer, String>> it = trains.entrySet().iterator();
        Map.Entry<Integer, String> e = it.next();                  // 2100, a leaf
        while (e.getKey() != 3200) e = it.next();                   // 3200 has two children
        System.out.println("before remove: " + e);
        it.remove();
        System.out.println("after remove:  " + e + "   (the same Entry object)");
        System.out.println("next():        " + it.next());
        System.out.println("map:           " + trains.keySet());

        Map.Entry<Integer, String> snapshot = trains.firstEntry();  // a copy, not the tree node
        trains.remove(snapshot.getKey());
        System.out.println("firstEntry() after removing it: " + snapshot);
    }
}
