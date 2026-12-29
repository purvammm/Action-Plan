package in.rasoirush.saga;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;

/** Appends measured numbers to target/lab-report/saga.csv, which verify.sh reads. */
final class LabReport {

    private static final Path CSV = Path.of("target", "lab-report", "saga.csv");

    private LabReport() {
    }

    static synchronized void put(String check, Object value) {
        try {
            Files.createDirectories(CSV.getParent());
            if (Files.notExists(CSV)) {
                Files.writeString(CSV, "check,value\n");
            }
            Files.writeString(CSV, check + "," + value + "\n", StandardOpenOption.APPEND);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
