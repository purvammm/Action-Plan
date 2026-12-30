package com.example.pravah.desk.it;

import java.time.Duration;
import java.util.List;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.ollama.OllamaContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * Where the integration tests get PostgreSQL with pgvector and Ollama. The same tests run two ways:
 *
 * <ul>
 *   <li>{@code containers} (the default, {@code mvn verify}): Testcontainers starts {@code pgvector/pgvector}, and
 *       {@code ollama/ollama} when a test calls the real model (the live triage, and every call in live or record
 *       runs). It pulls the two models into the Ollama container once and keeps that as a local image
 *       ({@code commitToImage}), so the next run starts with the models already inside. Needs Docker.</li>
 *   <li>{@code native} ({@code mvn verify -Pnative-services}): the services that are already running, found through the same
 *       environment variables the service reads (PG*, OLLAMA_HOST).</li>
 * </ul>
 *
 * Lab 8's MCP server and the fake Pravah API run as local processes in both modes (tools/desk_services.py).
 */
public final class DeskServices {

    public static final String PGVECTOR_IMAGE = "pgvector/pgvector:1.0.0-pg17";
    public static final String OLLAMA_IMAGE = "ollama/ollama:0.40.25";
    /** The Ollama image with the desk's models inside, made by the first containers run. */
    public static final String OLLAMA_WITH_MODELS = "pravah-desk/ollama-models:0.40.25";
    public static final List<String> MODELS = List.of("embeddinggemma:300m", "qwen3.5:4b");

    private static PostgreSQLContainer postgres;
    private static OllamaContainer ollama;

    private DeskServices() {
    }

    public static boolean containers() {
        return !"native".equals(System.getProperty("desk.services", "containers"));
    }

    /** The Ollama base URL the tests and both engines use. */
    public static String ollamaUrl() {
        if (containers()) {
            start();
            return ollama.getEndpoint();
        }
        String host = System.getenv().getOrDefault("OLLAMA_HOST", "http://127.0.0.1:11434");
        return host.contains("://") ? host : "http://" + host;
    }

    /**
     * Points the Spring context at PostgreSQL (the container, or the environment's PG* variables in native mode) and
     * at the Ollama URL of this run. One property for both frameworks: spring.ai.ollama.base-url is ${desk.ollama-url},
     * and the LangChain4j engines read desk.ollama-url too (a Spring AI service connection would reach only the Spring
     * AI side).
     */
    public static void register(DynamicPropertyRegistry registry, String ollamaUrl) {
        if (containers()) {
            startPostgres();
            registry.add("spring.datasource.url", postgres::getJdbcUrl);
            registry.add("spring.datasource.username", postgres::getUsername);
            registry.add("spring.datasource.password", postgres::getPassword);
        }
        registry.add("desk.ollama-url", () -> ollamaUrl);
    }

    static synchronized void startPostgres() {
        if (postgres != null) {
            return;
        }
        if (!DockerClientFactory.instance().isDockerAvailable()) {
            throw new IllegalStateException("Docker is not available. Start Docker for the Testcontainers run, or run"
                    + " the same tests against services you started yourself: mvn verify -Pnative-services (see README)");
        }
        postgres = new PostgreSQLContainer(PGVECTOR_IMAGE)
                .withDatabaseName("pravah").withUsername("pravah").withPassword("pravah");
        postgres.start();
    }

    /** The Ollama container, started only when a test needs the real model (live or record runs). */
    static synchronized void start() {
        if (ollama != null) {
            return;
        }
        if (!DockerClientFactory.instance().isDockerAvailable()) {
            throw new IllegalStateException("Docker is not available. Start Docker for the Testcontainers run, or run"
                    + " the same tests against services you started yourself: mvn verify -Pnative-services (see README)");
        }
        boolean baked = !DockerClientFactory.instance().client().listImagesCmd()
                .withImageNameFilter(OLLAMA_WITH_MODELS).exec().isEmpty();
        ollama = baked
                ? new OllamaContainer(DockerImageName.parse(OLLAMA_WITH_MODELS).asCompatibleSubstituteFor("ollama/ollama"))
                : new OllamaContainer(OLLAMA_IMAGE);
        ollama.withStartupTimeout(Duration.ofMinutes(5));
        ollama.start();
        if (!baked) {
            try {
                for (String model : MODELS) {      // about 3.6 GB on the first run only
                    var pull = ollama.execInContainer("ollama", "pull", model);
                    if (pull.getExitCode() != 0) {
                        throw new IllegalStateException("ollama pull " + model + " failed: " + pull.getStderr());
                    }
                }
                ollama.commitToImage(OLLAMA_WITH_MODELS);
            } catch (Exception e) {
                throw new IllegalStateException("could not prepare the Ollama container", e);
            }
        }
    }
}
