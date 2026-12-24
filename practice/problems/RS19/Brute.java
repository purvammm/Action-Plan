import java.util.*;

class Brute {
    // best[i] = fewest trains needed to be on line i. Lines through the source cost 1; a line that
    // shares a station with line i costs best[i] + 1. Repeat until nothing changes, comparing every
    // pair of lines station by station. O(L^3 * k^2) in the worst case, fine for tiny inputs.
    public int fewestTrains(int[][] lines, int source, int target) {
        if (source == target) return 0;
        int n = lines.length, inf = Integer.MAX_VALUE / 2;
        int[] best = new int[n];
        Arrays.fill(best, inf);
        for (int i = 0; i < n; i++) for (int s : lines[i]) if (s == source) best[i] = 1;
        boolean changed = true;
        while (changed) {
            changed = false;
            for (int i = 0; i < n; i++) {
                if (best[i] >= inf) continue;
                for (int j = 0; j < n; j++)
                    if (best[i] + 1 < best[j] && share(lines[i], lines[j])) { best[j] = best[i] + 1; changed = true; }
            }
        }
        int answer = inf;
        for (int i = 0; i < n; i++) for (int s : lines[i]) if (s == target) answer = Math.min(answer, best[i]);
        return answer >= inf ? -1 : answer;
    }

    private boolean share(int[] a, int[] b) {
        for (int x : a) for (int y : b) if (x == y) return true;
        return false;
    }
}
