import java.math.BigInteger;

public class NumberTools {
    static final long MOD = 1_000_000_007L;            // a prime

    static long gcd(long a, long b) {
        while (b != 0) {                               // gcd(a, b) = gcd(b, a mod b)
            long t = a % b;
            a = b;
            b = t;
        }
        return a;
    }

    static long lcm(long a, long b) {
        return a / gcd(a, b) * b;                      // divide first, so the product stays small
    }

    // Invariant: result * base^e == a^E (mod m), and e halves every round.
    static long powMod(long a, long e, long m) {
        long result = 1, base = a % m;
        while (e > 0) {
            if ((e & 1) == 1) result = result * base % m;
            base = base * base % m;
            e >>= 1;
        }
        return result;
    }

    static long inverse(long a) {                      // Fermat: a^(p-2) is 1/a mod a prime p
        return powMod(a, MOD - 2, MOD);
    }

    public static void main(String[] args) {
        // Two local trains leave platform 1 together at 06:00, every 12 and every 18 minutes.
        System.out.println("together again after " + lcm(12, 18) + " minutes");
        System.out.println("gcd of coach lengths 84, 126, 210: " + gcd(gcd(84, 126), 210));

        // Booking codes of 12 characters from 36 symbols, counted modulo 10^9 + 7.
        System.out.println("36^12 mod p = " + powMod(36, 12, MOD)
                + ", BigInteger agrees: " + (BigInteger.valueOf(36).modPow(BigInteger.valueOf(12), BigInteger.valueOf(MOD)).longValue() == powMod(36, 12, MOD)));
        System.out.println("inverse of 3 mod 7 = " + powMod(3, 7 - 2, 7));
        System.out.println("inverse of 2 mod p = " + inverse(2) + ", check: " + 2 * inverse(2) % MOD);

        // nCr mod p from factorials and inverse factorials.
        int n = 100_000;
        long[] fact = new long[n + 1], invFact = new long[n + 1];
        fact[0] = 1;
        for (int i = 1; i <= n; i++) fact[i] = fact[i - 1] * i % MOD;
        invFact[n] = inverse(fact[n]);
        for (int i = n; i > 0; i--) invFact[i - 1] = invFact[i] * i % MOD;
        long c40_5 = fact[40] * invFact[5] % MOD * invFact[35] % MOD;
        long cBig = fact[n] * invFact[500] % MOD * invFact[n - 500] % MOD;
        BigInteger exact = BigInteger.ONE;
        for (int i = 0; i < 500; i++) exact = exact.multiply(BigInteger.valueOf(n - i)).divide(BigInteger.valueOf(i + 1));
        System.out.println("halts: C(40, 5) = " + c40_5);
        System.out.println("C(100000, 500) mod p = " + cBig + ", exact value mod p = " + exact.mod(BigInteger.valueOf(MOD)));

        // Trailing zeros of 100!: count the factors 5 (Legendre's formula).
        int zeros = 0;
        for (long p5 = 5; p5 <= 100; p5 *= 5) zeros += 100 / p5;
        BigInteger f100 = BigInteger.ONE;
        for (int i = 2; i <= 100; i++) f100 = f100.multiply(BigInteger.valueOf(i));
        String digits = f100.toString();
        int counted = digits.length() - digits.replaceAll("0+$", "").length();
        System.out.println("trailing zeros of 100!: " + zeros + " by formula, " + counted + " by counting " + digits.length() + " digits");

        // The sieve: primes below 10^6.
        int limit = 1_000_000;
        boolean[] composite = new boolean[limit];
        for (int p = 2; (long) p * p < limit; p++)
            if (!composite[p]) for (int m = p * p; m < limit; m += p) composite[m] = true;
        int primes = 0;
        for (int k = 2; k < limit; k++) if (!composite[k]) primes++;
        System.out.println("primes below 10^6: " + primes);
    }
}
