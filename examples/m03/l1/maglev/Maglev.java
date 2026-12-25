// Maglev.java: Maglev consistent hashing (Eisenbud et al., NSDI 2016, section 3.4) next to modulo hashing.
// Run: java Maglev.java
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.StringJoiner;

public class Maglev {

    // Builds the lookup table: entry j names the backend that owns slot j (M must be prime).
    static int[] table(List<String> backends, int m) throws Exception {
        int n = backends.size();
        int[] offset = new int[n], skip = new int[n], next = new int[n];
        for (int i = 0; i < n; i++) {
            long[] h = hashes(backends.get(i));
            offset[i] = (int) Math.floorMod(h[0], (long) m);
            skip[i] = (int) Math.floorMod(h[1], (long) (m - 1)) + 1;   // 1 … M-1, so every slot is visited
        }
        int[] entry = new int[m];
        Arrays.fill(entry, -1);
        int filled = 0;
        while (true) {
            for (int i = 0; i < n; i++) {                              // backends take turns
                int c = (int) ((offset[i] + (long) next[i] * skip[i]) % m);
                while (entry[c] >= 0) {                                // slot taken: try the next preference
                    next[i]++;
                    c = (int) ((offset[i] + (long) next[i] * skip[i]) % m);
                }
                entry[c] = i;
                next[i]++;
                if (++filled == m) return entry;
            }
        }
    }

    // Two independent 64-bit hashes of a backend name (the paper only asks for two different hashes).
    static long[] hashes(String name) throws Exception {
        byte[] d = MessageDigest.getInstance("SHA-256").digest(name.getBytes(StandardCharsets.UTF_8));
        long a = 0, b = 0;
        for (int k = 0; k < 8; k++) {
            a = (a << 8) | (d[k] & 0xff);
            b = (b << 8) | (d[k + 8] & 0xff);
        }
        return new long[] {a, b};
    }

    // Hash of a connection's key (in a real L4 balancer: source and destination address and port).
    static long keyHash(String key) {
        long h = 0xcbf29ce484222325L;                                  // FNV-1a 64 …
        for (byte x : key.getBytes(StandardCharsets.UTF_8)) h = (h ^ (x & 0xff)) * 0x100000001b3L;
        h ^= h >>> 33; h *= 0xff51afd7ed558ccdL; h ^= h >>> 33;        // … plus a finaliser to spread the bits
        return h;
    }

    public static void main(String[] args) throws Exception {
        // 1. A small table you can read: M = 13 slots, three backends, as in the paper's example.
        List<String> three = List.of("b0", "b1", "b2");
        int[] small = table(three, 13);
        StringJoiner row = new StringJoiner(" ");
        for (int owner : small) row.add(three.get(owner));
        System.out.println("M = 13, backends b0 b1 b2. Slot owners 0..12:");
        System.out.println("  " + row);

        // 2. Production size: M = 65,537 (the size Envoy uses), four backends, 200,000 connections.
        int m = 65_537;
        List<String> four = List.of("lb-mum-a", "lb-mum-b", "lb-mum-c", "lb-mum-d");
        int[] before = table(four, m);
        int[] count = new int[four.size()];
        for (int owner : before) count[owner]++;
        System.out.printf("%nM = 65,537, four backends: slots per backend %s%n", Arrays.toString(count));

        List<String> three2 = new ArrayList<>(four);
        three2.remove("lb-mum-c");                                     // lb-mum-c fails
        int[] after = table(three2, m);
        int changed = 0;
        for (int j = 0; j < m; j++) if (!four.get(before[j]).equals(three2.get(after[j]))) changed++;
        System.out.printf("lb-mum-c removed: %,d slots change owner (its own %,d plus %d others)%n",
                changed, count[2], changed - count[2]);

        List<String> five = new ArrayList<>(four);
        five.add("lb-mum-e");                                          // a fifth balancer joins
        int[] grown = table(five, m);
        int taken = 0, shuffled = 0;
        for (int j = 0; j < m; j++) {
            String was = four.get(before[j]), now = five.get(grown[j]);
            if (now.equals("lb-mum-e")) taken++;
            else if (!was.equals(now)) shuffled++;
        }
        System.out.printf("lb-mum-e added: it takes %,d slots; %d other slots change owner%n", taken, shuffled);

        int keys = 200_000, movedMaglev = 0, movedModulo = 0;
        for (int k = 0; k < keys; k++) {
            long h = keyHash("conn:" + k);
            int slot = (int) Math.floorMod(h, (long) m);
            if (!four.get(before[slot]).equals(three2.get(after[slot]))) movedMaglev++;
            String modWas = four.get((int) Math.floorMod(h, 4L)), modNow = three2.get((int) Math.floorMod(h, 3L));
            if (!modWas.equals(modNow)) movedModulo++;
        }
        System.out.printf("%,d connections after lb-mum-c fails: Maglev moves %.1f%%, hash mod N moves %.1f%%%n",
                keys, 100.0 * movedMaglev / keys, 100.0 * movedModulo / keys);
    }
}
