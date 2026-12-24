import java.util.ArrayList;
import java.util.List;

// Lesson 26.2 · Number theory and geometry essentials. Keep every value small (reduce mod m after
// each + and *), never divide under a modulus (multiply by an inverse), and stay in integers.
class NumberTheoryTemplates {
    static final long MOD = 1_000_000_007L;          // what varies: the modulus (998244353 is also prime)

    // Euclid: gcd(a, b) = gcd(b, a mod b); O(log min(a, b)) steps.
    static long gcd(long a, long b) {
        while (b != 0) {
            long t = a % b;
            a = b;
            b = t;
        }
        return Math.abs(a);
    }

    static long lcm(long a, long b) {
        return a / gcd(a, b) * b;                      // divide first; the result may still overflow
    }

    // Invariant: result * base^e == a^E (mod m); e halves each round, so O(log E) multiplications.
    // m must be below about 3.03e9 so that (m - 1)^2 fits in a long.
    static long powMod(long a, long e, long m) {
        long result = 1 % m, base = Math.floorMod(a, m);
        while (e > 0) {
            if ((e & 1) == 1) result = result * base % m;
            base = base * base % m;
            e >>= 1;
        }
        return result;
    }

    // Fermat's little theorem: for a prime p and a % p != 0, a^(p - 2) * a == 1 (mod p).
    static long inverse(long a, long p) {
        return powMod(a, p - 2, p);
    }

    // nCr mod a prime p > n: O(n) to build, then O(1) per query.
    static final class Binomial {
        final long[] fact, invFact;
        final long p;

        Binomial(int n, long p) {
            this.p = p;
            fact = new long[n + 1];
            invFact = new long[n + 1];
            fact[0] = 1;
            for (int i = 1; i <= n; i++) fact[i] = fact[i - 1] * i % p;
            invFact[n] = inverse(fact[n], p);            // one exponentiation for all of them
            for (int i = n; i > 0; i--) invFact[i - 1] = invFact[i] * i % p;
        }

        long choose(int n, int r) {
            if (r < 0 || r > n) return 0;
            return fact[n] * invFact[r] % p * invFact[n - r] % p;
        }
    }

    // Sieve of Eratosthenes: every composite below n is crossed out by its smallest prime factor q,
    // starting at q * q. O(n log log n) time, n booleans of memory.
    static List<Integer> primesBelow(int n) {
        boolean[] composite = new boolean[Math.max(n, 0)];
        for (int p = 2; (long) p * p < n; p++) {       // long: p * p must not overflow
            if (composite[p]) continue;
            for (int m = p * p; m < n; m += p) composite[m] = true;
        }
        List<Integer> primes = new ArrayList<>();
        for (int p = 2; p < n; p++) if (!composite[p]) primes.add(p);
        return primes;
    }

    // Trailing zeros of n!: the number of factors 5 (Legendre): n/5 + n/25 + n/125 + ...
    static long trailingZeros(long n) {
        long zeros = 0;
        for (long q = n / 5; q > 0; q /= 5) zeros += q;
        return zeros;
    }

    // Orientation of a -> b -> c: > 0 left turn (counter-clockwise), < 0 right turn, 0 collinear.
    // Coordinates up to 1e9 give terms up to 4e18: long, not int, and never double.
    static long cross(long ax, long ay, long bx, long by, long cx, long cy) {
        return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    }

    // Compare distances by their squares: exact, no square root, no rounding.
    static long dist2(long ax, long ay, long bx, long by) {
        long dx = ax - bx, dy = ay - by;
        return dx * dx + dy * dy;
    }
}
