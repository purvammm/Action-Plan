// Wrong version w3 of P0136: A counting array without an offset (generated from the reference by tools/run-java.mjs)
class Solution {
    public int singleNumber(int[] nums) {
        int[] count = new int[30_001];                 // one slot per value 0..30 000
        for (int x : nums) count[x]++;                 // a negative value is not a valid index
        for (int v = 0; v < count.length; v++) if (count[v] == 1) return v;
        return -1;
    }
}
