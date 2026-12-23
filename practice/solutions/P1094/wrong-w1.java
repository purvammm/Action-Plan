// Wrong version w1 of P1094: Keeping leaving passengers for one more location (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean carPooling(int[][] trips, int capacity) {
        // change[km] = passengers who board at km minus passengers who leave at km.
        int[] change = new int[1001];                 // locations run from 0 to 1000
        for (int[] trip : trips) {
            change[trip[1]] += trip[0];               // they board at "from" ...
            change[trip[2] + 1] -= trip[0];           // still counted at "to"
        }
        // Invariant: after adding change[km], onBoard is the number of passengers on the stretch
        // from km to km + 1.
        int onBoard = 0;
        for (int km = 0; km <= 1000; km++) {
            onBoard += change[km];
            if (onBoard > capacity) return false;
        }
        return true;
    }
}
