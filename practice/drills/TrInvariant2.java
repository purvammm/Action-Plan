public class TrInvariant2 {
    public static void main(String[] args) {
        // The largest speed s in [0, 10] with s * s <= limit.
        int limit = 30, lo = 0, hi = 10, steps = 0;
        while (lo < hi && steps < 5) {
            int mid = lo + (hi - lo) / 2;
            if (mid * mid <= limit) lo = mid;
            else hi = mid - 1;
            steps++;
            System.out.println(lo + " " + hi);
        }
    }
}
