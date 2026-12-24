import java.util.*;

// Lesson 21.3 · Rail Saathi gives each pass holder top-up coupons with these values (sorted). Which
// values must be added, as few as possible, so that every amount from Rs 1 to Rs n can be paid
// exactly with some of the coupons? Invariant: every amount below miss can already be paid.
public class FareCoupons {
    static List<Long> patches(int[] coupons, long n) {
        List<Long> added = new ArrayList<>();
        long miss = 1;                                     // long: miss can pass 2^31 - 1
        int i = 0;
        while (miss <= n) {
            if (i < coupons.length && coupons[i] <= miss) {
                System.out.println("  use coupon " + coupons[i] + ": every amount below " + (miss + coupons[i]) + " is payable");
                miss += coupons[i++];
            } else {
                System.out.println("  add a coupon of " + miss + ": every amount below " + (2 * miss) + " is payable");
                added.add(miss);
                miss += miss;
            }
        }
        return added;
    }

    public static void main(String[] args) {
        int[] coupons = {1, 5, 10};
        System.out.println("coupons " + Arrays.toString(coupons) + ", every amount up to Rs 50:");
        System.out.println("added " + patches(coupons, 50));
    }
}
