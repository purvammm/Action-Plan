// Wrong version w4 of P1496: An old-style switch without break (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private record Point(int x, int y) {}

    public boolean isPathCrossing(String path) {
        Set<Point> visited = new HashSet<>();
        int x = 0, y = 0;
        visited.add(new Point(x, y));
        for (char step : path.toCharArray()) {
            switch (step) {                              // colon labels fall through without break
                case 'N': y++;
                case 'S': y--;
                case 'E': x++;
                case 'W': x--;
            }
            if (!visited.add(new Point(x, y))) return true;
        }
        return false;
    }
}
