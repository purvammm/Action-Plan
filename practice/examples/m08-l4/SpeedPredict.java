public class SpeedPredict {
    static long hoursAt(int[] piles, int k) {
        long hours = 0;
        for (int p : piles) hours += (p + k - 1) / k;     // ceil(p / k) in integer arithmetic
        return hours;
    }

    public static void main(String[] args) {
        int[] piles = {10, 3, 8};
        int h = 6, lo = 1, hi = 10;                         // hi = the largest pile always works
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (hoursAt(piles, mid) <= h) hi = mid;
            else lo = mid + 1;
        }
        System.out.println("slowest speed: " + lo + " (hours at " + lo + ": " + hoursAt(piles, lo) + ", at " + (lo - 1) + ": " + hoursAt(piles, lo - 1) + ")");
    }
}
