// DequesAndLists.java · stacks, queues and lists in JDK 21: Stack against ArrayDeque, what push,
// offer and poll do on one deque, nulls, LinkedList.get(i) in a loop, and a queue built from two
// stacks with its element moves counted.
// Questions: java-stack-queue, int-linkedlist-get, int-two-stack-queue, int-linkedlist-memory.
// Run: java --source 21 DequesAndLists.java      (lines starting with [timing] vary)
import java.util.*;

public class DequesAndLists {
    // A queue from two stacks: push onto "in"; pop from "out", refilling it from "in" only when empty.
    static final class TwoStackQueue {
        final ArrayDeque<Integer> in = new ArrayDeque<>(), out = new ArrayDeque<>();
        long moves;                                   // pushes and pops on the two stacks
        void offer(int x) { in.push(x); moves++; }
        int poll() {
            if (out.isEmpty()) while (!in.isEmpty()) { out.push(in.pop()); moves += 2; }
            moves++;
            return out.pop();
        }
        boolean isEmpty() { return in.isEmpty() && out.isEmpty(); }
    }

    public static void main(String[] args) {
        Stack<Integer> s = new Stack<>();
        ArrayDeque<Integer> d = new ArrayDeque<>();
        for (int i = 1; i <= 3; i++) { s.push(i); d.push(i); }
        System.out.println("Stack after push 1, 2, 3: " + s + ", peek " + s.peek() + ", get(0) " + s.get(0));
        System.out.println("ArrayDeque after push 1, 2, 3: " + d + ", peek " + d.peek());
        s.add(0, 99);
        System.out.println("Stack is a Vector, so add(0, 99) works: " + s + "; Stack instanceof List: " + (s instanceof List));

        ArrayDeque<Integer> mixed = new ArrayDeque<>();
        mixed.push(1); mixed.offer(2); mixed.push(3);
        System.out.println("push 1, offer 2, push 3: " + mixed + "; poll() returns " + mixed.poll() + ", pollLast() returns " + mixed.pollLast());

        try { new ArrayDeque<Integer>().offer(null); } catch (NullPointerException e) { System.out.println("ArrayDeque.offer(null): NullPointerException"); }
        LinkedList<Integer> ll = new LinkedList<>();
        ll.offer(null);
        System.out.println("LinkedList.offer(null) accepted; poll() returns " + ll.poll() + " and then size " + ll.size() + ", so null cannot tell you it was empty");
        System.out.println("empty ArrayDeque: poll() " + new ArrayDeque<Integer>().poll() + ", peek() " + new ArrayDeque<Integer>().peek());
        try { new ArrayDeque<Integer>().pop(); } catch (NoSuchElementException e) { System.out.println("empty ArrayDeque: pop() throws NoSuchElementException"); }
        try { new Stack<Integer>().pop(); } catch (EmptyStackException e) { System.out.println("empty Stack: pop() throws EmptyStackException"); }

        // A queue from two stacks: every element is moved at most once from "in" to "out".
        TwoStackQueue q = new TwoStackQueue();
        Random rnd = new Random(7);
        ArrayDeque<Integer> ref = new ArrayDeque<>();
        int ops = 0, maxOne = 0;
        for (int i = 0; i < 1_000_000; i++) {
            ops++;
            if (ref.isEmpty() || rnd.nextInt(3) > 0) { q.offer(i); ref.offer(i); }
            else { long before = q.moves; int got = q.poll(); maxOne = (int) Math.max(maxOne, q.moves - before); if (got != ref.poll()) throw new AssertionError(); }
        }
        while (!ref.isEmpty()) { ops++; long before = q.moves; int got = q.poll(); maxOne = (int) Math.max(maxOne, q.moves - before); if (got != ref.poll()) throw new AssertionError(); }
        System.out.printf("two-stack queue: %d operations, %d stack moves (%.2f per operation), agrees with ArrayDeque; the costliest single poll made %d moves%n", ops, q.moves, q.moves / (double) ops, maxOne);

        // LinkedList.get(i) walks from the nearer end, so a get loop is quadratic.
        int n = 50_000;
        LinkedList<Integer> list = new LinkedList<>();
        ArrayList<Integer> arr = new ArrayList<>();
        for (int i = 0; i < n; i++) { list.add(i); arr.add(i); }
        long sum = 0;
        for (int warm = 0; warm < 3; warm++) { for (int x : list) sum += x; for (int i = 0; i < n; i++) sum += arr.get(i); }
        long t0 = System.nanoTime();
        for (int i = 0; i < n; i++) sum += list.get(i);
        long t1 = System.nanoTime();
        for (int x : list) sum += x;
        long t2 = System.nanoTime();
        for (int i = 0; i < n; i++) sum += arr.get(i);
        long t3 = System.nanoTime();
        System.out.printf("[timing] n = %d: LinkedList get(i) loop %.0f ms, LinkedList for-each %.2f ms, ArrayList get(i) loop %.2f ms (sum %d)%n", n, (t1 - t0) / 1e6, (t2 - t1) / 1e6, (t3 - t2) / 1e6, sum);
        long steps = 0;
        for (int i = 0; i < n; i++) steps += Math.min(i, n - 1 - i);
        System.out.println("node steps for that get(i) loop, walking from the nearer end: " + steps + " (about n * n / 4 = " + (long) n * n / 4 + ")");
    }
}
