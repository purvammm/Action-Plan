// Wrong version w3 of P0027: Counting the survivors without moving them (generated from the reference by tools/run-java.mjs)
class Solution {
    public int removeElement(int[] nums, int val) {
        int k = 0;
        for (int x : nums) if (x != val) k++;
        return k;                              // the right count, but nums was never rearranged
    }
}
