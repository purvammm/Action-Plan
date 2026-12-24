import java.util.*;

// Lesson 13.4 · Maintenance blocks on a section are closed minute ranges [from, to]. For each
// passenger enquiry at minute q, report the length (to - from + 1) of the shortest block that covers
// q, or -1. All enquiries are known before we answer, so we may answer them OFFLINE, in sorted order.
public class ShortestBlock {
    static int[] answer(int[][] blocks, int[] queries) {
        int[][] byFrom = blocks.clone();
        Arrays.sort(byFrom, Comparator.comparingInt(b -> b[0]));
        Integer[] order = new Integer[queries.length];             // query indices, sorted by minute
        for (int i = 0; i < order.length; i++) order[i] = i;
        Arrays.sort(order, Comparator.comparingInt(i -> queries[i]));
        // {length, to}, shortest first. Blocks that ended before q leave when they reach the top.
        PriorityQueue<int[]> open = new PriorityQueue<>((x, y) -> x[0] != y[0] ? Integer.compare(x[0], y[0]) : Integer.compare(x[1], y[1]));
        int[] ans = new int[queries.length];
        int next = 0;
        // Invariant: before answering q, the heap holds every block with from <= q, and every block
        // on top of it with to < q has been discarded, so the top (if any) covers q and is shortest.
        for (int qi : order) {
            int q = queries[qi];
            while (next < byFrom.length && byFrom[next][0] <= q) {
                open.offer(new int[]{byFrom[next][1] - byFrom[next][0] + 1, byFrom[next][1]});
                next++;
            }
            while (!open.isEmpty() && open.peek()[1] < q) open.poll();   // ended: it can never cover a later q
            ans[qi] = open.isEmpty() ? -1 : open.peek()[0];
        }
        return ans;
    }

    static int[] bruteForce(int[][] blocks, int[] queries) {
        int[] ans = new int[queries.length];
        for (int i = 0; i < queries.length; i++) {
            ans[i] = -1;
            for (int[] b : blocks)
                if (b[0] <= queries[i] && queries[i] <= b[1] && (ans[i] == -1 || b[1] - b[0] + 1 < ans[i])) ans[i] = b[1] - b[0] + 1;
        }
        return ans;
    }

    public static void main(String[] args) {
        int[][] blocks = {{10, 40}, {15, 20}, {18, 30}, {35, 36}, {50, 50}};
        int[] queries = {19, 5, 36, 50, 31, 16};
        int[] ans = answer(blocks, queries);
        System.out.println("blocks:    " + Arrays.deepToString(blocks));
        System.out.println("enquiries: " + Arrays.toString(queries));
        System.out.println("shortest covering block: " + Arrays.toString(ans));
        System.out.println("brute force agrees: " + Arrays.equals(ans, bruteForce(blocks, queries)));
    }
}
