public class FastPower {
    static final long MOD = 1_000_000_007;
    static long calls;

    // powMod(base, e) returns base^e mod MOD for e >= 0, with one recursive call on e / 2.
    static long powMod(long base, long e) {
        calls++;
        if (e == 0) return 1;
        long half = powMod(base, e / 2);                   // solved once ...
        long result = half * half % MOD;                   // ... used twice; both factors < 2^30, so no overflow
        return e % 2 == 0 ? result : result * base % MOD;
    }

    // The same recurrence with the half solved twice: T(e) = 2T(e / 2) + O(1), which is O(e).
    static long powModTwice(long base, long e) {
        calls++;
        if (e == 0) return 1;
        long result = powModTwice(base, e / 2) * powModTwice(base, e / 2) % MOD;
        return e % 2 == 0 ? result : result * base % MOD;
    }

    static long slow(long base, long e) {                  // e multiplications
        long result = 1;
        for (long i = 0; i < e; i++) result = result * base % MOD;
        return result;
    }

    public static void main(String[] args) {
        // A passenger picks one of 6 classes for each of 365 daily journeys: 6^365 choices.
        calls = 0;
        long fast = powMod(6, 365);
        System.out.println("6^365 mod 10^9 + 7 = " + fast + " in " + calls + " calls");
        System.out.println("365 multiplications give " + slow(6, 365));
        calls = 0;
        powMod(6, 1_000_000);
        long once = calls;
        calls = 0;
        powModTwice(6, 1_000_000);
        System.out.println("e = 1000000: half solved once, " + once + " calls; solved twice, " + calls + " calls");
    }
}
