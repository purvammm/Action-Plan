import java.io.IOException;
import java.net.ServerSocket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import java.util.jar.JarFile;
import java.util.stream.Stream;

/**
 * Three start-up times of one Spring Boot jar, measured as in lesson 12.6: the median time from
 * launching the JVM to the first HTTP 200 on /actuator/health/readiness, and the RSS at that moment.
 *
 *   java tools/Startup.java catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar [runs] [native binary]
 *
 * Build the jar with ./mvnw -Pnative package first, so it contains the Spring AOT code. The service
 * needs its database, as in production. Results also go to results/startup.txt.
 */
public class Startup {

    private static final String JAVA = ProcessHandle.current().info().command().orElse("java");
    private static final HttpClient HTTP = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(1)).build();
    private static final List<String> lines = new ArrayList<>();

    record Result(String key, String label, double seconds, long rssMb) {
    }

    public static void main(String[] args) throws Exception {
        Path jar = Path.of(args[0]).toAbsolutePath();
        int runs = args.length > 1 ? Integer.parseInt(args[1]) : 5;
        Path work = jar.getParent().resolve("startup");
        deleteTree(work);
        Path app = Files.createDirectories(work.resolve("app"));
        String appJar = jar.getFileName().toString();
        System.out.printf(Locale.ROOT, "%s, median of %d starts to the first 200 on /actuator/health/readiness%n", appJar, runs);

        List<Result> results = new ArrayList<>();
        results.add(measure("plain", "plain JVM (uber jar)", runs, jar.getParent(), JAVA, "-jar", jar.toString()));

        // The AOT cache needs the extracted layout: app.jar plus lib/, started from the same directory.
        run(work, JAVA, "-Djarmode=tools", "-jar", jar.toString(), "extract", "--destination", "app");
        run(app, JAVA, "-XX:AOTCacheOutput=app.aot", "-Dspring.context.exit=onRefresh", "-jar", appJar, "--server.port=0");
        // -XX:AOTMode=on: refuse to start if the cache does not match, instead of quietly ignoring it.
        results.add(measure("aot_cache", "JDK 25 AOT cache", runs, app, JAVA, "-XX:AOTCache=app.aot", "-XX:AOTMode=on", "-jar", appJar));

        if (hasSpringAotCode(jar)) {
            run(app, JAVA, "-XX:AOTCacheOutput=app-spring.aot", "-Dspring.aot.enabled=true", "-Dspring.context.exit=onRefresh",
                    "-jar", appJar, "--server.port=0");
            results.add(measure("aot_cache_spring_aot", "AOT cache + Spring AOT", runs, app, JAVA, "-XX:AOTCache=app-spring.aot",
                    "-XX:AOTMode=on", "-Dspring.aot.enabled=true", "-jar", appJar));
        } else {
            System.out.println("  AOT cache + Spring AOT: skipped, the jar has no Spring AOT code (build it with ./mvnw -Pnative package)");
        }
        if (args.length > 2) {
            Path binary = Path.of(args[2]).toAbsolutePath();
            results.add(measure("native", "GraalVM native image", runs, binary.getParent(), binary.toString()));
        }
        Path out = Path.of("results", "startup.txt");
        Files.createDirectories(out.getParent());
        for (Result r : results) {
            lines.add(String.format(Locale.ROOT, "%s_s=%.2f", r.key(), r.seconds()));
            lines.add("%s_rss_mb=%d".formatted(r.key(), r.rssMb()));
        }
        Files.write(out, lines);
        System.out.println("Wrote " + out);
    }

    private static Result measure(String key, String label, int runs, Path dir, String... command) throws Exception {
        List<Double> times = new ArrayList<>();
        List<Long> rss = new ArrayList<>();
        for (int i = 0; i < runs; i++) {
            int port = freePort();
            List<String> cmd = new ArrayList<>(Arrays.asList(command));
            cmd.add("--server.port=" + port);
            Path log = dir.resolve("start.log");
            long started = System.nanoTime();
            Process process = new ProcessBuilder(cmd).directory(dir.toFile()).redirectErrorStream(true)
                    .redirectOutput(log.toFile()).start();
            try {
                waitUntilReady(process, port, log);
                times.add((System.nanoTime() - started) / 1e9);
                rss.add(rssMb(process.pid()));
            } finally {
                process.destroyForcibly();                            // measured: no need for a graceful shutdown
                process.waitFor(30, TimeUnit.SECONDS);
            }
        }
        Result result = new Result(key, label, median(times), rss.contains(-1L) ? -1 : Math.round(median(rss.stream().map(Long::doubleValue).toList())));
        System.out.printf(Locale.ROOT, "  %-28s %5.2f s   RSS %s%n", label, result.seconds(),
                result.rssMb() < 0 ? "n/a" : result.rssMb() + " MB");
        return result;
    }

    private static void waitUntilReady(Process process, int port, Path log) throws Exception {
        HttpRequest ready = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/actuator/health/readiness"))
                .timeout(Duration.ofSeconds(1)).build();
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(90);
        while (System.nanoTime() < deadline) {
            if (!process.isAlive()) {
                throw new IllegalStateException("the service exited with status " + process.exitValue() + ":\n" + tail(log));
            }
            try {
                if (HTTP.send(ready, HttpResponse.BodyHandlers.discarding()).statusCode() == 200) {
                    return;
                }
            } catch (IOException notYet) {
                // not listening yet
            }
            Thread.sleep(10);
        }
        throw new IllegalStateException("not ready after 90 s:\n" + tail(log));
    }

    private static void run(Path dir, String... command) throws Exception {
        Path log = dir.resolve("step.log");
        Process process = new ProcessBuilder(command).directory(dir.toFile()).redirectErrorStream(true)
                .redirectOutput(log.toFile()).start();
        if (!process.waitFor(180, TimeUnit.SECONDS) || process.exitValue() != 0) {
            process.destroyForcibly();
            throw new IllegalStateException(String.join(" ", command) + " failed:\n" + tail(log));
        }
    }

    private static boolean hasSpringAotCode(Path jar) throws IOException {
        try (JarFile file = new JarFile(jar.toFile())) {
            return file.stream().anyMatch(e -> e.getName().endsWith("__ApplicationContextInitializer.class"));
        }
    }

    /** Resident set size in MB: /proc on Linux, ps on macOS; -1 where neither works (Windows). */
    private static long rssMb(long pid) {
        try {
            Path status = Path.of("/proc", String.valueOf(pid), "status");
            if (Files.exists(status)) {
                try (Stream<String> lines = Files.lines(status)) {
                    return lines.filter(l -> l.startsWith("VmRSS:")).mapToLong(l -> Long.parseLong(l.replaceAll("\\D", "")) / 1024)
                            .findFirst().orElse(-1);
                }
            }
            Process ps = new ProcessBuilder("ps", "-o", "rss=", "-p", String.valueOf(pid)).start();
            String kb = new String(ps.getInputStream().readAllBytes()).trim();
            return ps.waitFor() == 0 && !kb.isEmpty() ? Long.parseLong(kb) / 1024 : -1;
        } catch (Exception e) {
            return -1;
        }
    }

    private static double median(List<Double> values) {
        List<Double> sorted = new ArrayList<>(values);
        Collections.sort(sorted);
        int n = sorted.size();
        return n % 2 == 1 ? sorted.get(n / 2) : (sorted.get(n / 2 - 1) + sorted.get(n / 2)) / 2;
    }

    private static int freePort() throws IOException {
        try (ServerSocket socket = new ServerSocket(0)) {
            return socket.getLocalPort();
        }
    }

    private static String tail(Path log) throws IOException {
        List<String> all = Files.exists(log) ? Files.readAllLines(log) : List.of();
        return String.join("\n", all.subList(Math.max(0, all.size() - 15), all.size()));
    }

    private static void deleteTree(Path dir) throws IOException {
        if (Files.exists(dir)) {
            try (Stream<Path> paths = Files.walk(dir)) {
                for (Path p : paths.sorted(Comparator.reverseOrder()).toList()) {
                    Files.delete(p);
                }
            }
        }
    }
}
