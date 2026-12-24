import java.io.*;

// The Java toolbox's fast template for very large inputs: a byte-buffer reader that parses
// numbers itself (no String per token), and a PrintWriter over a buffered stream, flushed once.
// Same task as ../tokenizer/Main.java, so either file can replace the other: n counts (they may be
// negative here, for example corrections), q queries "l r", one answer per line.
// Run: java --source 21 Main.java < input.txt
public class Main {
    static final class FastReader {
        private final InputStream in;
        private final byte[] buf = new byte[1 << 16];
        private int len = 0, pos = 0;
        FastReader(InputStream in) { this.in = in; }

        private int read() throws IOException {
            if (pos == len) {
                len = in.read(buf, 0, buf.length);
                pos = 0;
                if (len <= 0) return -1;              // end of input
            }
            return buf[pos++];
        }
        long nextLong() throws IOException {
            int c = read();
            while (c != -1 && c <= ' ') c = read();   // skip spaces and line breaks
            if (c == -1) throw new EOFException();
            boolean negative = c == '-';
            if (negative) c = read();
            long x = 0;
            while (c >= '0' && c <= '9') {
                x = x * 10 + (c - '0');
                c = read();
            }
            return negative ? -x : x;
        }
        int nextInt() throws IOException { return (int) nextLong(); }
    }

    public static void main(String[] args) throws IOException {
        FastReader fr = new FastReader(System.in);
        PrintWriter out = new PrintWriter(new BufferedOutputStream(System.out, 1 << 16));
        int n = fr.nextInt(), q = fr.nextInt();
        long[] prefix = new long[n + 1];
        for (int i = 0; i < n; i++) prefix[i + 1] = prefix[i] + fr.nextLong();
        for (int k = 0; k < q; k++) {
            int l = fr.nextInt(), r = fr.nextInt();
            out.println(prefix[r] - prefix[l - 1]);
        }
        out.flush();                                  // without this nothing is printed
    }
}
