import java.util.*;

// Lesson 2.4 · four collection-API traps, each next to its fix.
public class CollectionTraps {
    public static void main(String[] args) {
        // 1. remove(int index) or remove(Object value)? An int argument picks the index.
        List<Integer> platforms = new ArrayList<>(List.of(10, 20, 30));
        platforms.remove(1);                          // removes the element at index 1
        System.out.println("remove(1):                 " + platforms);
        platforms.remove(Integer.valueOf(10));        // removes the value 10
        System.out.println("remove(Integer.valueOf(10)): " + platforms);

        // 2. A comparator written as a subtraction overflows for values far apart.
        Integer[] delta = {-2_000_000_000, 2_000_000_000, 0};
        Integer[] safe = delta.clone();
        Arrays.sort(delta, (x, y) -> x - y);
        Arrays.sort(safe, Integer::compare);
        System.out.println("sorted with x - y:         " + Arrays.toString(delta));
        System.out.println("sorted with Integer::compare: " + Arrays.toString(safe));
        System.out.println("because 2000000000 - (-2000000000) = " + (2_000_000_000 - (-2_000_000_000)));

        // 3. Changing a key after it is in a HashSet: the set files it under its old hash code.
        List<Integer> route = new ArrayList<>(List.of(1, 2));
        Set<List<Integer>> seen = new HashSet<>();
        seen.add(route);
        route.add(3);                                 // the key changes while inside the set
        System.out.println("contains(route): " + seen.contains(route) + ", contains([1, 2, 3]): "
                + seen.contains(List.of(1, 2, 3)) + ", size " + seen.size());
        seen.add(route);
        System.out.println("after adding it again: size " + seen.size() + " " + seen);

        // 4. Stack and ArrayDeque both push and pop, but they print (and iterate) in opposite orders.
        Stack<Integer> stack = new Stack<>();
        Deque<Integer> deque = new ArrayDeque<>();
        for (int i = 1; i <= 3; i++) {
            stack.push(i);
            deque.push(i);
        }
        System.out.println("Stack " + stack + " peek " + stack.peek() + ", ArrayDeque " + deque + " peek " + deque.peek());
        try {
            deque.offer(null);
        } catch (NullPointerException ex) {
            System.out.println("ArrayDeque.offer(null) threw NullPointerException");
        }

        // 5. A PriorityQueue is a heap: printing shows the array order, only poll() gives sorted order.
        PriorityQueue<Integer> pq = new PriorityQueue<>(List.of(5, 1, 4, 2, 3));
        System.out.print("PriorityQueue prints " + pq + ", polls ");
        while (!pq.isEmpty()) System.out.print(pq.poll() + (pq.isEmpty() ? "\n" : " "));
    }
}
