// Wrong version w3 of P1496: Changing a key after adding it (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    static final class Position {                        // mutable, with value-based equals and hashCode
        int x, y;
        @Override public boolean equals(Object o) { return o instanceof Position p && p.x == x && p.y == y; }
        @Override public int hashCode() { return 31 * x + y; }
    }

    public boolean isPathCrossing(String path) {
        Set<Position> visited = new HashSet<>();
        Position pos = new Position();
        visited.add(pos);                                // the same object is added and then changed
        for (char step : path.toCharArray()) {
            switch (step) {
                case 'N' -> pos.y++;
                case 'S' -> pos.y--;
                case 'E' -> pos.x++;
                case 'W' -> pos.x--;
                default -> throw new IllegalArgumentException("unknown step " + step);
            }
            if (!visited.add(pos)) return true;
        }
        return false;
    }
}
