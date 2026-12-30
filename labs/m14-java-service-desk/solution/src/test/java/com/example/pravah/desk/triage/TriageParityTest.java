package com.example.pravah.desk.triage;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.pravah.desk.LabPaths;
import com.example.pravah.desk.ModelClients;
import com.example.pravah.desk.support.OllamaReplayServer;
import com.example.pravah.desk.support.RecordedTickets;
import com.example.pravah.desk.support.TriageComparison;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;

/**
 * Lab 14's "done when", part two: both desks return the same JSON for the ten recorded tickets. The recorded Ollama
 * answers are replayed into the real Spring AI and LangChain4j clients, with no model and no network beyond
 * 127.0.0.1. Each recording is keyed by the request that produced it, so the test also proves that the two
 * frameworks send Ollama the same request (prompt, schema, options) for every ticket.
 */
class TriageParityTest {

    @Test
    void bothDesksReturnTheSameJsonForTheTenRecordedTickets() throws Exception {
        Path recordings = LabPaths.triageRecordings();
        try (OllamaReplayServer replay = OllamaReplayServer.replay(recordings)) {
            var settings = RecordedTickets.settings(replay.url());
            Triager springAi = new SpringAiTriager(ChatClient.builder(ModelClients.ollamaChatModel(settings)));
            Triager langChain4j = new LangChain4jTriager(settings);
            long t0 = System.nanoTime();
            List<TriageComparison.Row> rows = TriageComparison.run(springAi, langChain4j, RecordedTickets.load());
            TriageComparison.summarise(rows);
            System.out.printf("replayed %d recordings into both desks in %d ms, no model%n", replay.served().size(),
                    (System.nanoTime() - t0) / 1_000_000);
            TriageComparison.write(Path.of("target/parity/triage-replay.json"), rows,
                    Map.of("mode", "replay", "recordings", recordings.toString()));

            assertThat(replay.misses()).as("requests without a recording").isEmpty();
            Map<String, Long> uses = replay.served().stream()
                    .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()));
            assertThat(uses).as("every ticket's recording answers both desks: same request from both frameworks")
                    .hasSize(RecordedTickets.IDS.size()).allSatisfy((key, n) -> assertThat(n).isEqualTo(2L));
            assertThat(rows).as("identical ServiceRequest-style JSON from Spring AI and LangChain4j")
                    .allSatisfy(r -> assertThat(r.langChain4j()).isEqualTo(r.springAi()));
        }
    }

    @Test
    void aChangedPromptFindsNoRecording() throws Exception {
        try (OllamaReplayServer replay = OllamaReplayServer.replay(LabPaths.triageRecordings())) {
            var settings = RecordedTickets.settings(replay.url());
            Triager springAi = new SpringAiTriager(ChatClient.builder(ModelClients.ollamaChatModel(settings)));
            Ticket edited = Ticket.of("TK-1371", RecordedTickets.load().get(1).text() + " (edited)");
            try {
                springAi.triage(edited);
            } catch (RuntimeException expected) {
                // the replay server answered 404: the request differs from every recorded one
            }
            assertThat(replay.misses()).hasSize(1);
            System.out.println("an edited ticket finds no recording: the replay fails instead of answering from a stale one");
        }
    }
}
