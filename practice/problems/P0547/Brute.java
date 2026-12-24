import java.util.*;

class Brute {
    // A different method: a depth-first search over the matrix from every unvisited city,
    // counting the searches. O(n^2) time.
    public int findCircleNum(int[][] isConnected) {
        int n = isConnected.length, provinces = 0;
        boolean[] seen = new boolean[n];
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int s = 0; s < n; s++) {
            if (seen[s]) continue;
            provinces++;
            seen[s] = true;
            stack.push(s);
            while (!stack.isEmpty()) {
                int c = stack.pop();
                for (int d = 0; d < n; d++) if (isConnected[c][d] == 1 && !seen[d]) { seen[d] = true; stack.push(d); }
            }
        }
        return provinces;
    }
}
