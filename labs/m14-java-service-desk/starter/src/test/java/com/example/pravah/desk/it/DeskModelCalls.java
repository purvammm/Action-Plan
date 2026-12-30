package com.example.pravah.desk.it;

import com.example.pravah.desk.LabPaths;
import com.example.pravah.desk.support.OllamaReplayServer;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Path;

/**
 * Where the desk's model calls go in the integration tests (both frameworks, chat and embeddings):
 *
 * <ul>
 *   <li>replay (default): answered from fixtures/desk-calls.jsonl and fixtures/triage-recorded.jsonl by
 *       {@link OllamaReplayServer}; no model needed, and a request that differs from the recorded one fails the test;</li>
 *   <li>record ({@code -Ddesk.record=true}): sent to the real Ollama through the recorder, which appends what it did
 *       not have yet, so a stopped recording resumes;</li>
 *   <li>live ({@code -Ddesk.live=true}): straight to the real Ollama.</li>
 * </ul>
 */
final class DeskModelCalls {

    static final Path FILE = LabPaths.lab().resolve("fixtures/desk-calls.jsonl");
    private static OllamaReplayServer server;

    private DeskModelCalls() {
    }

    static String mode() {
        return Boolean.getBoolean("desk.record") ? "record" : Boolean.getBoolean("desk.live") ? "live" : "replay";
    }

    /** The Ollama base URL both engines get in this run. */
    static synchronized String ollamaUrl() {
        if (server == null) {
            System.out.println("desk model calls: " + switch (mode()) {
                case "live" -> "live, to the local model";
                case "record" -> "recorded through to the local model, into " + FILE.getFileName();
                default -> "replayed from fixtures/" + FILE.getFileName() + " (./verify.sh --live calls the model)";
            });
        }
        try {
            return switch (mode()) {
                case "live" -> DeskServices.ollamaUrl();
                case "record" -> (server = server != null ? server : OllamaReplayServer.record(FILE,
                        DeskServices.ollamaUrl(), "desk integration tests", LabPaths.triageRecordings())).url();
                default -> (server = server != null ? server
                        : OllamaReplayServer.replay(FILE, LabPaths.triageRecordings())).url();
            };
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Requests the replay server could not answer (always empty when live). */
    static synchronized java.util.List<String> misses() {
        return server == null ? java.util.List.of() : server.misses();
    }
}
