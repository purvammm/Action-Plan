// M2 lab: the same program as practice/examples/m02-l6/ReadTiming.java (lesson 2.6).
import java.io.*;
import java.util.*;

// Lesson 2.6 · timing three ways to read one million numbers (about 10 MB of text, generated in
// memory from a fixed seed): Scanner, BufferedReader with StringTokenizer, and a byte-buffer
// reader. All three must produce the same sum. Optional argument: how many numbers.
// Run: java --source 21 ReadTiming.java            or  java --source 21 ReadTiming.java 200000
public class ReadTiming {
    static byte[] makeInput(int n) {
        Random rnd = new Random(42);
        StringBuilder sb = new StringBuilder().append(n).append('\n');
        for (int i = 0; i < n; i++) sb.append(rnd.nextInt(1_000_000_001)).append(i % 10 == 9 ? '\n' : ' ');
        return sb.toString().getBytes();
    }

    static long withScanner(InputStream in) {
        Scanner sc = new Scanner(in);
        int n = sc.nextInt();
        long sum = 0;
        for (int i = 0; i < n; i++) sum += sc.nextInt();
        return sum;
    }

    static long withTokenizer(InputStream in) throws IOException {
        BufferedReader br = new BufferedReader(new InputStreamReader(in), 1 << 16);
        StringTokenizer st = new StringTokenizer(br.readLine());
        int n = Integer.parseInt(st.nextToken());
        long sum = 0;
        for (int i = 0; i < n; i++) {
            while (!st.hasMoreTokens()) st = new StringTokenizer(br.readLine());
            sum += Integer.parseInt(st.nextToken());
        }
        return sum;
    }

    static long withBytes(InputStream in) throws IOException {
        byte[] buf = new byte[1 << 16];
        int len = 0, pos = 0, c;
        long sum = 0, x = 0;
        boolean inNumber = false;
        int seen = -1, n = 0;                        // the first number is n itself
        while (true) {
            if (pos == len) { len = in.read(buf, 0, buf.length); pos = 0; if (len <= 0) break; }
            c = buf[pos++];
            if (c >= '0' && c <= '9') { x = x * 10 + (c - '0'); inNumber = true; }
            else if (inNumber) {
                if (seen < 0) n = (int) x; else sum += x;
                seen++; x = 0; inNumber = false;
                if (seen == n) break;
            }
        }
        if (inNumber && seen < n) sum += x;
        return sum;
    }

    public static void main(String[] args) throws IOException {
        int n = args.length > 0 ? Integer.parseInt(args[0]) : 1_000_000;
        byte[] input = makeInput(n);
        System.out.println(n + " numbers, " + input.length + " bytes of input");
        String[] names = {"Scanner", "BufferedReader + StringTokenizer", "byte-buffer reader"};
        for (int k = 0; k < 3; k++) {
            long t0 = System.nanoTime();
            InputStream in = new ByteArrayInputStream(input);
            long sum = k == 0 ? withScanner(in) : k == 1 ? withTokenizer(in) : withBytes(in);
            long ms = (System.nanoTime() - t0) / 1_000_000;
            System.out.println(String.format(Locale.ROOT, "%-33s %5d ms   sum %d", names[k], ms, sum));
        }
    }
}
