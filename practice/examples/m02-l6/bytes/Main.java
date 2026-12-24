import java.io.*;

// Lesson 2.6 · a byte-buffer reader for very large inputs: it reads 64 KB at a time and parses
// numbers by hand, which is several times faster than StringTokenizer. Reads until end of input.
// Input: pairs "train delay" (delay in minutes, negative when early), as many as there are.
// Output: how many trains, the total delay, and the train with the largest delay.
public class Main {
    private static final InputStream in = System.in;
    private static final byte[] buf = new byte[1 << 16];   // our own buffer: 64 KB per read call
    private static int len = 0, pos = 0;

    private static int read() throws IOException {
        if (pos == len) {
            len = in.read(buf, 0, buf.length);
            pos = 0;
            if (len <= 0) return -1;                  // end of input
        }
        return buf[pos++];
    }

    // The next integer, or Long.MIN_VALUE when only whitespace is left.
    private static long nextLong() throws IOException {
        int c = read();
        while (c != -1 && c <= ' ') c = read();       // skip spaces, tabs and line breaks
        if (c == -1) return Long.MIN_VALUE;
        boolean negative = c == '-';
        if (negative) c = read();
        long x = 0;
        while (c >= '0' && c <= '9') {
            x = x * 10 + (c - '0');
            c = read();
        }
        return negative ? -x : x;
    }

    public static void main(String[] args) throws IOException {
        int trains = 0;
        long totalDelay = 0, worstTrain = -1, worstDelay = Long.MIN_VALUE;
        long train;
        while ((train = nextLong()) != Long.MIN_VALUE) {
            long delay = nextLong();
            trains++;
            totalDelay += delay;
            if (delay > worstDelay) {
                worstDelay = delay;
                worstTrain = train;
            }
        }
        StringBuilder out = new StringBuilder();
        out.append(trains).append(" trains, total delay ").append(totalDelay).append(" min, worst ")
           .append(worstTrain).append(" (").append(worstDelay).append(" min)\n");
        System.out.print(out);
    }
}
