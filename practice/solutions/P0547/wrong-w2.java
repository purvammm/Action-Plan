// Wrong version w2 of P0547: Union-find without union by size or path compression (generated from the reference by tools/run-java.mjs)
class Solution {
    public int findCircleNum(int[][] isConnected) {
        int n = isConnected.length;
        int[] parent = new int[n];
        for (int i = 0; i < n; i++) parent[i] = i;
        int provinces = n;
        for (int i = 0; i < n; i++)
            for (int j = i + 1; j < n; j++)
                if (isConnected[i][j] == 1) {
                    int ra = find(parent, i), rb = find(parent, j);
                    if (ra != rb) { parent[ra] = rb; provinces--; }   // no sizes: the first root goes under
                }
        return provinces;
    }

    private int find(int[] parent, int x) {
        while (parent[x] != x) x = parent[x];                          // no compression: the whole chain, every time
        return x;
    }
}
