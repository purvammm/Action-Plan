public class DepotPredict {
    public static void main(String[] args) {
        int[] km = {15, 18, 22, 3, 6, 9, 12};
        int last = km[km.length - 1], lo = 0, hi = km.length - 1;
        StringBuilder probes = new StringBuilder();
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            probes.append(probes.length() == 0 ? "" : ", ").append(mid);
            if (km[mid] <= last) hi = mid;
            else lo = mid + 1;
        }
        System.out.println("minIndex = " + lo + " after probing indices " + probes);
    }
}
