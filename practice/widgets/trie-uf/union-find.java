// Mirror of the trie-uf/union-find engine (src/app/widgets/trie-uf.js): disjoint sets with union
// by size and path compression (the recursive find of the textbook and of LeetCode 547 and 684).
// find points every node on the path straight at the root, so one step can change several cells
// of parent. On a tie in size, rootB goes under rootA. connect returns the number of sets left.
// Check: node tools/verify-widgets.mjs --only trie-uf/union-find
import java.util.*;

class UnionFind {
    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> connect(in.integer("n"), in.intRows("unions")));
    }

    // @code-start
    static int[] parent;
    static int[] size;
    static int components;

    static int connect(int n, int[][] unions) {
        parent = new int[n];
        size = new int[n];
        for (int i = 0; i < n; i++) {
            parent[i] = i;
            size[i] = 1;
        }
        components = n;
        Steps.after("Start with n separate roots", "parent", parent, "size", size, "components", components); // @step
        for (int[] u : unions) {
            union(u[0], u[1]);
        }
        Steps.before("Return the number of sets", "parent", parent, "size", size, "components", components); // @step
        return components;
    }

    static int find(int x) {
        if (parent[x] != x) {
            parent[x] = find(parent[x]);
        }
        return parent[x];
    }

    static boolean union(int a, int b) {
        int rootA = find(a);
        Steps.after("Find both roots, compressing the paths", "a", a, "b", b, "rootA", rootA, "parent", parent); // @step
        int rootB = find(b);
        Steps.after("Find both roots, compressing the paths", "a", a, "b", b, "rootA", rootA, "rootB", rootB, "parent", parent); // @step
        if (rootA == rootB) {
            Steps.before("Skip a union inside one set", "a", a, "b", b, "rootA", rootA, "rootB", rootB, "components", components); // @step
            return false;
        }
        if (size[rootA] < size[rootB]) {
            int t = rootA;
            rootA = rootB;
            rootB = t;
        }
        parent[rootB] = rootA;
        size[rootA] += size[rootB];
        components--;
        Steps.after("Hang the smaller tree under the bigger root", "a", a, "b", b, "rootA", rootA, "rootB", rootB, "parent", parent, "size", size, "components", components); // @step
        return true;
    }
    // @code-end
}
