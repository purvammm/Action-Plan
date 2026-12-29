package in.rasoirush.system;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.stream.Stream;

/**
 * Starts and stops the whole stack with one command.
 *
 * <pre>
 *   java -jar system-tests/target/system-tests.jar start    # docker compose up, or JVMs when RR_EXTERNAL_SERVICES=true
 *   java -jar system-tests/target/system-tests.jar stop
 * </pre>
 *
 * With Docker it runs compose.yaml. Without Docker (CI, the course sandbox) it starts the PaySetu stub
 * and the six services as JVMs against PostgreSQL, Valkey and Kafka provided from outside, the way the
 * images would run them: extracted jars, the AOT cache, and the memory limit and JVM flags of each
 * service in compose.yaml. Both paths train an AOT cache per service on this machine for the start-up
 * comparison.
 */
public final class Stack {

    private static final Path PROJECT = Env.project();
    private static final Path RUN = Env.runDir();

    private Stack() {
    }

    public static void main(String[] args) throws Exception {
        String command = args.length == 0 ? "start" : args[0];
        switch (command) {
            case "start" -> start();
            case "stop" -> stop();
            default -> throw new IllegalArgumentException("usage: start | stop");
        }
    }

    static void start() throws Exception {
        Files.createDirectories(RUN);
        try (Stream<Path> files = Files.list(RUN)) {                          // logs, pids and settings of an earlier run
            for (Path file : files.filter(Files::isRegularFile).toList()) {
                Files.delete(file);
            }
        }
        Env.reload();
        Report.write("results.txt", List.of(), false);
        Instant began = Instant.now();
        prepare();
        if (Env.local()) {
            startJvms(began);
        } else {
            startCompose(began);
        }
    }

    // Extract each jar into the layout the AOT cache needs, then train the cache without any infrastructure.
    private static void prepare() throws Exception {
        try (var pool = Executors.newFixedThreadPool(3)) {
            List<Future<String>> results = new ArrayList<>();
            for (String service : Env.SERVICES) {
                results.add(pool.submit(() -> train(service)));
            }
            for (Future<String> result : results) {
                String problem = result.get();
                if (problem != null) {
                    throw new IllegalStateException(problem);
                }
            }
        }
    }

    private static String train(String service) throws IOException {
        Path jar = PROJECT.resolve(service + "/target/" + service + ".jar");
        if (!Files.exists(jar)) {
            return jar + " is missing: build first with ./mvnw -B -q package";
        }
        Path dir = RUN.resolve(service);
        delete(dir);
        var extract = Processes.run(List.of(Processes.java(), "-Djarmode=tools", "-jar", jar.toString(), "extract",
                "--destination", dir.toString()), Duration.ofMinutes(2));
        if (extract.exit() != 0) {
            return service + ": jarmode=tools extract failed: " + extract.output();
        }
        List<String> training = new ArrayList<>(List.of(Processes.java()));
        training.addAll(jvmFlags(service));
        training.addAll(List.of("-XX:AOTCacheOutput=" + dir.resolve("app.aot"), "-Dspring.context.exit=onRefresh",
                "-Dspring.flyway.enabled=false", "-jar", dir.resolve(service + ".jar").toString()));
        var trained = Processes.run(training, Duration.ofMinutes(3));
        Files.writeString(dir.resolve("training.log"), trained.output());
        return Files.exists(dir.resolve("app.aot")) ? null : service + ": the AOT training run made no cache: " + tail(trained.output());
    }

    /** -XX:MaxRAM imitates the container's mem_limit; JAVA_TOOL_OPTIONS holds the image's flags. */
    static List<String> jvmFlags(String service) {
        List<String> flags = new ArrayList<>();
        var spec = ComposeFile.load().service(service);
        if (spec != null && spec.memLimit() > 0) {
            flags.add("-XX:MaxRAM=" + spec.memLimit());
        }
        String options = spec == null ? null : spec.environment("JAVA_TOOL_OPTIONS");
        if (options != null) {
            flags.addAll(Arrays.stream(options.trim().split("\\s+")).filter(s -> !s.isEmpty()).toList());
        }
        return flags;
    }

    private static void startJvms(Instant began) throws Exception {
        String pgHost = Env.get("RR_PG_HOST", "localhost");
        String pgPort = Env.get("RR_PG_PORT", "5432");
        String user = Env.get("PGUSER", Env.pgUser());
        String password = Env.get("PGPASSWORD", Env.pgPassword());
        createDatabase(pgHost, pgPort, user, password, "notifications");

        Map<String, Integer> ports = new LinkedHashMap<>();
        for (String name : Stream.concat(Stream.of("paysetu"), Env.SERVICES.stream()).toList()) {
            ports.put(name, freePort());
        }
        Map<String, String> settings = new LinkedHashMap<>();
        settings.put("RR_PLATFORM", "local");
        ports.forEach((name, port) -> settings.put(key(name), "http://localhost:" + port));
        settings.put("RR_PG_HOST", pgHost);
        settings.put("RR_PG_PORT", pgPort);
        settings.put("POSTGRES_USER", user);
        settings.put("POSTGRES_PASSWORD", password);
        settings.put("RR_REDIS_HOST", Env.get("RR_REDIS_HOST", "localhost"));
        settings.put("RR_REDIS_PORT", Env.get("RR_REDIS_PORT", Env.get("SPRING_DATA_REDIS_PORT", "6379")));
        settings.put("RR_KAFKA_BOOTSTRAP", Env.get("RR_KAFKA_BOOTSTRAP", Env.get("SPRING_KAFKA_BOOTSTRAP_SERVERS", "localhost:9092")));
        settings.put("OTLP_ENDPOINT", Env.get("OTLP_ENDPOINT", "http://localhost:4318"));     // a local collector, if you run one
        Map<String, String> stackEnv = new LinkedHashMap<>(settings);
        stackEnv.put("RR_SERVICES_DIR", Env.get("RR_SERVICES_DIR", ""));
        Files.write(RUN.resolve("stack.env"), stackEnv.entrySet().stream().map(e -> e.getKey() + "=" + e.getValue()).toList());
        Env.reload();

        var paysetu = ComposeFile.load().service("paysetu");
        List<String> stub = new ArrayList<>(List.of(Processes.java()));
        if (paysetu != null && paysetu.memLimit() > 0) {
            stub.add("-XX:MaxRAM=" + paysetu.memLimit());
        }
        String javaOpts = paysetu == null ? null : paysetu.environment("JAVA_OPTS");
        if (javaOpts != null) {
            stub.addAll(Arrays.stream(javaOpts.trim().split("\\s+")).toList());
        }
        stub.addAll(List.of("-jar", PROJECT.resolve("system-tests/target/paysetu/wiremock-standalone.jar").toString(),
                "--port", ports.get("paysetu").toString(), "--root-dir", PROJECT.resolve("infra/paysetu").toString(),
                "--disable-banner", "--disable-http2-plain", "--async-response-enabled", "true", "--max-request-journal-entries", "100000"));
        launch("paysetu", stub);
        for (String service : Env.SERVICES) {
            List<String> command = new ArrayList<>(List.of(Processes.java()));
            command.addAll(jvmFlags(service));
            Path dir = RUN.resolve(service);
            command.addAll(List.of("-XX:AOTCache=" + dir.resolve("app.aot"), "-jar", dir.resolve(service + ".jar").toString(),
                    "--server.port=" + ports.get(service), "--rr.chaos.enabled=true"));
            settings.forEach((name, value) -> {
                if (!name.equals("RR_PLATFORM")) {
                    command.add("--" + name + "=" + value);
                }
            });
            launch(service, command);
        }
        awaitAll(Duration.ofMinutes(3));
        double seconds = Duration.between(began, Instant.now()).toMillis() / 1000.0;
        Report.pass("platform: PostgreSQL, Valkey and Kafka provided from outside (RR_EXTERNAL_SERVICES=true); the PaySetu stub "
                + "and 6 services started as JVMs the way the images run them (extracted jars, AOT cache, memory limits and "
                + "JVM flags from compose.yaml); all ready %.0f s after the start, AOT training included".formatted(seconds));
        Report.skip("OCI images: no Docker here; with Docker, verify builds the 6 images from the Dockerfile and checks that "
                + "each runs as user 10001");
    }

    private static void startCompose(Instant began) throws Exception {
        Files.write(RUN.resolve("stack.env"), List.of("RR_PLATFORM=compose"));
        Env.reload();
        // RR_COMPOSE_PROFILES=db,cache,kafka,paysetu,services leaves out obs on an 8 GB laptop
        List<String> up = new ArrayList<>(List.of("docker", "compose", "-f", PROJECT.resolve("compose.yaml").toString()));
        for (String profile : Env.get("RR_COMPOSE_PROFILES", "*").split(",")) {
            up.addAll(List.of("--profile", profile.trim()));
        }
        up.addAll(List.of("up", "-d", "--wait", "--build"));
        var builder = new ProcessBuilder(up).redirectErrorStream(true).redirectOutput(RUN.resolve("compose-up.log").toFile());
        builder.environment().put("RR_CHAOS_ENABLED", "true");
        int exit = builder.start().waitFor();
        double seconds = Duration.between(began, Instant.now()).toMillis() / 1000.0;
        if (exit != 0) {
            Report.fail("platform: docker compose up --wait failed after %.0f s: %s".formatted(seconds,
                    tail(Files.readString(RUN.resolve("compose-up.log")))));
            return;
        }
        List<String> images = new ArrayList<>();
        int nonRoot = 0;
        for (String service : Env.SERVICES) {
            var inspect = Processes.run(List.of("docker", "image", "inspect", "--format", "{{.Config.User}} {{.Size}}",
                    "rasoi-rush/" + service + ":0.1.0-SNAPSHOT"), Duration.ofSeconds(30));
            String[] parts = inspect.output().trim().split(" ");
            if (inspect.exit() == 0 && parts.length == 2) {
                nonRoot += parts[0].startsWith("10001") ? 1 : 0;
                images.add(service + " " + Long.parseLong(parts[1]) / 1_000_000 + " MB");
            }
        }
        String summary = "%d of 6 built, %d run as user 10001: %s".formatted(images.size(), nonRoot, String.join(", ", images));
        if (images.size() == 6 && nonRoot == 6) {
            Report.pass("OCI images: " + summary);
        } else {
            Report.fail("OCI images: " + summary);
        }
        Report.pass("platform: docker compose up --wait: %d containers healthy or running %.0f s after the start, images built"
                .formatted(Processes.run(List.of("docker", "compose", "-f", PROJECT.resolve("compose.yaml").toString(), "ps", "-q"),
                        Duration.ofSeconds(30)).output().lines().count(), seconds));
    }

    /** Starts (or restarts) one JVM of the stack and records its pid and command line for the chaos test. */
    static Process launch(String name, List<String> command) {
        try {
            Process process = Processes.launch(command, RUN.resolve(name + ".log"));
            Files.write(RUN.resolve(name + ".cmd"), command);
            Files.writeString(RUN.resolve(name + ".pid"), Long.toString(process.pid()));
            return process;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static void awaitAll(Duration timeout) {
        Instant deadline = Instant.now().plus(timeout);
        var waiting = new java.util.LinkedHashSet<>(Env.SERVICES);
        waiting.add("paysetu");
        while (!waiting.isEmpty() && Instant.now().isBefore(deadline)) {
            waiting.removeIf(name -> name.equals("paysetu") ? Http.get(Env.url("paysetu") + "/__admin/health").status() == 200
                    : Http.ready(name));
            Platform.pause(250);
        }
        if (!waiting.isEmpty()) {
            throw new IllegalStateException("not ready after " + timeout.toSeconds() + " s: " + waiting + "; see " + RUN + "/<service>.log");
        }
    }

    static void stop() throws IOException {
        if (Env.local()) {
            try (Stream<Path> files = Files.list(RUN)) {
                for (Path pid : files.filter(f -> f.toString().endsWith(".pid")).toList()) {
                    Processes.stop(Long.parseLong(Files.readString(pid).trim()), Duration.ofSeconds(10));
                    Files.delete(pid);
                }
            } catch (java.nio.file.NoSuchFileException e) {
                // nothing was started
            }
        } else {
            Processes.run(List.of("docker", "compose", "-f", PROJECT.resolve("compose.yaml").toString(), "--profile", "*",
                    "down", "-v"), Duration.ofMinutes(3));
        }
    }

    private static void createDatabase(String host, String port, String user, String password, String name) throws SQLException {
        try (var connection = DriverManager.getConnection("jdbc:postgresql://" + host + ":" + port + "/postgres", user, password);
                var check = connection.prepareStatement("select 1 from pg_database where datname = ?")) {
            check.setString(1, name);
            if (!check.executeQuery().next()) {
                connection.createStatement().execute("create database " + name);
            }
        }
    }

    private static String key(String name) {
        return "RR_" + name.replace("-service", "").toUpperCase().replace('-', '_') + "_URL";
    }

    private static int freePort() throws IOException {
        try (var socket = new java.net.ServerSocket(0)) {
            return socket.getLocalPort();
        }
    }

    private static String tail(String output) {
        List<String> lines = output.lines().toList();
        return String.join(" | ", lines.subList(Math.max(0, lines.size() - 4), lines.size()));
    }

    private static void delete(Path dir) throws IOException {
        if (Files.exists(dir)) {
            try (Stream<Path> walk = Files.walk(dir)) {
                for (Path p : walk.sorted(java.util.Comparator.reverseOrder()).toList()) {
                    Files.delete(p);
                }
            }
        }
    }
}
