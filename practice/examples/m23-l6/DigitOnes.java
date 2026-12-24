// How many digit 1s are printed when every number from 1 to n is written out? Count position by
// position: at the place value p (1, 10, 100, ...), the digits above p cycle through full blocks of
// 10p numbers, each holding p ones at this place, and the last partial block adds what is left.
public class DigitOnes {
    static long ones(long n) {
        long count = 0;
        for (long p = 1; p <= n; p *= 10) {
            long block = p * 10;
            count += (n / block) * p + Math.min(Math.max(n % block - p + 1, 0), p);
        }
        return count;
    }

    static int onesInt(int n) {                                  // the same code with int everywhere
        int count = 0;
        for (int p = 1; p <= n; p *= 10) {
            int block = p * 10;
            count += (n / block) * p + Math.min(Math.max(n % block - p + 1, 0), p);
        }
        return count;
    }

    public static void main(String[] args) {
        long running = 0;
        int agree = 0;
        for (int x = 1; x <= 100_000; x++) {                     // brute force: count the 1s of every number
            for (int y = x; y > 0; y /= 10) if (y % 10 == 1) running++;
            if (running == ones(x)) agree++;
        }
        System.out.println("n = 1 to 100000: " + agree + " of 100000 match counting digit by digit");
        System.out.println("n = 13: " + ones(13) + ", n = 10^9: " + ones(1_000_000_000L));
        System.out.println("n = 2000000000 with long: " + ones(2_000_000_000L));
        try {
            System.out.println("n = 2000000000 with int: " + onesInt(2_000_000_000));
        } catch (ArithmeticException e) {                        // p * 10 wrapped round, and block became 0
            System.out.println("n = 2000000000 with int: ArithmeticException: " + e.getMessage());
        }
    }
}
