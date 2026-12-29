package in.rasoirush.system;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;

/**
 * Memory of PostgreSQL, Kafka and Valkey when they run as local processes (Linux /proc), so the
 * published total covers the whole stack. PostgreSQL's backends share memory, so it is summed as PSS.
 */
final class Infrastructure {

    private Infrastructure() {
    }

    static Map<String, Long> memory() {
        Map<String, Long> memory = new LinkedHashMap<>();
        String servicesDir = Env.get("RR_SERVICES_DIR", null);           // set by tools/sandbox/with-services.sh
        if (servicesDir == null || !Files.isDirectory(Path.of("/proc"))) {
            return memory;
        }
        postmaster(Path.of(servicesDir, "pgdata", "postmaster.pid")).ifPresent(pid -> memory.put("postgres",
                Stream.concat(Stream.of(pid), pid.descendants()).mapToLong(p -> pss(p.pid())).sum()));
        find(servicesDir + "/kraft.properties").ifPresent(pid -> memory.put("kafka", Platform.Local.rss(pid)));
        find("valkey-server", Env.get("RR_REDIS_PORT", "6379")).ifPresent(pid -> memory.put("valkey", Platform.Local.rss(pid)));
        return memory;
    }

    private static Optional<ProcessHandle> postmaster(Path pidFile) {
        try {
            return Files.exists(pidFile) ? ProcessHandle.of(Long.parseLong(Files.readAllLines(pidFile).getFirst().trim()))
                    : Optional.empty();
        } catch (IOException | RuntimeException e) {
            return Optional.empty();
        }
    }

    private static Optional<Long> find(String... words) {
        try (Stream<Path> procs = Files.list(Path.of("/proc"))) {
            return procs.filter(p -> p.getFileName().toString().matches("\\d+")).filter(p -> {
                try {
                    String cmdline = new String(Files.readAllBytes(p.resolve("cmdline")), StandardCharsets.UTF_8).replace('\0', ' ');
                    return Stream.of(words).allMatch(cmdline::contains);
                } catch (IOException e) {
                    return false;
                }
            }).map(p -> Long.parseLong(p.getFileName().toString())).findFirst();
        } catch (IOException e) {
            return Optional.empty();
        }
    }

    private static long pss(long pid) {
        try {
            for (String line : Files.readAllLines(Path.of("/proc", Long.toString(pid), "smaps_rollup"))) {
                if (line.startsWith("Pss:")) {
                    return Long.parseLong(line.replaceAll("\\D", "")) * 1024;
                }
            }
        } catch (IOException | RuntimeException e) {
            return Platform.Local.rss(pid);
        }
        return 0;
    }
}
