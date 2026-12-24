public class TrModulo2 {
    public static void main(String[] args) {
        final long MOD = 1_000_000_007L;
        // Prefix counts kept modulo MOD: the later one has wrapped round and is now smaller.
        long before = 999_999_999L, after = 5L;
        System.out.println((after - before) % MOD);
        System.out.println(Math.floorMod(after - before, MOD));
        System.out.println((after - before + MOD) % MOD);
    }
}
