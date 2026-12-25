// HashCollisions.java: how often "hash the long URL and keep a few characters" collides, measured and
// compared with the birthday estimate, then projected to SangamLink's five-year volume.
// Run: java HashCollisions.java   (Java 25)
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;

public class HashCollisions {
    public static void main(String[] args) throws Exception {
        int n = 2_000_000;                                   // distinct long URLs
        long space = 916_132_832L;                           // 62^5: five base62 characters, small enough to see collisions
        MessageDigest sha = MessageDigest.getInstance("SHA-256");

        long[] codes = new long[n];
        for (int i = 0; i < n; i++) {
            byte[] d = sha.digest(("https://shop.sangam.example/item/" + i + "?utm_source=whatsapp").getBytes(StandardCharsets.UTF_8));
            codes[i] = Long.remainderUnsigned(ByteBuffer.wrap(d).getLong(), space);   // first 8 bytes, folded into the space
        }
        Arrays.sort(codes);
        long collisions = 0;                                 // inserts whose code was already taken
        for (int i = 1; i < n; i++) if (codes[i] == codes[i - 1]) collisions++;

        // Birthday estimate: expected distinct codes = M (1 - e^(-N/M)), so collisions = N - that, about N^2 / 2M.
        double expected = n + space * Math.expm1(-(double) n / space);
        System.out.printf("%,d URLs hashed into %,d codes (5 characters)%n", n, space);
        System.out.printf("measured collisions: %,d   birthday estimate: %,.0f   (about N^2 / 2M)%n", collisions, expected);
        System.out.printf("so 1 insert in %,.0f needs a retry, and every insert needs a uniqueness check%n%n", (double) n / collisions);

        double links = 6e9;                                  // SangamLink after five years
        double m7 = Math.pow(62, 7), m6 = Math.pow(62, 6);
        System.out.printf("SangamLink after five years (%,.0f links):%n", links);
        System.out.printf("  7 characters: %,.0f colliding inserts expected; the next insert collides with p = %.2f%%%n",
                links * links / (2 * m7), links / m7 * 100);
        System.out.printf("  6 characters: the next insert collides with p = %.1f%%, so retries become routine%n", links / m6 * 100);

        byte[] a = sha.digest("https://blog.sangam.example/pune-misal".getBytes(StandardCharsets.UTF_8));
        byte[] b = sha.digest("https://blog.sangam.example/pune-misal".getBytes(StandardCharsets.UTF_8));
        System.out.printf("%nThe same URL from two users hashes to the same code: %b (add the owner id to the input to separate them)%n",
                Arrays.equals(a, b));
    }
}
