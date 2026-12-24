// Lesson 19.1 · Common mistakes: a recursive find on a chain built without union by size.
public class DeepFind {
    static int[] parent;

    static int findRecursive(int x) {
        if (parent[x] != x) parent[x] = findRecursive(parent[x]);
        return parent[x];
    }

    static int findHalving(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }

    static void chain(int n) {                       // naive unions union(k, k + 1): 0 -> 1 -> ... -> n - 1
        parent = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i + 1 < n ? i + 1 : i;
    }

    public static void main(String[] args) {
        int n = 100_000;
        chain(n);
        try {
            System.out.println("recursive find on a chain of " + n + ": root " + findRecursive(0));
        } catch (StackOverflowError e) {
            System.out.println("recursive find on a chain of " + n + ": StackOverflowError");
        }
        chain(n);
        System.out.println("iterative find (path halving) on the same chain: root " + findHalving(0));
    }
}
