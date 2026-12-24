public class HoursOverflow {
    public static void main(String[] args) {
        int[] piles = {805_306_368, 805_306_368, 805_306_368};
        int h = 1_000_000_000, k = 1;
        int hoursInt = 0;
        for (int p : piles) hoursInt += (p + k - 1) / k;
        long hoursLong = 0;
        for (int p : piles) hoursLong += (p + k - 1) / k;
        System.out.println("int hours at speed 1:  " + hoursInt + " -> fast enough? " + (hoursInt <= h));
        System.out.println("long hours at speed 1: " + hoursLong + " -> fast enough? " + (hoursLong <= h));
    }
}
