public class TrOverflow2 {
    public static void main(String[] args) {
        int lo = 2_000_000_000, hi = 2_100_000_000;
        System.out.println((lo + hi) / 2);
        System.out.println(lo + (hi - lo) / 2);
        System.out.println((lo + hi) >>> 1);
    }
}
