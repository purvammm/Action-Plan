import java.util.*;

// Try it: the kiosk chain with the window's front test written as <= instead of <.
public class WindowEdge {
    static long best(int[] p, int k, boolean dropsEdge) {
        long[] best = new long[p.length];
        long answer = Long.MIN_VALUE;
        ArrayDeque<Integer> window = new ArrayDeque<>();
        for (int i = 0; i < p.length; i++) {
            while (!window.isEmpty() && (dropsEdge ? window.peekFirst() <= i - k : window.peekFirst() < i - k)) window.pollFirst();
            best[i] = p[i] + Math.max(0, window.isEmpty() ? 0 : best[window.peekFirst()]);
            while (!window.isEmpty() && best[window.peekLast()] <= best[i]) window.pollLast();
            window.addLast(i);
            answer = Math.max(answer, best[i]);
        }
        return answer;
    }

    public static void main(String[] args) {
        int[] p = {5, -9, -9, 4};
        System.out.println("k = 3 with <=: " + best(p, 3, true) + ", with <: " + best(p, 3, false));
    }
}
