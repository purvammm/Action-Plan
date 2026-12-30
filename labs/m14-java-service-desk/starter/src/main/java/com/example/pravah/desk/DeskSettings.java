package com.example.pravah.desk;

import java.nio.file.Path;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Settings shared by both engines, read once from {@code desk.*} in application.properties. The Spring AI properties
 * ({@code spring.ai.ollama.*}) refer to the same values, so the two desks cannot drift apart on model or sampling.
 *
 * @param dataDir     the course data folder, labs/data/pravah (documents, tickets), relative to the working folder
 * @param ollamaUrl   the Ollama server both engines call
 * @param model       the chat model, for example the local small model
 * @param temperature 0: the desk wants the most likely answer, not variety
 * @param seed        fixed, so a rerun on the same server is comparable
 * @param numPredict  a cap on output tokens: a triage record needs about 50, a booking answer about 80
 * @param timeout     the deadline of one model call
 * @param today       the date the booking assistant works from (the fake Pravah API's clock)
 */
@ConfigurationProperties("desk")
public record DeskSettings(String dataDir, String ollamaUrl, String model, double temperature, int seed, int numPredict,
                           Duration timeout, String today) {

    /** The data folder as a path (bound as text: Spring would read a relative Path as a classpath resource). */
    public Path dataPath() {
        return Path.of(dataDir).toAbsolutePath().normalize();
    }

    /** {@code today} as the booking prompt writes it, for example "Monday 11 January 2027". */
    public String todayText() {
        return java.time.LocalDate.parse(today)
                .format(java.time.format.DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", java.util.Locale.UK));
    }

    /** The settings of the model calls, without the paths: what a triage or booking engine needs. */
    public ModelSettings modelSettings() {
        return new ModelSettings(ollamaUrl, model, temperature, seed, numPredict, timeout);
    }

    /** Model and sampling settings, identical for the Spring AI and the LangChain4j engine. */
    public record ModelSettings(String baseUrl, String model, double temperature, int seed, int numPredict,
                                Duration timeout) {
    }
}
