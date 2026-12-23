import java.util.*;

class Solution {
    private record Point(int x, int y) {}                 // value-based equals and hashCode, final fields

    public boolean isPathCrossing(String path) {
        Set<Point> visited = new HashSet<>();
        int x = 0, y = 0;
        visited.add(new Point(x, y));                     // the start counts as visited
        // Invariant: visited holds every point reached so far, including the current (x, y),
        // and those points are all different.
        for (char step : path.toCharArray()) {
            switch (step) {
                case 'N' -> y++;
                case 'S' -> y--;
                case 'E' -> x++;
                case 'W' -> x--;
                default -> throw new IllegalArgumentException("unknown step " + step);
            }
            boolean fresh = visited.add(new Point(x, y));  // false when (x, y) was visited before
            Trace.row("step", step, "x", x, "y", y, "new point", fresh, "points visited", visited.size()); // @trace
            if (!fresh) return true;
        }
        return false;
    }
}
