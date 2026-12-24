import java.io.*;
import java.nio.file.*;
import java.util.*;

// Lesson 2.6 · timing three ways to print one million lines into a file, as a judge collects your
// output: println on a PrintStream built the way System.out is (it flushes after every line), one
// StringBuilder printed once, and a PrintWriter over a BufferedWriter flushed once at the end.
public class PrintTiming {
    static long time(Path file, int strategy, int n) throws IOException {
        long t0 = System.nanoTime();
        try (OutputStream raw = new FileOutputStream(file.toFile())) {
            // JDK 21 builds System.out as new PrintStream(new BufferedOutputStream(fd, 128), true).
            PrintStream like = new PrintStream(new BufferedOutputStream(raw, 128), true);
            if (strategy == 0) {
                for (int i = 0; i < n; i++) like.println(i);
            } else if (strategy == 1) {
                StringBuilder sb = new StringBuilder();
                for (int i = 0; i < n; i++) sb.append(i).append('\n');
                like.print(sb);
            } else {
                PrintWriter out = new PrintWriter(new BufferedWriter(new OutputStreamWriter(like)));
                for (int i = 0; i < n; i++) out.println(i);
                out.flush();
            }
            like.flush();
        }
        return (System.nanoTime() - t0) / 1_000_000;
    }

    public static void main(String[] args) throws IOException {
        int n = 1_000_000;
        Path file = Files.createTempFile("print-timing", ".txt");
        String[] names = {"println per line", "one StringBuilder", "PrintWriter, one flush"};
        try {
            for (int k = 0; k < 3; k++) {
                long ms = time(file, k, n);
                System.out.println(String.format(Locale.ROOT, "%-24s %5d ms   %d bytes written", names[k], ms, Files.size(file)));
            }
        } finally {
            Files.deleteIfExists(file);
        }
    }
}
