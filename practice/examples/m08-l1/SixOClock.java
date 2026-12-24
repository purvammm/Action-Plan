public class SixOClock {
    public static void main(String[] args) {
        int[] departs = {330, 345, 410, 465, 525, 600, 615, 790};   // 05:30 ... 13:10
        int t = 360;                                                 // 06:00
        int lo = 0, hi = departs.length, iterations = 0;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            iterations++;
            if (departs[mid] >= t) hi = mid;
            else lo = mid + 1;
        }
        System.out.println("index " + lo + " after " + iterations + " iterations");
    }
}
