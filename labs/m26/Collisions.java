import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Random;
import java.util.Set;

// Lab M26 · How often does a polynomial rolling hash lie? A random DNA string of 100 000 letters
// (fixed seed) has 99 991 windows of ten letters. For each modulus below, every window gets the
// hash (c0 * B^9 + c1 * B^8 + ... + c9) mod M, rolled in O(1) per step, and a "hash only"
// version of Repeated DNA Sequences reports a window the second time its HASH appears. The
// exact answer comes from comparing the windows themselves. Before running, estimate the number
// of colliding pairs with the birthday bound: about D * D / (2 * M) for D distinct windows.
public class Collisions {
    static final long B = 131;

    public static void main(String[] args) {
        int n = 100_000, len = 10;
        Random rnd = new Random(187);
        StringBuilder sb = new StringBuilder(n);
        for (int i = 0; i < n; i++) sb.append("ACGT".charAt(rnd.nextInt(4)));
        String s = sb.toString();

        // The exact answer: count every window by its text.
        Map<String, Integer> exact = new HashMap<>();
        for (int i = 0; i + len <= n; i++) exact.merge(s.substring(i, i + len), 1, Integer::sum);
        int distinct = exact.size();
        long repeated = exact.values().stream().filter(c -> c >= 2).count();
        System.out.printf("windows %d, distinct %d, repeated (the true answer) %d%n", n - len + 1, distinct, repeated);

        long[] moduli = {10_007L, 1_000_003L, 1_000_000_007L};
        for (long m : moduli) report("M = " + m, s, len, new long[]{m}, distinct, repeated, exact);
        report("M1 = 1000000007 and M2 = 998244353", s, len, new long[]{1_000_000_007L, 998_244_353L}, distinct, repeated, exact);
    }

    // Rolls one hash per modulus over every window; returns nothing, prints one line.
    static void report(String name, String s, int len, long[] mods, int distinct, long repeated, Map<String, Integer> exact) {
        int n = s.length(), k = mods.length;
        long[] h = new long[k], top = new long[k];         // top = B^(len - 1) mod m
        for (int j = 0; j < k; j++) {
            top[j] = 1;
            for (int t = 1; t < len; t++) top[j] = top[j] * B % mods[j];
        }
        Map<String, Integer> byHash = new HashMap<>();      // the hash (all moduli) -> times seen
        Set<String> textsPerHash = new HashSet<>();         // (hash, text) pairs, to find shared hashes
        Map<String, Integer> textsOfHash = new HashMap<>();
        Set<String> reported = new HashSet<>();
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < k; j++) {
                if (i >= len) h[j] = Math.floorMod(h[j] - s.charAt(i - len) * top[j], mods[j]);   // drop the old letter
                h[j] = (h[j] * B + s.charAt(i)) % mods[j];                                       // shift, add the new one
            }
            if (i < len - 1) continue;
            String key = k == 1 ? Long.toString(h[0]) : h[0] + ":" + h[1];
            String text = s.substring(i - len + 1, i + 1);
            if (textsPerHash.add(key + "/" + text)) textsOfHash.merge(key, 1, Integer::sum);
            if (byHash.merge(key, 1, Integer::sum) == 2) reported.add(text);
        }
        long shared = textsOfHash.values().stream().filter(c -> c >= 2).count();
        long falseReports = reported.stream().filter(t -> exact.get(t) < 2).count();
        long missed = repeated - reported.stream().filter(t -> exact.get(t) >= 2).count();
        double modulus = 1;
        for (long m : mods) modulus *= m;
        System.out.printf("%-36s hash values %6d, shared by different windows %5d (estimate %.4g), false reports %5d, missed %d%n",
                name, textsOfHash.size(), shared, (double) distinct * distinct / (2 * modulus), falseReports, missed);
    }
}
