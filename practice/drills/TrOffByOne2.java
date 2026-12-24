public class TrOffByOne2 {
    // Meant to return the first index i with a[i] >= x, or a.length if there is none.
    static int lowerBound(int[] a, int x) {
        int lo = 0, hi = a.length - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (a[mid] < x) lo = mid + 1;
            else hi = mid;
        }
        return lo;
    }

    public static void main(String[] args) {
        int[] departures = {540, 600, 660, 720};
        System.out.println(lowerBound(departures, 600));
        System.out.println(lowerBound(departures, 610));
        System.out.println(lowerBound(departures, 800));
    }
}
