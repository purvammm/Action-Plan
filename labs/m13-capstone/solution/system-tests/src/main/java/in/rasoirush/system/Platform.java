package in.rasoirush.system;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;

/**
 * What the chaos test needs from the platform: kill a service, start it again, read its logs and its
 * memory. Docker Compose on a laptop; JVM processes started by {@link Stack} in CI and the sandbox.
 */
public interface Platform {

    void kill(String service);

    void start(String service);

    boolean running(String service);

    /** The service's log lines (stdout of the JVM or of the container). */
    Stream<String> logs(String service);

    /** Resident memory now, in bytes, by container or process name. */
    Map<String, Long> memory();

    String describe();

    static Platform current() {
        return Env.local() ? new Local() : new Compose();
    }

    /** Polls readiness until it answers 200; returns how long that took. */
    default Duration awaitReady(String service, Duration timeout) {
        Instant start = Instant.now();
        while (Duration.between(start, Instant.now()).compareTo(timeout) < 0) {
            if (Http.ready(service)) {
                return Duration.between(start, Instant.now());
            }
            pause(200);
        }
        throw new IllegalStateException(service + " was not ready within " + timeout.toSeconds() + " s");
    }

    static void pause(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    /** JVMs started from the command lines in RR_RUN_DIR (service.cmd, service.pid, service.log). */
    final class Local implements Platform {

        private final Path run = Env.runDir();

        @Override
        public void kill(String service) {
            ProcessHandle.of(pid(service)).ifPresent(process -> {
                process.destroyForcibly();                                   // SIGKILL: no graceful shutdown
                try {
                    process.onExit().get(15, TimeUnit.SECONDS);
                } catch (Exception e) {
                    throw new IllegalStateException(service + " did not die", e);
                }
            });
        }

        @Override
        public void start(String service) {
            Stack.launch(service, read(service + ".cmd"));
        }

        @Override
        public boolean running(String service) {
            return ProcessHandle.of(pid(service)).map(ProcessHandle::isAlive).orElse(false);
        }

        @Override
        public Stream<String> logs(String service) {
            try {
                return Files.lines(run.resolve(service + ".log"));
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }

        @Override
        public Map<String, Long> memory() {
            Map<String, Long> memory = new LinkedHashMap<>();
            for (String name : Stream.concat(Env.SERVICES.stream(), Stream.of("paysetu")).toList()) {
                if (Files.exists(run.resolve(name + ".pid"))) {
                    memory.put(name, rss(pid(name)));
                }
            }
            memory.putAll(Infrastructure.memory());
            return memory;
        }

        @Override
        public String describe() {
            return "JVM processes";
        }

        long pid(String service) {
            return Long.parseLong(read(service + ".pid").getFirst().trim());
        }

        private List<String> read(String file) {
            try {
                return Files.readAllLines(run.resolve(file));
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }

        /** VmRSS from /proc on Linux; ps elsewhere. */
        static long rss(long pid) {
            Path status = Path.of("/proc", Long.toString(pid), "status");
            try {
                if (Files.exists(status)) {
                    for (String line : Files.readAllLines(status)) {
                        if (line.startsWith("VmRSS:")) {
                            return Long.parseLong(line.replaceAll("\\D", "")) * 1024;
                        }
                    }
                    return 0;
                }
            } catch (IOException e) {
                return 0;
            }
            String out = Processes.run(List.of("ps", "-o", "rss=", "-p", Long.toString(pid)), Duration.ofSeconds(5)).output().trim();
            return out.isEmpty() ? 0 : Long.parseLong(out) * 1024;
        }
    }

    /** The containers of compose.yaml (project rasoi-rush), through the docker CLI. */
    final class Compose implements Platform {

        private final String file = Env.project().resolve("compose.yaml").toString();

        private List<String> compose(String... args) {
            List<String> command = new ArrayList<>(List.of("docker", "compose", "-f", file));
            command.addAll(List.of(args));
            return command;
        }

        @Override
        public void kill(String service) {
            Processes.run(compose("kill", "-s", "SIGKILL", service), Duration.ofSeconds(30));
        }

        @Override
        public void start(String service) {
            Processes.run(compose("start", service), Duration.ofSeconds(60));
        }

        @Override
        public boolean running(String service) {
            return Processes.run(compose("ps", "--status", "running", "--services"), Duration.ofSeconds(30)).output().lines()
                    .anyMatch(service::equals);
        }

        @Override
        public Stream<String> logs(String service) {
            return Processes.run(compose("logs", "--no-color", "--no-log-prefix", service), Duration.ofSeconds(60)).output().lines();
        }

        @Override
        public Map<String, Long> memory() {
            Map<String, Long> memory = new LinkedHashMap<>();
            var stats = Processes.run(List.of("docker", "stats", "--no-stream", "--format", "{{.Name}};{{.MemUsage}}"),
                    Duration.ofSeconds(60));
            for (String line : stats.output().lines().toList()) {
                String[] parts = line.split(";");
                if (parts.length == 2 && parts[0].startsWith("rasoi-rush-")) {
                    String name = parts[0].substring("rasoi-rush-".length()).replaceAll("-\\d+$", "");
                    memory.put(name, ComposeFile.bytes(parts[1].split("/")[0].trim().replace("i", "").toLowerCase(Locale.ROOT)));
                }
            }
            return memory;
        }

        @Override
        public String describe() {
            return "Docker Compose containers";
        }
    }
}
