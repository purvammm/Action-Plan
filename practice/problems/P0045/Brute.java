import java.util.*;

class Brute {
    // Breadth-first search over indices: every jump is an edge, so the BFS level of the last
    // index is the fewest jumps. O(n * max jump).
    public int jump(int[] nums) {
        int n = nums.length;
        int[] dist = new int[n];
        Arrays.fill(dist, -1);
        dist[0] = 0;
        ArrayDeque<Integer> queue = new ArrayDeque<>();
        queue.add(0);
        while (!queue.isEmpty()) {
            int i = queue.poll();
            for (int step = 1; step <= nums[i] && i + step < n; step++) {
                if (dist[i + step] != -1) continue;
                dist[i + step] = dist[i] + 1;
                queue.add(i + step);
            }
        }
        return dist[n - 1];
    }
}
