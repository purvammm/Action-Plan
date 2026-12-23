// Wrong version w3 of P1207: A counting array without an offset (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean uniqueOccurrences(int[] arr) {
        int[] count = new int[1001];                 // indices 0..1000: no room for negative values
        for (int x : arr) count[x]++;
        boolean[] used = new boolean[arr.length + 1];
        for (int c : count) {
            if (c == 0) continue;
            if (used[c]) return false;
            used[c] = true;
        }
        return true;
    }
}
