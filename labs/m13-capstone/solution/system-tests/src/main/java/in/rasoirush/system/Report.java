package in.rasoirush.system;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.List;

/**
 * The lines verify.sh and verify.ps1 print: "[PASS] ...", "[FAIL] ..." or "[SKIP] ...", in the order
 * the checks ran, in system-tests/target/system-report/results.txt. Details go to files next to it.
 */
public final class Report {

    private static int lines;

    private Report() {
    }

    /** How many lines this JVM has reported so far. */
    public static synchronized int lines() {
        return lines;
    }

    public static void pass(String message) {
        line("[PASS] " + message);
    }

    public static void fail(String message) {
        line("[FAIL] " + message);
    }

    public static void skip(String message) {
        line("[SKIP] " + message);
    }

    public static synchronized void line(String line) {
        System.out.println(line);
        write("results.txt", List.of(line), true);
        lines++;
    }

    public static void write(String file, List<String> lines, boolean append) {
        try {
            Path path = Env.reportDir().resolve(file);
            Files.createDirectories(path.getParent());
            Files.write(path, lines, StandardOpenOption.CREATE,
                    append ? StandardOpenOption.APPEND : StandardOpenOption.TRUNCATE_EXISTING);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** 12345 -> "12,345", as the README tables print numbers. */
    public static String n(long value) {
        return String.format(java.util.Locale.ROOT, "%,d", value);
    }
}
