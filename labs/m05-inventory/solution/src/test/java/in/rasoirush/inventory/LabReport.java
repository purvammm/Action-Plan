package in.rasoirush.inventory;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;

/** Appends the measured numbers of each run to target/lab-report/*.csv, which verify.sh reads. */
final class LabReport {

    private static final Path DIR = Path.of("target", "lab-report");

    private LabReport() {
    }

    static synchronized void append(String file, String header, String line) {
        try {
            Files.createDirectories(DIR);
            Path csv = DIR.resolve(file);
            if (Files.notExists(csv)) {
                Files.writeString(csv, header + "\n");
            }
            Files.writeString(csv, line + "\n", StandardOpenOption.APPEND);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
