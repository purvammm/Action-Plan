// StringsAndIo.java · strings and input on JDK 21: == against equals, char arithmetic, printing a
// char[], split, Scanner's nextInt then nextLine, the bytes allocated by += in a loop against a
// StringBuilder, what substring copies, and the time to read a million numbers three ways.
// Questions: java-string-equality, java-char-arithmetic, java-string-building, java-substring-cost,
// java-split-scanner, java-fast-io.
// Run: java --source 21 StringsAndIo.java          (lines starting with [timing] vary)
import java.io.*;
import java.lang.management.ManagementFactory;
import java.nio.charset.StandardCharsets;
import java.util.*;

public class StringsAndIo {
    static final com.sun.management.ThreadMXBean MX = (com.sun.management.ThreadMXBean) ManagementFactory.getThreadMXBean();
    static long alloc() { return MX.getCurrentThreadAllocatedBytes(); }
    static Object keep;

    public static void main(String[] args) throws IOException {
        String code = "PUNE";
        String joined = "PU" + "NE";                         // a compile-time constant: the same interned object
        String part = "PU";
        String built = part + "NE";                          // built at run time: a new object
        String read = new String("PUNE");
        System.out.println("\"PUNE\" == \"PU\" + \"NE\": " + (code == joined) + "; == part + \"NE\": " + (code == built) + "; == new String(\"PUNE\"): " + (code == read)
            + "; equals: " + code.equals(built) + "; == built.intern(): " + (code == built.intern()));

        System.out.println("'a' + 'b' = " + ('a' + 'b') + "; \"\" + 'a' + 'b' = " + ("" + 'a' + 'b') + "; 'a' + 'b' + \"\" = " + ('a' + 'b' + "") + "; (char) ('a' + 2) = " + (char) ('a' + 2)
            + "; '7' - '0' = " + ('7' - '0') + "; 'z' - 'a' = " + ('z' - 'a'));
        char ch = 'a';
        ch += 1;                                              // compound assignment narrows back to char
        ch++;
        System.out.println("char ch = 'a'; ch += 1; ch++ gives " + ch + "; Character.getNumericValue('7') = " + Character.getNumericValue('7') + ", (int) '7' = " + (int) '7');
        char[] letters = {'r', 'a', 'i', 'l'};
        Arrays.sort(letters);
        System.out.println("sorted char[] as a key: new String(chars) = " + new String(letters) + ", String.valueOf(chars) = " + String.valueOf(letters)
            + "; chars.toString() starts with \"[C@\": " + letters.toString().startsWith("[C@"));

        // split.
        System.out.println("\"a.b.c\".split(\".\") has " + "a.b.c".split(".").length + " parts; split(\"\\\\.\") gives " + Arrays.toString("a.b.c".split("\\."))
            + "; \" 12  7 \".split(\" \") = " + Arrays.toString(" 12  7 ".split(" ")) + "; trim().split(\"\\\\s+\") = " + Arrays.toString(" 12  7 ".trim().split("\\s+"))
            + "; \"a,b,,\".split(\",\") = " + Arrays.toString("a,b,,".split(",")) + "; split(\",\", -1) = " + Arrays.toString("a,b,,".split(",", -1)));

        // Scanner: nextInt leaves the end of the line behind.
        Scanner sc = new Scanner("3\nNew Delhi\n");
        int n = sc.nextInt();
        String rest = sc.nextLine(), name = sc.nextLine();
        System.out.println("Scanner on \"3\\nNew Delhi\\n\": nextInt() = " + n + ", then nextLine() = \"" + rest + "\", then nextLine() = \"" + name + "\"");

        // Building a 20 000-character string.
        int len = 20_000;
        long a0 = alloc();
        String s = "";
        for (int i = 0; i < len; i++) s += 'x';
        long a1 = alloc();
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < len; i++) sb.append('x');
        String t = sb.toString();
        long a2 = alloc();
        System.out.printf("20 000 chars: s += 'x' allocates %.1f MB (about n^2 / 2 = %.1f MB of characters); StringBuilder allocates %.3f MB; equal: %b%n",
            (a1 - a0) / 1e6, len * (double) len / 2 / 1e6, (a2 - a1) / 1e6, s.equals(t));
        int capBefore = sb.capacity();
        sb.setLength(0);
        System.out.println("StringBuilder after 20 000 appends: capacity " + capBefore + "; after setLength(0): length " + sb.length() + ", capacity " + sb.capacity());
        long a3 = alloc();
        StringBuilder front = new StringBuilder();
        for (int i = 0; i < len; i++) front.insert(0, 'x');
        long a4 = alloc();
        System.out.printf("20 000 insert(0, 'x') calls allocate %.3f MB (insert shifts the characters in place, O(n) each)%n", (a4 - a3) / 1e6);

        String p1 = "a".repeat(100_000), p2 = "b".repeat(100_000), p3 = "c".repeat(100_000), p4 = "d".repeat(100_000);
        long[] oneExpr = new long[2], steps = new long[2];
        for (int round = 0; round < 2; round++) {             // the first round also pays for setting up the call sites
            long c0 = alloc();
            keep = concatOnce(p1, p2, p3, p4);
            long c1 = alloc();
            keep = concatSteps(p1, p2, p3, p4);
            long c2 = alloc();
            oneExpr[round] = c1 - c0; steps[round] = c2 - c1;
        }
        System.out.printf("four 100 000-char strings: one expression p1 + p2 + p3 + p4 allocates %.1f KB; four += steps allocate %.1f KB%n", oneExpr[1] / 1e3, steps[1] / 1e3);

        // substring copies its characters.
        String big = "x".repeat(1_000_000);
        long b0 = alloc();
        keep = big.substring(0, 500_000);
        long b1 = alloc();
        long total = 0;
        String w = "abcdefghij".repeat(100);
        long b2 = alloc();
        for (int i = 0; i < w.length(); i++) for (int j = i + 1; j <= w.length(); j++) total += w.substring(i, j).length();
        long b3 = alloc();
        System.out.printf("substring(0, 500 000) allocates %.1f KB; every substring of a 1000-char string allocates %.1f MB (%d characters copied)%n",
            (b1 - b0) / 1e3, (b3 - b2) / 1e6, total);
        String train = "Train \uD83D\uDE86";                   // a train emoji, outside the Basic Multilingual Plane
        System.out.println("\"Train \" + one emoji: length() " + train.length() + ", codePointCount " + train.codePointCount(0, train.length()) + ", charAt(6) is a high surrogate: " + Character.isHighSurrogate(train.charAt(6)));
        System.out.println("\"Bhopal Junction\".regionMatches(0, \"Bhopal\", 0, 6): " + "Bhopal Junction".regionMatches(0, "Bhopal", 0, 6) + "; regionMatches(7, \"Junction\", 0, 8): " + "Bhopal Junction".regionMatches(7, "Junction", 0, 8));
        System.out.println("hash of a new string is computed on first use: \"" + "Agra".hashCode() + "\" for \"Agra\"; s.length() and s.charAt(i) are O(1): " + "Agra".charAt(2));

        // Reading 10^6 numbers.
        StringBuilder in = new StringBuilder();
        Random rnd = new Random(1);
        for (int i = 0; i < 1_000_000; i++) in.append(rnd.nextInt(1_000_000_000)).append(i % 10 == 9 ? '\n' : ' ');
        byte[] data = in.toString().getBytes(StandardCharsets.US_ASCII);
        long r1 = 0, r2 = 0, r3 = 0;
        long[] best = {Long.MAX_VALUE, Long.MAX_VALUE, Long.MAX_VALUE};
        for (int round = 0; round < 3; round++) {
            long t0 = System.nanoTime(); r1 = scanner(data); long t1 = System.nanoTime(); r2 = tokenizer(data); long t2 = System.nanoTime(); r3 = bytes(data); long t3 = System.nanoTime();
            best[0] = Math.min(best[0], t1 - t0); best[1] = Math.min(best[1], t2 - t1); best[2] = Math.min(best[2], t3 - t2);
        }
        System.out.println("10^6 numbers read the same way by all three readers: " + (r1 == r2 && r2 == r3));
        System.out.printf("[timing] best of 3: Scanner %.0f ms, BufferedReader + StringTokenizer %.0f ms, byte reader %.0f ms%n", best[0] / 1e6, best[1] / 1e6, best[2] / 1e6);

        // Writing 10^5 lines to a file through a stream set up like System.out (128-byte buffer, autoflush).
        File tmp = File.createTempFile("lines", ".txt");
        tmp.deleteOnExit();
        long best1 = Long.MAX_VALUE, best2 = Long.MAX_VALUE;
        for (int round = 0; round < 3; round++) {
            long w0 = System.nanoTime();
            try (PrintStream ps = new PrintStream(new BufferedOutputStream(new FileOutputStream(tmp), 128), true)) { for (int i = 0; i < 100_000; i++) ps.println(i); }
            long w1 = System.nanoTime();
            StringBuilder out = new StringBuilder();
            for (int i = 0; i < 100_000; i++) out.append(i).append('\n');
            try (PrintStream ps = new PrintStream(new BufferedOutputStream(new FileOutputStream(tmp), 128), true)) { ps.print(out); }
            long w2 = System.nanoTime();
            best1 = Math.min(best1, w1 - w0); best2 = Math.min(best2, w2 - w1);
        }
        System.out.printf("[timing] 10^5 lines to a file, best of 3: println per line %.0f ms, one StringBuilder printed once %.0f ms%n", best1 / 1e6, best2 / 1e6);
    }
    static String concatOnce(String a, String b, String c, String d) { return a + b + c + d; }
    static String concatSteps(String a, String b, String c, String d) { String s = a; s += b; s += c; s += d; return s; }
    static long scanner(byte[] d) { Scanner s = new Scanner(new ByteArrayInputStream(d)); long sum = 0; for (int i = 0; i < 1_000_000; i++) sum += s.nextInt(); return sum; }
    static long tokenizer(byte[] d) throws IOException {
        BufferedReader br = new BufferedReader(new InputStreamReader(new ByteArrayInputStream(d)));
        long sum = 0; StringTokenizer st = new StringTokenizer("");
        for (int i = 0; i < 1_000_000; i++) { while (!st.hasMoreTokens()) st = new StringTokenizer(br.readLine()); sum += Integer.parseInt(st.nextToken()); }
        return sum;
    }
    static long bytes(byte[] d) throws IOException {
        InputStream inp = new ByteArrayInputStream(d);       // System.in in a real program
        byte[] buf = new byte[1 << 16];
        int len = 0, ptr = 0;
        long sum = 0;
        for (int i = 0; i < 1_000_000; i++) {
            int c;
            do { if (ptr == len) { len = inp.read(buf, 0, buf.length); ptr = 0; } c = buf[ptr++]; } while (c <= ' ');
            boolean neg = c == '-';
            if (neg) { if (ptr == len) { len = inp.read(buf, 0, buf.length); ptr = 0; } c = buf[ptr++]; }
            int v = 0;
            while (c >= '0' && c <= '9') { v = v * 10 + (c - '0'); if (ptr == len) { len = inp.read(buf, 0, buf.length); ptr = 0; if (len <= 0) break; } c = buf[ptr++]; }
            sum += neg ? -v : v;
        }
        return sum;
    }
}
