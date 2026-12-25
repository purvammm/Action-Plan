// CodeRanges.java: SangamLink short codes from pre-allocated counter ranges, base62-encoded, plus a keyed
// permutation so that neighbouring counter values do not produce neighbouring codes.
// Run: java CodeRanges.java   (Java 25)
import java.nio.ByteBuffer;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

public class CodeRanges {
    static final String ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
    static final int LENGTH = 7;
    static final long SPACE = pow(62, LENGTH);                 // 3,521,614,606,208 possible codes

    static long pow(long b, int e) { long r = 1; for (int i = 0; i < e; i++) r *= b; return r; }

    static String encode(long n) {                             // fixed width: always 7 characters
        char[] c = new char[LENGTH];
        for (int i = LENGTH - 1; i >= 0; i--) { c[i] = ALPHABET.charAt((int) (n % 62)); n /= 62; }
        return new String(c);
    }

    static long decode(String s) { long n = 0; for (char ch : s.toCharArray()) n = n * 62 + ALPHABET.indexOf(ch); return n; }

    // The allocator. In production it is one row in PostgreSQL:
    //   UPDATE code_ranges SET next_value = next_value + 1000 WHERE name = 'links' RETURNING next_value - 1000;
    static final AtomicLong nextValue = new AtomicLong(0), blocks = new AtomicLong();
    static long drawBlock(int size) { blocks.incrementAndGet(); return nextValue.getAndAdd(size); }

    // One pod: hands out values from its own block with no coordination, and draws a new block when it runs out.
    // crashAt > 0 simulates a restart: the unused rest of the current block is simply never used.
    static long[] pod(int count, int blockSize, int crashAt) {
        long[] out = new long[count];
        long next = drawBlock(blockSize), end = next + blockSize;
        for (int i = 0; i < count; i++) {
            if (i == crashAt || next == end) { next = drawBlock(blockSize); end = next + blockSize; }
            out[i] = next++;
        }
        return out;
    }

    // A keyed permutation of [0, 62^7): a 4-round Feistel network on 42 bits (HMAC-SHA256 as the round
    // function), with "cycle walking" to stay below 62^7. Different values always give different codes.
    static final byte[] DEMO_KEY = "sangamlink-demo-key-keep-real-keys-in-a-vault".getBytes();
    static final ThreadLocal<Mac> MAC = ThreadLocal.withInitial(() -> {
        try { Mac m = Mac.getInstance("HmacSHA256"); m.init(new SecretKeySpec(DEMO_KEY, "HmacSHA256")); return m; }
        catch (Exception e) { throw new IllegalStateException(e); }
    });
    static long round(long half, int r) {
        byte[] h = MAC.get().doFinal(ByteBuffer.allocate(12).putInt(r).putLong(half).array());
        return ((h[0] & 0xffL) << 16 | (h[1] & 0xffL) << 8 | (h[2] & 0xffL)) & 0x1FFFFF;   // 21 bits
    }
    static long feistel(long x, boolean inverse) {
        long l = x >>> 21, r = x & 0x1FFFFF;
        for (int i = 0; i < 4; i++) {
            if (!inverse) { long t = r; r = l ^ round(r, i); l = t; }
            else { long t = l; l = r ^ round(l, 3 - i); r = t; }
        }
        return l << 21 | r;
    }
    static long permute(long x) { do x = feistel(x, false); while (x >= SPACE); return x; }   // about 1.25 rounds of walking
    static long unpermute(long y) { do y = feistel(y, true); while (y >= SPACE); return y; }

    public static void main(String[] args) throws Exception {
        long six = pow(62, 6), perYear = 1_200_000_000L;        // 100 million links a month
        System.out.printf("Base62 capacity: 6 characters = %,d codes, 7 characters = %,d codes%n", six, SPACE);
        System.out.printf("At 1.2 billion links a year: 6 characters last %.0f years, 7 characters %,.0f years%n", (double) six / perYear, (double) SPACE / perYear);
        long fiveYears = 5 * perYear;
        System.out.printf("After five years (%,d links) a random code is a real link: 1 in %.1f (6 chars), 1 in %.0f (7 chars)%n%n",
                fiveYears, (double) six / fiveYears, (double) SPACE / fiveYears);

        // Four pods (A-D) make 250,000 codes each from 1,000-value blocks; pod D restarts once mid-block.
        List<long[]> made = new ArrayList<>();
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<long[]>> pods = new ArrayList<>();
            for (int p = 0; p < 4; p++) { int crash = p == 3 ? 100_400 : -1; pods.add(pool.submit(() -> pod(250_000, 1_000, crash))); }
            for (Future<long[]> f : pods) made.add(f.get());
        }
        Set<Long> unique = new HashSet<>();
        made.forEach(vals -> Arrays.stream(vals).forEach(unique::add));
        long issued = nextValue.get();
        System.out.printf("4 pods made 1,000,000 codes: %,d blocks drawn, %,d distinct codes, %,d duplicates%n",
                blocks.get(), unique.size(), 1_000_000 - unique.size());
        System.out.printf("Values handed out: %,d; never used: %,d (600 lost in pod D's restart, 400 left in its open block)%n%n",
                issued, issued - unique.size());

        long[] n = {1_000, 1_001, 1_002};                      // three neighbouring counter values
        System.out.println("Plain counter codes give the order away: " + encode(n[0]) + " " + encode(n[1]) + " " + encode(n[2]));
        System.out.println("The same values, permuted:               " + encode(permute(n[0])) + " " + encode(permute(n[1])) + " " + encode(permute(n[2])));
        System.out.println("Decoded and un-permuted again:           " + unpermute(decode(encode(permute(n[0])))) + " "
                + unpermute(decode(encode(permute(n[1])))) + " " + unpermute(decode(encode(permute(n[2])))));

        Set<String> codes = new HashSet<>();
        int roundTrips = 0;
        for (long v = 0; v < 200_000; v++) {
            String c = encode(permute(v));
            codes.add(c);
            if (unpermute(decode(c)) == v && c.length() == LENGTH) roundTrips++;
        }
        System.out.printf("Permutation check on 200,000 values: %,d distinct codes, %,d round trips%n", codes.size(), roundTrips);
    }
}
