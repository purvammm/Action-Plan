import java.util.*;

// Lesson 12.3 · Try it: a min-heap that keeps the 3 largest values. What does it print at the end?
public class KeepThree {
    public static void main(String[] args) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();
        for (int x : new int[]{30, 10, 20, 40, 10, 50}) {
            heap.offer(x);
            if (heap.size() > 3) heap.poll();
        }
        System.out.println(heap);
    }
}
