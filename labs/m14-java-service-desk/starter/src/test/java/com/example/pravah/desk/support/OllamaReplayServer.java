package com.example.pravah.desk.support;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

/**
 * A stand-in for Ollama's {@code POST /api/chat} that both frameworks talk to through their own Ollama clients.
 *
 * <ul>
 *   <li><b>Replay</b>: answers from a JSONL file of recorded Ollama responses. The key of a recording is a SHA-256 of
 *       the canonical request: model, think flag, sampling options, response format (the JSON Schema) and every
 *       message's role and text. A request that matches no recording gets a 404 that names its key, so a changed
 *       prompt, schema or option fails the test instead of being answered from a stale recording.</li>
 *   <li><b>Record</b>: forwards each request to a real Ollama and appends the response to the file, with the model,
 *       parameters and date. A request that is already recorded is answered from the file, so a stopped recording
 *       run resumes where it stopped.</li>
 * </ul>
 *
 * Because the key ignores everything else (field order, keep-alive, how each client spells numbers), one recording
 * serves Spring AI and LangChain4j alike exactly when the two send the same question to the model.
 */
public final class OllamaReplayServer implements AutoCloseable {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final JsonNodeFactory NODES = JsonNodeFactory.instance;
    private static final Pattern TICKET = Pattern.compile("^Ticket (TK-\\d+):");

    private final HttpServer server;
    private final Path file;
    private final String upstream;          // null when replaying
    private final String recordedWith;
    private final Map<String, JsonNode> responses = new ConcurrentHashMap<>();
    private final Map<String, Object> locks = new ConcurrentHashMap<>();
    private final List<String> served = new CopyOnWriteArrayList<>();
    private final List<String> misses = new CopyOnWriteArrayList<>();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    private OllamaReplayServer(Path file, String upstream, String recordedWith, Path... alsoRead) throws IOException {
        this.file = file;
        this.upstream = upstream;
        this.recordedWith = recordedWith;
        for (Path f : alsoRead) {
            for (JsonNode line : readLines(f)) {
                responses.put(line.path("key").asString(), line.path("response"));
            }
        }
        for (JsonNode line : readLines(file)) {
            responses.put(line.path("key").asString(), line.path("response"));
        }
        this.server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        this.server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        this.server.createContext("/api/chat", ex -> answer(ex, "/api/chat"));
        this.server.createContext("/api/embed", ex -> answer(ex, "/api/embed"));
        this.server.createContext("/", ex -> send(ex, 404, "{\"error\":\"the replay server answers /api/chat and /api/embed only\"}"));
        this.server.start();
    }

    /** Answers only from the recordings in {@code file} (and in {@code alsoRead}). */
    public static OllamaReplayServer replay(Path file, Path... alsoRead) throws IOException {
        if (!Files.exists(file)) {
            throw new IllegalStateException("no recordings at " + file + ": record them with ./verify.sh --record");
        }
        return new OllamaReplayServer(file, null, null, alsoRead);
    }

    /**
     * Records what {@code ollamaUrl} answers, appending to {@code file}; requests already recorded there (or in
     * {@code alsoRead}) are replayed.
     */
    public static OllamaReplayServer record(Path file, String ollamaUrl, String recordedWith, Path... alsoRead)
            throws IOException {
        Files.createDirectories(file.toAbsolutePath().getParent());
        return new OllamaReplayServer(file, ollamaUrl.replaceAll("/+$", ""), recordedWith, alsoRead);
    }

    public String url() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    /** Keys of the recordings served so far, in order. */
    public List<String> served() {
        return List.copyOf(served);
    }

    /** Keys of the requests that found no recording. */
    public List<String> misses() {
        return List.copyOf(misses);
    }

    @Override
    public void close() {
        server.stop(0);
    }

    private void answer(HttpExchange ex, String endpoint) throws IOException {
        try {
            byte[] body = ex.getRequestBody().readAllBytes();
            JsonNode request = JSON.readTree(body);
            ObjectNode canonical = endpoint.equals("/api/embed") ? canonicalEmbed(request) : canonical(request);
            String key = key(canonical);
            JsonNode recorded = responses.get(key);
            if (recorded == null && upstream != null) {
                synchronized (locks.computeIfAbsent(key, k -> new Object())) {   // a client's retry waits, then replays
                    recorded = responses.get(key);
                    if (recorded == null) {
                        recorded = forward(endpoint, body);
                        append(key, canonical, recorded);
                        responses.put(key, recorded);
                    }
                }
            }
            if (recorded == null) {
                misses.add(key);
                send(ex, 404, JSON.writeValueAsString(Map.of("error", "no recording for this request (key "
                        + key.substring(0, 12) + "): the prompt, schema, model or options differ from the recorded"
                        + " ones. If the change is deliberate, record again: ./verify.sh --record")));
                return;
            }
            served.add(key);
            send(ex, 200, JSON.writeValueAsString(recorded));
        } catch (RuntimeException e) {
            send(ex, 500, JSON.writeValueAsString(Map.of("error", String.valueOf(e.getMessage()))));
        } finally {
            ex.close();
        }
    }

    private JsonNode forward(String endpoint, byte[] body) {
        try {
            HttpResponse<String> r = http.send(HttpRequest.newBuilder(URI.create(upstream + endpoint))
                            .timeout(Duration.ofMinutes(10))
                            .header("Content-Type", "application/json")
                            .POST(HttpRequest.BodyPublishers.ofByteArray(body)).build(),
                    HttpResponse.BodyHandlers.ofString());
            if (r.statusCode() != 200) {
                throw new IllegalStateException("Ollama answered " + r.statusCode() + ": " + r.body());
            }
            return JSON.readTree(r.body());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    private synchronized void append(String key, ObjectNode canonical, JsonNode response) throws IOException {
        ObjectNode line = NODES.objectNode();
        String firstUser = "";
        for (JsonNode m : canonical.path("messages")) {
            if (m.path("role").asString().equals("user")) {
                firstUser = m.path("content").asString();
                break;
            }
        }
        Matcher t = TICKET.matcher(firstUser);
        line.put("ticket_id", t.find() ? t.group(1) : null);
        line.put("key", key);
        line.put("prompt_version", promptVersion(canonical));
        line.put("model", canonical.path("model").asString());
        ObjectNode params = NODES.objectNode();
        if (canonical.path("options") instanceof ObjectNode options) {
            params.setAll(options);
        }
        if (canonical.has("think")) {
            params.set("think", canonical.get("think"));
        }
        line.set("params", params);
        line.put("recorded_at", OffsetDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.SECONDS).toString());
        line.put("recorded_with", recordedWith);
        line.set("request", canonical);
        line.set("response", response);
        Files.writeString(file, JSON.writeValueAsString(line) + "\n", StandardCharsets.UTF_8,
                StandardOpenOption.CREATE, StandardOpenOption.APPEND);
    }

    /** What decides the model's answer, in a fixed shape; everything else in the request is left out. */
    public static ObjectNode canonical(JsonNode request) {
        ObjectNode c = NODES.objectNode();
        c.put("model", request.path("model").asString());
        JsonNode think = request.get("think");
        c.set("think", think == null || think.isNull() ? NODES.nullNode() : think);
        ObjectNode options = NODES.objectNode();
        JsonNode given = request.path("options");
        for (String name : new TreeSet<>(given.propertyNames())) {
            JsonNode v = given.get(name);
            // An absent option and an empty list mean the same to Ollama (LangChain4j sends "stop": [], Spring AI nothing).
            if (v != null && !v.isNull() && !(v.isArray() && v.isEmpty())) {
                options.set(name, v.isNumber() ? NODES.numberNode(plain(v)) : v);
            }
        }
        c.set("options", options);
        JsonNode format = request.get("format");
        c.set("format", format == null || format.isNull() ? NODES.nullNode() : sorted(format));
        ArrayNode messages = NODES.arrayNode();
        for (JsonNode m : request.path("messages")) {
            ObjectNode one = NODES.objectNode();
            one.put("role", m.path("role").asString());
            one.put("content", m.path("content").asString());
            if (m.has("tool_calls") && !m.get("tool_calls").isEmpty()) {
                ArrayNode calls = NODES.arrayNode();
                for (JsonNode call : m.get("tool_calls")) {   // ids may be made up by a client: name and arguments only
                    ObjectNode one2 = NODES.objectNode();
                    one2.put("name", call.path("function").path("name").asString());
                    one2.set("arguments", sorted(call.path("function").path("arguments")));
                    calls.add(one2);
                }
                one.set("tool_calls", calls);
            }
            messages.add(one);
        }
        c.set("messages", messages);
        JsonNode tools = request.get("tools");
        if (tools != null && tools.isArray() && !tools.isEmpty()) {
            // Order-free: LangChain4j lists a class's tools in reflection order, which the JVM does not fix.
            List<JsonNode> byName = new ArrayList<>();
            tools.forEach(t -> byName.add(sorted(t)));
            byName.sort(java.util.Comparator.comparing(t -> t.path("function").path("name").asString()));
            ArrayNode out = NODES.arrayNode();
            byName.forEach(out::add);
            c.set("tools", out);
        }
        return c;
    }

    /** An embedding request: the model and the exact inputs, in order. */
    public static ObjectNode canonicalEmbed(JsonNode request) {
        ObjectNode c = NODES.objectNode();
        c.put("endpoint", "/api/embed");
        c.put("model", request.path("model").asString());
        JsonNode input = request.get("input");
        ArrayNode inputs = NODES.arrayNode();
        if (input != null && input.isArray()) {
            input.forEach(inputs::add);
        } else if (input != null) {
            inputs.add(input);
        }
        c.set("input", inputs);
        return c;
    }

    /** Which of the desk's versioned prompts a request carries, for the recording's label. */
    static String promptVersion(JsonNode canonical) {
        if (canonical.has("endpoint")) {
            return "embedding";
        }
        for (JsonNode m : canonical.path("messages")) {
            if (m.path("role").asString().equals("system")) {
                String text = m.path("content").asString();
                for (String id : List.of("desk-triage.v1", "desk-answer.v1", "desk-booking.v1")) {
                    String prompt = com.example.pravah.desk.Prompts.load(id);
                    String head = prompt.substring(0, Math.min(60, prompt.length()));
                    if (text.startsWith(head)) {
                        return id;
                    }
                }
            }
        }
        return "none";
    }

    public static String key(JsonNode canonical) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(JSON.writeValueAsString(canonical).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** The recordings in a JSONL file (empty if the file does not exist). */
    public static List<JsonNode> readLines(Path file) {
        if (!Files.exists(file)) {
            return List.of();
        }
        try (var lines = Files.lines(file)) {
            return lines.filter(l -> !l.isBlank()).map(JSON::readTree).toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** 0, 0.0 and 0.00 are one value: the same number however a client writes it. */
    private static BigDecimal plain(JsonNode number) {
        BigDecimal d = new BigDecimal(number.asString()).stripTrailingZeros();
        return d.scale() < 0 ? d.setScale(0) : d;
    }

    private static JsonNode sorted(JsonNode node) {
        if (node.isObject()) {
            Map<String, JsonNode> fields = new LinkedHashMap<>();
            for (String name : new TreeSet<>(node.propertyNames())) {
                fields.put(name, sorted(node.get(name)));
            }
            ObjectNode out = NODES.objectNode();
            fields.forEach(out::set);
            return out;
        }
        if (node.isArray()) {
            List<JsonNode> items = new ArrayList<>();
            node.forEach(n -> items.add(sorted(n)));
            ArrayNode out = NODES.arrayNode();
            items.forEach(out::add);
            return out;
        }
        return node;
    }

    private static void send(HttpExchange ex, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json");
        ex.sendResponseHeaders(status, bytes.length);
        ex.getResponseBody().write(bytes);
    }
}
