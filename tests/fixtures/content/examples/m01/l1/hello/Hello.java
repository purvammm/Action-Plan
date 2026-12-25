import java.nio.file.Files;
import java.nio.file.Path;

// Average and peak read rates for SangamLink; the greeting comes from greeting.txt next to this file.
public class Hello {
    public static void main(String[] args) throws Exception {
        long start = System.nanoTime();
        String team = Files.readString(Path.of("greeting.txt")).trim();
        long dailyUsers = 1_000_000L;
        double average = dailyUsers * 10 / 86_400.0;
        System.out.printf("Hello from %s%n", team);
        System.out.printf("Average reads: %.1f a second%n", average);
        System.out.printf("Peak reads (x3): %.1f a second%n", average * 3);
        System.out.printf("Computed in %d microseconds%n", (System.nanoTime() - start) / 1000);
    }
}
