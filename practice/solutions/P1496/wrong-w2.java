// Wrong version w2 of P1496: An int[] as the key (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean isPathCrossing(String path) {
        Set<int[]> visited = new HashSet<>();            // arrays compare by identity
        int x = 0, y = 0;
        visited.add(new int[]{x, y});
        for (char step : path.toCharArray()) {
            switch (step) {
                case 'N' -> y++;
                case 'S' -> y--;
                case 'E' -> x++;
                case 'W' -> x--;
                default -> throw new IllegalArgumentException("unknown step " + step);
            }
            if (!visited.add(new int[]{x, y})) return true;
        }
        return false;
    }
}
