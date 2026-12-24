import java.util.Arrays;

public class BitPuzzles {
    // Every value appears k times except one. Count each bit position on its own: the k copies
    // add a multiple of k to every column, so count % k is the single value's bit there.
    static int singleOfK(int[] nums, int k) {
        int result = 0;
        for (int b = 0; b < 32; b++) {
            int count = 0;
            for (int x : nums) count += (x >>> b) & 1;
            if (count % k != 0) result |= 1 << b;
        }
        return result;
    }

    // Every value appears twice except two. Their XOR is not 0; its lowest set bit is a column
    // where the two differ, so splitting by that bit puts them in different groups.
    static int[] twoSingles(int[] nums) {
        int xor = 0;
        for (int x : nums) xor ^= x;
        int low = xor & -xor;
        int a = 0;
        for (int x : nums) if ((x & low) != 0) a ^= x;
        return new int[]{a, xor ^ a};
    }

    // The seats 0..n minus one missing seat: XOR every seat number and every listed seat.
    static int missing(int[] seats) {
        int x = seats.length;                      // seat n has no index of its own
        for (int i = 0; i < seats.length; i++) x ^= i ^ seats[i];
        return x;
    }

    // a + b without +: XOR adds without carries, AND shifted left is the carries.
    static int rounds;
    static int add(int a, int b, boolean show) {
        rounds = 0;
        while (b != 0) {
            int carry = (a & b) << 1;
            a = a ^ b;
            b = carry;
            rounds++;
            if (show) System.out.printf("  round %d: sum without carry %2d, carry %2d%n", rounds, a, b);
        }
        return a;
    }

    // The AND of every number in [left, right] is their common binary prefix.
    static int rangeAnd(int left, int right) {
        while (right > left) right &= right - 1;   // clear the lowest set bit
        return right;
    }

    public static void main(String[] args) {
        // Three gate scanners log every coach; one coach was detached after the first gate.
        int[] gateLog = {4021, 3307, 4021, 5150, 3307, 4021, 5150, 3307, 7712, 5150};
        System.out.println("coach seen once: " + singleOfK(gateLog, 3));
        System.out.println("with negatives: " + singleOfK(new int[]{-7, 12, -7, -7, 12, 12, -30}, 3));

        // Bookings and confirmations come in pairs, except two unconfirmed bookings.
        int[] ledger = {812, 455, 990, 812, 37, 455, 990, 19};
        System.out.println("unconfirmed: " + Arrays.toString(twoSingles(ledger)));

        System.out.println("missing seat: " + missing(new int[]{3, 0, 6, 1, 5, 2}));

        System.out.println("45 + 27 without +:");
        System.out.println("  = " + add(45, 27, true));
        System.out.println("-1 + 1 without +: " + add(-1, 1, false) + " after " + rounds + " rounds");

        System.out.println("AND of 26..30: " + rangeAnd(26, 30) + ", by brute force: " + (26 & 27 & 28 & 29 & 30));

        int[] bits = new int[11];
        for (int i = 1; i <= 10; i++) bits[i] = bits[i & (i - 1)] + 1;   // one bit fewer, plus one
        System.out.println("set bits of 0..10: " + Arrays.toString(bits));
    }
}
