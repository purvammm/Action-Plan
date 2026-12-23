import java.util.*;

class Brute {
    // Keep every visited point in a list and compare each new point with all of them: O(n^2).
    public boolean isPathCrossing(String path) {
        List<int[]> visited = new ArrayList<>();
        int x = 0, y = 0;
        visited.add(new int[]{0, 0});
        for (char c : path.toCharArray()) {
            if (c == 'N') y++;
            else if (c == 'S') y--;
            else if (c == 'E') x++;
            else x--;
            for (int[] p : visited) if (p[0] == x && p[1] == y) return true;
            visited.add(new int[]{x, y});
        }
        return false;
    }
}
