import java.util.*;

class Brute {
    // Remember the first index of every value in a HashMap until a value comes back:
    // O(mu + lambda) time and memory. Obviously correct.
    public int[] ticketCycle(int a, int b, int m, int s) {
        Map<Long, Integer> first = new HashMap<>();
        long x = s;
        int i = 0;
        while (!first.containsKey(x)) {
            first.put(x, i++);
            x = (a * x + b) % m;
        }
        int mu = first.get(x);
        return new int[]{mu, i - mu};
    }
}
