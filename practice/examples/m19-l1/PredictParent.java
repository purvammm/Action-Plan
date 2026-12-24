import java.util.*;

// Lesson 19.1 · Try it: union by size (on a tie, b's root goes under a's) with full path
// compression, on six elements.
public class PredictParent {
    static int[] parent = {0, 1, 2, 3, 4, 5}, size = {1, 1, 1, 1, 1, 1};

    static int find(int x) {
        if (parent[x] != x) parent[x] = find(parent[x]);
        return parent[x];
    }

    static void union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return;
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        size[ra] += size[rb];
    }

    public static void main(String[] args) {
        union(0, 1);
        union(2, 3);
        union(1, 3);
        union(4, 5);
        System.out.println("after the unions: " + Arrays.toString(parent));
        find(3);
        System.out.println("after find(3):    " + Arrays.toString(parent));
    }
}
