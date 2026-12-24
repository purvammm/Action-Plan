import java.util.*;

// Lesson 12.2 · Fix the bug: a max-heap whose comparator subtracts.
public class SubtractCompare {
    public static void main(String[] args) {
        int[] balances = {2_000_000_000, -2_000_000_000, 7};   // ₹ paise, credits and refunds
        System.out.println("b - a:               " + drain(new PriorityQueue<>((a, b) -> b - a), balances));
        System.out.println("Integer.compare(b, a): " + drain(new PriorityQueue<>((a, b) -> Integer.compare(b, a)), balances));
    }

    static List<Integer> drain(PriorityQueue<Integer> pq, int[] values) {
        for (int v : values) pq.offer(v);
        List<Integer> out = new ArrayList<>();
        while (!pq.isEmpty()) out.add(pq.poll());
        return out;
    }
}
